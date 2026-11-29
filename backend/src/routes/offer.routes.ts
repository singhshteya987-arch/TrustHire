import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import multer from 'multer';
import { z } from 'zod';
import { store } from '../services/store';
import {
  authenticateToken,
  requireRole,
  requireVerifiedOrg,
  authenticateOptionalToken,
  AuthRequest,
} from '../middleware/auth';
import { StorageService } from '../services/storage.service';
import { OtpService } from '../services/otp.service';
import { Offer, OfferStatus, VerificationStatus } from '../types';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB cap
});

// Helper: Generate Unique Human-Readable Offer Code
function generateOfferCode(): string {
  const year = new Date().getFullYear();
  const chars = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let random = '';
  for (let i = 0; i < 6; i++) {
    random += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `TH-${year}-${random}`;
}

// ==========================================
// 1. PUBLIC OFFER VERIFICATION LOOKUP
// ==========================================
router.get('/verify/:code', (req, res: Response) => {
  const { code } = req.params;
  const offer = store.getOfferByCode(code);

  if (!offer) {
    return res.status(404).json({
      error: 'Offer ID not found in TrustHire system of record.',
      offerCode: code,
    });
  }

  // Public view: Return verified cryptographic facts without exposing confidential salary
  return res.json({
    verified: offer.verificationStatus === 'VERIFIED',
    offerCode: offer.offerCode,
    companyName: offer.companyName,
    roleTitle: offer.roleTitle,
    employmentType: offer.employmentType,
    location: offer.location,
    issuedAt: offer.issuedAt,
    offerStatus: offer.offerStatus,
    verificationStatus: offer.verificationStatus,
    documentHash: offer.documentHash,
    sourceType: offer.sourceType,
    verifiedBy: offer.verifiedBy,
    verifiedAt: offer.verifiedAt,
  });
});

// ==========================================
// 1B. GUEST OTP DISPATCH & VERIFICATION
// ==========================================
const SendGuestOtpSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
});

export async function handleSendGuestOtp(req: Request, res: Response) {
  try {
    const parseResult = SendGuestOtpSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }
    const { email } = parseResult.data;
    const result = await OtpService.sendOtp(email);
    return res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to send verification code.';
    if (message.includes('Please wait') || message.includes('Maximum verification code requests')) {
      return res.status(429).json({ error: message });
    }
    if (message.includes('Email delivery provider not configured')) {
      return res.status(503).json({ error: message });
    }
    return res.status(502).json({ error: message });
  }
}

const VerifyGuestOtpSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  otp: z.string().min(6).max(6, 'Verification code must be exactly 6 digits.'),
});

export function handleVerifyGuestOtp(req: Request, res: Response) {
  try {
    const parseResult = VerifyGuestOtpSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }
    const { email, otp } = parseResult.data;
    const result = OtpService.verifyOtp(email, otp);
    if (!result.success) {
      return res.status(400).json({
        error: result.error,
        remainingAttempts: result.remainingAttempts,
      });
    }
    return res.json({
      message: 'Email address verified successfully.',
      emailVerificationToken: result.emailVerificationToken,
      verifiedEmail: result.verifiedEmail,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to verify verification code.',
    });
  }
}

router.post('/guest-otp/send', handleSendGuestOtp);
router.post('/guest/send-otp', handleSendGuestOtp);
router.post('/guest-otp/verify', handleVerifyGuestOtp);
router.post('/guest/verify-otp', handleVerifyGuestOtp);

// ==========================================
// 1C. OFFER LETTER DOCUMENT VERIFICATION / UPLOAD
// ==========================================
router.post(
  '/verify-document',
  authenticateOptionalToken,
  upload.single('document'),
  (req: AuthRequest, res: Response) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Please select an offer letter file to upload.' });
      }

      // Allowed types: PDF, JPG, PNG
      const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
      if (!allowedMimes.includes(file.mimetype)) {
        return res.status(400).json({
          error: 'Invalid file format. Only PDF, JPG, and PNG documents are supported for offer verification.',
        });
      }

      // Maximum 10MB
      if (file.size > 10 * 1024 * 1024) {
        return res.status(400).json({ error: 'Document file size exceeds 10MB limit.' });
      }

      // 1. Mandatory Identity & Email Verification Check
      let candidateEmail = '';
      let candidateId: string | undefined = undefined;

      if (req.user) {
        // Authenticated user (Candidate or Org Member)
        candidateEmail = req.user.email;
        candidateId = req.user.id;
      } else {
        // Logged-out Guest: MUST present valid, cryptographically verified emailVerificationToken
        const verificationToken =
          (req.body.emailVerificationToken as string) ||
          (req.headers['x-guest-verification-token'] as string);

        if (!verificationToken) {
          return res.status(403).json({
            error:
              'Email verification is mandatory for guest offer uploads. Please verify your email via OTP before submitting.',
            code: 'EMAIL_VERIFICATION_REQUIRED',
          });
        }

        const tokenValidation = OtpService.verifyAndConsumeUploadToken(verificationToken);
        if (!tokenValidation.valid || !tokenValidation.email) {
          return res.status(403).json({
            error: tokenValidation.error || 'Invalid or expired email verification token.',
            code: 'INVALID_VERIFICATION_TOKEN',
          });
        }

        candidateEmail = tokenValidation.email;
        // Do not automatically create a Candidate account for a guest
        candidateId = undefined;
      }

      // Compute cryptographic SHA-256 fingerprint
      const documentHash = crypto.createHash('sha256').update(file.buffer).digest('hex');

      // Check if an existing verified offer matches this hash
      const allOffers = store.getOffers();
      const existingMatch = allOffers.find((o) => o.documentHash === documentHash);

      if (existingMatch && existingMatch.verificationStatus === 'VERIFIED') {
        return res.json({
          verified: true,
          isExistingRecord: true,
          offerCode: existingMatch.offerCode,
          companyName: existingMatch.companyName,
          roleTitle: existingMatch.roleTitle,
          employmentType: existingMatch.employmentType,
          location: existingMatch.location,
          issuedAt: existingMatch.issuedAt,
          offerStatus: existingMatch.offerStatus,
          verificationStatus: existingMatch.verificationStatus,
          documentHash: existingMatch.documentHash,
          documentFilename: file.originalname,
          documentSize: file.size,
          sourceType: existingMatch.sourceType,
          verifiedBy: existingMatch.verifiedBy,
          verifiedAt: existingMatch.verifiedAt,
          message: 'Cryptographic match confirmed against authentic company-issued offer record.',
        });
      }

      // New uploaded document: assign unique Offer ID and set PENDING_VERIFICATION
      // Must be reviewed by HR or an authorized reviewer; NEVER automatically mark as Verified
      const offerCode = generateOfferCode();
      const now = new Date().toISOString();
      const companyName = (req.body.companyName || 'Employer Verification Pending').trim();
      const roleTitle = (req.body.roleTitle || 'Designated Role Pending Review').trim();

      const newOffer: Offer = {
        id: `offer-upload-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        offerCode,
        sourceType: 'CANDIDATE_UPLOADED',
        candidateId,
        candidateEmail,
        candidateName: req.body.candidateName?.trim() || undefined,
        companyName,
        roleTitle,
        employmentType: 'FULL_TIME',
        location: 'Verification In Progress',
        currency: 'INR',
        fixedCompensation: 0,
        variableCompensation: 0,
        totalCtc: 0,
        offerStatus: 'OFFERED',
        verificationStatus: 'PENDING_VERIFICATION',
        documentHash,
        documentFilename: file.originalname,
        documentSize: file.size,
        issuedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      store.createOffer(newOffer);

      store.createAuditLog({
        actorUserId: candidateId || 'GUEST_USER',
        actorEmail: candidateEmail,
        actorRole: candidateId ? 'CANDIDATE' : 'GUEST',
        action: 'CANDIDATE_OFFER_UPLOADED',
        entityType: 'Offer',
        entityId: newOffer.id,
        outcome: 'SUCCESS',
        metadata: {
          offerCode: newOffer.offerCode,
          filename: file.originalname,
          documentHash,
          verificationStatus: 'PENDING_VERIFICATION',
          isGuestUpload: !candidateId,
        },
      });

      return res.status(201).json({
      verified: false,
      isExistingRecord: false,
      offerCode: newOffer.offerCode,
      companyName: newOffer.companyName,
      roleTitle: newOffer.roleTitle,
      employmentType: newOffer.employmentType,
      location: newOffer.location,
      issuedAt: newOffer.issuedAt,
      offerStatus: newOffer.offerStatus,
      verificationStatus: 'PENDING_VERIFICATION',
      documentHash: newOffer.documentHash,
      documentFilename: file.originalname,
      documentSize: file.size,
      sourceType: 'CANDIDATE_UPLOADED',
      message:
        'Offer document securely received and assigned reference ID. Status is Pending Verification and queued for review by the authorized organization HR reviewer.',
    });
  } catch (error) {
    console.error('Verify document error:', error);
    return res.status(500).json({ error: 'Failed to process offer document verification.' });
  }
});

// ==========================================
// 2. LIST OFFERS (ROLE-SCOPED)
// ==========================================
router.get('/', authenticateToken, (req: AuthRequest, res: Response) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

  const allOffers = store.getOffers();

  if (req.user.role === 'CANDIDATE') {
    const userEmail = req.user.email.toLowerCase();
    const candidateOffers = allOffers.filter(
      (o) => (o.candidateId && o.candidateId === req.user!.id) || o.candidateEmail.toLowerCase() === userEmail
    );
    return res.json({ offers: candidateOffers });
  }

  if (req.user.role === 'HR' || req.user.role === 'COMPANY') {
    const orgId = req.user.organizationId;
    const org = orgId ? store.getOrganizationById(orgId) : undefined;
    const orgName = org?.tradeName.toLowerCase();

    // Return offers issued by this org or uploaded by candidates naming this org
    const orgOffers = allOffers.filter(
      (o) =>
        (orgId && o.organizationId === orgId) ||
        (orgName && o.companyName.toLowerCase().includes(orgName))
    );
    return res.json({ offers: orgOffers });
  }

  if (req.user.role === 'ADMIN' || req.user.role === 'PLATFORM_ADMIN') {
    return res.json({ offers: allOffers });
  }

  return res.json({ offers: [] });
});

// ==========================================
// 3. CANDIDATE UPLOAD OFFER
// ==========================================
const UploadOfferSchema = z.object({
  companyName: z.string().min(2),
  roleTitle: z.string().min(2),
  employmentType: z.enum(['FULL_TIME', 'INTERNSHIP', 'CONTRACT']).default('FULL_TIME'),
  location: z.string().default('Remote / Hybrid'),
  currency: z.string().default('INR'),
  fixedCompensation: z.coerce.number().min(0),
  variableCompensation: z.coerce.number().min(0).default(0),
  totalCtc: z.coerce.number().min(0),
  issuedAt: z.string(),
  joiningDate: z.string().optional(),
});

router.post(
  '/upload',
  authenticateToken,
  requireRole('CANDIDATE'),
  upload.single('document'),
  (req: AuthRequest, res: Response) => {
    try {
      const parseResult = UploadOfferSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }

      const file = req.file;
      let documentHash: string;
      let documentFilename: string = 'offer-document.pdf';
      let documentSize: number = 0;

      if (file) {
        documentHash = crypto.createHash('sha256').update(file.buffer).digest('hex');
        documentFilename = file.originalname;
        documentSize = file.size;
      } else {
        // Fallback deterministic digest based on input values if testing without binary
        documentHash = crypto
          .createHash('sha256')
          .update(`${req.body.companyName}-${req.body.roleTitle}-${req.body.totalCtc}-${Date.now()}`)
          .digest('hex');
      }

      const offerCode = generateOfferCode();
      const now = new Date().toISOString();

      const newOffer: Offer = {
        id: `offer-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        offerCode,
        sourceType: 'CANDIDATE_UPLOADED',
        candidateId: req.user!.id,
        candidateEmail: req.user!.email,
        candidateName: req.user!.fullName,
        companyName: parseResult.data.companyName,
        roleTitle: parseResult.data.roleTitle,
        employmentType: parseResult.data.employmentType,
        location: parseResult.data.location,
        currency: parseResult.data.currency,
        fixedCompensation: parseResult.data.fixedCompensation,
        variableCompensation: parseResult.data.variableCompensation,
        totalCtc: parseResult.data.totalCtc,
        offerStatus: 'OFFERED',
        verificationStatus: 'PENDING_VERIFICATION',
        documentHash,
        documentFilename,
        documentSize,
        issuedAt: parseResult.data.issuedAt || now,
        joiningDate: parseResult.data.joiningDate,
        createdAt: now,
        updatedAt: now,
      };

      // Run Duplicate Detection
      const duplicates = store.detectDuplicates(newOffer);

      store.createOffer(newOffer);

      store.createAuditLog({
        actorUserId: req.user!.id,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: 'CANDIDATE_OFFER_UPLOADED',
        entityType: 'Offer',
        entityId: newOffer.id,
        outcome: 'SUCCESS',
        metadata: {
          offerCode: newOffer.offerCode,
          duplicateMatches: duplicates.length,
        },
      });

      return res.status(201).json({
        message: 'Offer uploaded successfully. Awaiting employer or admin verification.',
        offer: newOffer,
        duplicateWarning: duplicates.length > 0 ? duplicates : undefined,
      });
    } catch (error) {
      console.error('Upload error:', error);
      return res.status(500).json({ error: 'Failed to process offer upload.' });
    }
  }
);

// ==========================================
// 4. HR / COMPANY ISSUE OFFICIAL OFFER
// ==========================================
const IssueOfferSchema = z.object({
  candidateEmail: z.string().email(),
  candidateName: z.string().min(2),
  roleTitle: z.string().min(2),
  employmentType: z.enum(['FULL_TIME', 'INTERNSHIP', 'CONTRACT']),
  location: z.string().default('Hybrid / Office'),
  currency: z.string().default('INR'),
  fixedCompensation: z.coerce.number().min(0),
  variableCompensation: z.coerce.number().min(0).default(0),
  totalCtc: z.coerce.number().min(0),
  issuedAt: z.string(),
  joiningDate: z.string().optional(),
});

router.post(
  '/issue',
  authenticateToken,
  requireRole('HR', 'COMPANY'),
  requireVerifiedOrg,
  upload.single('document'),
  (req: AuthRequest, res: Response) => {
    try {
      const parseResult = IssueOfferSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }

      const org = store.getOrganizationById(req.user!.organizationId!);
      if (!org) {
        return res.status(403).json({ error: 'Organization not found.' });
      }

      const file = req.file;
      const documentHash = file
        ? crypto.createHash('sha256').update(file.buffer).digest('hex')
        : crypto.createHash('sha256').update(`OFFICIAL_${org.id}_${Date.now()}`).digest('hex');

      const offerCode = generateOfferCode();
      const now = new Date().toISOString();

      // Check if candidate already has an account
      const candidateUser = store.getUserByEmail(parseResult.data.candidateEmail);

      const newOffer: Offer = {
        id: `offer-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        offerCode,
        sourceType: 'HR_ISSUED',
        candidateId: candidateUser?.id,
        candidateEmail: parseResult.data.candidateEmail,
        candidateName: parseResult.data.candidateName,
        organizationId: org.id,
        companyName: org.tradeName,
        issuingMemberId: req.user!.id,
        roleTitle: parseResult.data.roleTitle,
        employmentType: parseResult.data.employmentType,
        location: parseResult.data.location,
        currency: parseResult.data.currency,
        fixedCompensation: parseResult.data.fixedCompensation,
        variableCompensation: parseResult.data.variableCompensation,
        totalCtc: parseResult.data.totalCtc,
        offerStatus: 'OFFERED',
        verificationStatus: 'VERIFIED', // Directly verified since issued by verified employer
        documentHash,
        documentFilename: file?.originalname || 'Official_Offer_Letter.pdf',
        documentSize: file?.size || 150000,
        issuedAt: parseResult.data.issuedAt || now,
        joiningDate: parseResult.data.joiningDate,
        verifiedBy: req.user!.fullName,
        verifiedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      // Duplicate Check
      const duplicates = store.detectDuplicates(newOffer);

      store.createOffer(newOffer);

      // Notify candidate if registered
      if (candidateUser) {
        store.createNotification({
          userId: candidateUser.id,
          type: 'OFFER_ISSUED',
          title: `Official Offer Issued by ${org.tradeName}`,
          message: `You have received an official verified offer for ${newOffer.roleTitle}. Offer ID: ${newOffer.offerCode}`,
        });
      }

      store.createAuditLog({
        actorUserId: req.user!.id,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: 'OFFICIAL_OFFER_ISSUED',
        entityType: 'Offer',
        entityId: newOffer.id,
        outcome: 'SUCCESS',
        metadata: {
          offerCode: newOffer.offerCode,
          organization: org.tradeName,
          candidateEmail: newOffer.candidateEmail,
        },
      });

      return res.status(201).json({
        message: 'Official verified offer issued successfully.',
        offer: newOffer,
        duplicateWarning: duplicates.length > 0 ? duplicates : undefined,
      });
    } catch (error) {
      console.error('Issue offer error:', error);
      return res.status(500).json({ error: 'Failed to issue offer.' });
    }
  }
);

// ==========================================
// 5. UPDATE OFFER LIFECYCLE STATUS
// ==========================================
router.patch('/:id/status', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { status, reason } = req.body as { status: OfferStatus; reason?: string };

  const validStatuses: OfferStatus[] = ['OFFERED', 'ACCEPTED', 'DECLINED', 'WITHDRAWN', 'JOINED'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `Invalid status: ${status}` });
  }

  const offer = store.getOfferById(id) || store.getOfferByCode(id);
  if (!offer) {
    return res.status(404).json({ error: 'Offer not found.' });
  }

  // Authorization: Candidate can only accept/decline their own; HR/Admin can withdraw/confirm join
  const isCandidateOwner = req.user!.role === 'CANDIDATE' && offer.candidateId === req.user!.id;
  const isOrgIssuer =
    (req.user!.role === 'HR' || req.user!.role === 'COMPANY') &&
    offer.organizationId === req.user!.organizationId;
  const isAdmin = req.user!.role === 'ADMIN';

  if (!isCandidateOwner && !isOrgIssuer && !isAdmin) {
    return res.status(403).json({ error: 'Unauthorized to update this offer status.' });
  }

  const prevStatus = offer.offerStatus;
  const updated = store.updateOffer(id, { offerStatus: status });

  store.createAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    actorRole: req.user!.role,
    action: 'OFFER_STATUS_CHANGED',
    entityType: 'Offer',
    entityId: id,
    outcome: 'SUCCESS',
    metadata: { from: prevStatus, to: status, reason },
  });

  return res.json({
    message: `Offer status transitioned from ${prevStatus} to ${status}`,
    offer: updated,
  });
});

// ==========================================
// 6. VERIFICATION DECISION (HR / ADMIN)
// ==========================================
router.post(
  '/:id/verify-decision',
  authenticateToken,
  requireRole('HR', 'COMPANY', 'ADMIN'),
  requireVerifiedOrg,
  (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { decision, notes } = req.body as {
      decision: VerificationStatus;
      notes?: string;
    };

    if (decision !== 'VERIFIED' && decision !== 'REJECTED') {
      return res.status(400).json({ error: 'Decision must be VERIFIED or REJECTED.' });
    }

    const offer = store.getOfferById(id) || store.getOfferByCode(id);
    if (!offer) {
      return res.status(404).json({ error: 'Offer not found.' });
    }

    const updated = store.updateOffer(id, {
      verificationStatus: decision,
      verificationNotes: notes,
      verifiedBy: req.user!.fullName,
      verifiedAt: new Date().toISOString(),
    });

    if (offer.candidateId) {
      store.createNotification({
        userId: offer.candidateId,
        type: 'VERIFICATION_UPDATE',
        title: `Offer Verification Result: ${decision}`,
        message: `Your offer for ${offer.companyName} (${offer.roleTitle}) has been marked as ${decision}.`,
      });
    }

    store.createAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'OFFER_VERIFICATION_DECIDED',
      entityType: 'Offer',
      entityId: id,
      outcome: 'SUCCESS',
      metadata: { decision, notes },
    });

    return res.json({
      message: `Offer ${offer.offerCode} verification decision recorded as ${decision}.`,
      offer: updated,
    });
  }
);

// ==========================================
// 7. GET SINGLE OFFER DETAILS (SELECTIVE MASKING)
// ==========================================
router.get('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const offer = store.getOfferById(id) || store.getOfferByCode(id);

  if (!offer) {
    return res.status(404).json({ error: 'Offer record not found.' });
  }

  const isOwner =
    (offer.candidateId && offer.candidateId === req.user!.id) ||
    offer.candidateEmail.toLowerCase() === req.user!.email.toLowerCase();
  const isIssuingOrg =
    (req.user!.role === 'HR' || req.user!.role === 'COMPANY') &&
    req.user!.organizationId &&
    offer.organizationId === req.user!.organizationId;
  const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'PLATFORM_ADMIN';

  // Check active consent if third-party HR
  let hasCompensationConsent = false;
  if (!isOwner && !isIssuingOrg && !isAdmin && req.user!.organizationId && offer.candidateId) {
    const grants = store
      .getConsentGrants()
      .filter(
        (g) => g.candidateId === offer.candidateId && g.granteeOrganizationId === req.user!.organizationId
      );
    const activeGrant = grants.find(
      (g) =>
        g.status === 'ACTIVE' &&
        new Date(g.expiresAt).getTime() > Date.now() &&
        g.scopes.includes('COMPENSATION_DETAILS')
    );
    if (activeGrant) {
      hasCompensationConsent = true;
      store.logConsentAccess({
        id: `access-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        consentGrantId: activeGrant.id,
        accessingUserId: req.user!.id,
        accessingUserName: req.user!.fullName,
        accessingOrganizationId: req.user!.organizationId,
        accessedCandidateEmail: offer.candidateEmail,
        scopeUsed: 'COMPENSATION_DETAILS',
        fieldsAccessed: ['fixedCompensation', 'variableCompensation', 'totalCtc'],
        accessedAt: new Date().toISOString(),
      });
    }
  }

  // Mask compensation if unauthorized third-party
  if (!isOwner && !isIssuingOrg && !isAdmin && !hasCompensationConsent) {
    return res.json({
      offer: {
        id: offer.id,
        offerCode: offer.offerCode,
        sourceType: offer.sourceType,
        companyName: offer.companyName,
        roleTitle: offer.roleTitle,
        employmentType: offer.employmentType,
        location: offer.location,
        offerStatus: offer.offerStatus,
        verificationStatus: offer.verificationStatus,
        documentHash: offer.documentHash,
        issuedAt: offer.issuedAt,
        joiningDate: offer.joiningDate,
        currency: offer.currency,
        fixedCompensation: null,
        variableCompensation: null,
        totalCtc: null,
        isCompensationMasked: true,
        consentRequiredForSalary: true,
      },
    });
  }

  return res.json({
    offer: {
      ...offer,
      isCompensationMasked: false,
    },
  });
});

// ==========================================
// 8. GENERATE SHORT-LIVED SIGNED URL FOR OFFER DOCUMENT
// ==========================================
router.get('/:id/document-url', authenticateToken, async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const offer = store.getOfferById(id) || store.getOfferByCode(id);

  if (!offer) {
    return res.status(404).json({ error: 'Offer record not found.' });
  }

  const isOwner =
    (offer.candidateId && offer.candidateId === req.user!.id) ||
    offer.candidateEmail.toLowerCase() === req.user!.email.toLowerCase();
  const isIssuingOrg =
    (req.user!.role === 'HR' || req.user!.role === 'COMPANY') &&
    req.user!.organizationId &&
    offer.organizationId === req.user!.organizationId;
  const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'PLATFORM_ADMIN';

  // Third-party HR check for DOCUMENT_VIEW scope
  let hasDocumentConsent = false;
  if (!isOwner && !isIssuingOrg && !isAdmin && req.user!.organizationId && offer.candidateId) {
    const grants = store
      .getConsentGrants()
      .filter(
        (g) => g.candidateId === offer.candidateId && g.granteeOrganizationId === req.user!.organizationId
      );
    const activeGrant = grants.find(
      (g) =>
        g.status === 'ACTIVE' &&
        new Date(g.expiresAt).getTime() > Date.now() &&
        g.scopes.includes('DOCUMENT_VIEW')
    );
    if (activeGrant) {
      hasDocumentConsent = true;
      store.logConsentAccess({
        id: `access-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        consentGrantId: activeGrant.id,
        accessingUserId: req.user!.id,
        accessingUserName: req.user!.fullName,
        accessingOrganizationId: req.user!.organizationId,
        accessedCandidateEmail: offer.candidateEmail,
        scopeUsed: 'DOCUMENT_VIEW',
        fieldsAccessed: ['documentUrl', 'sha256Hash'],
        accessedAt: new Date().toISOString(),
      });
    }
  }

  if (!isOwner && !isIssuingOrg && !isAdmin && !hasDocumentConsent) {
    return res.status(403).json({
      error: 'Forbidden. You do not hold candidate consent or authorization to download this document.',
      code: 'CONSENT_REQUIRED',
    });
  }

  // Generate 90-second signed URL
  const bucket = 'offer-letters';
  const storagePath = `offers/${offer.offerCode}.pdf`;
  const signedUrl = await StorageService.generateSignedUrl(bucket, storagePath, 90);

  store.createAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    actorRole: req.user!.role,
    action: 'DOCUMENT_SIGNED_URL_ISSUED',
    entityType: 'Offer',
    entityId: offer.id,
    outcome: 'SUCCESS',
    metadata: {
      offerCode: offer.offerCode,
      bucket,
      expiresInSeconds: 90,
    },
  });

  return res.json({
    offerCode: offer.offerCode,
    signedUrl,
    expiresInSeconds: 90,
    documentHash: offer.documentHash,
    documentFilename: offer.documentFilename || `${offer.offerCode}.pdf`,
  });
});

export default router;
