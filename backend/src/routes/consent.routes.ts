import { Router, Response } from 'express';
import { z } from 'zod';
import { store } from '../services/store';
import { authenticateToken, requireRole, requireVerifiedOrg, AuthRequest } from '../middleware/auth';
import { ConsentGrant, ConsentScope } from '../types';

const router = Router();

// ==========================================
// 1. LIST CONSENT GRANTS
// ==========================================
router.get('/', authenticateToken, (req: AuthRequest, res: Response) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

  const allGrants = store.getConsentGrants();

  if (req.user.role === 'CANDIDATE') {
    const userGrants = allGrants.filter((g) => g.candidateId === req.user!.id);
    const userLogs = store
      .getConsentAccessLogs()
      .filter((l) => l.accessedCandidateEmail.toLowerCase() === req.user!.email.toLowerCase());

    return res.json({ grants: userGrants, accessLogs: userLogs });
  }

  if (req.user.role === 'HR' || req.user.role === 'COMPANY') {
    const orgId = req.user.organizationId;
    const orgGrants = allGrants.filter((g) => g.granteeOrganizationId === orgId);
    return res.json({ grants: orgGrants });
  }

  if (req.user.role === 'ADMIN' || req.user.role === 'PLATFORM_ADMIN') {
    return res.json({
      grants: allGrants,
      accessLogs: store.getConsentAccessLogs(),
    });
  }

  return res.json({ grants: [] });
});

// ==========================================
// 1B. LIST VERIFIED ORGANIZATIONS FOR CONSENT
// ==========================================
router.get('/organizations', authenticateToken, (_req: AuthRequest, res: Response) => {
  const verifiedOrgs = store
    .getOrganizations()
    .filter((o) => o.verificationStatus === 'VERIFIED')
    .map((o) => ({
      id: o.id,
      tradeName: o.tradeName,
      legalEntityName: o.legalEntityName,
      primaryEmailDomain: o.primaryEmailDomain,
    }));
  return res.json({ organizations: verifiedOrgs });
});

// ==========================================
// 2. CANDIDATE GRANT CONSENT
// ==========================================
const GrantConsentSchema = z.object({
  granteeOrganizationId: z.string(),
  scopes: z.array(
    z.enum(['OFFER_EXISTENCE', 'OFFER_STATUS', 'COMPENSATION_DETAILS', 'DOCUMENT_VIEW'])
  ).min(1),
  purpose: z.string().min(5),
  durationDays: z.number().min(1).max(90).default(30),
});

router.post(
  '/',
  authenticateToken,
  requireRole('CANDIDATE'),
  (req: AuthRequest, res: Response) => {
    try {
      const parseResult = GrantConsentSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }

      const { granteeOrganizationId, scopes, purpose, durationDays } = parseResult.data;

      const org = store.getOrganizationById(granteeOrganizationId);
      if (!org) {
        return res.status(404).json({ error: 'Grantee organization not found.' });
      }

      const now = new Date();
      const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000).toISOString();

      const newGrant: ConsentGrant = {
        id: `consent-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        candidateId: req.user!.id,
        granteeOrganizationId: org.id,
        granteeOrganizationName: org.tradeName,
        scopes: scopes as ConsentScope[],
        status: 'ACTIVE',
        purpose,
        grantedAt: now.toISOString(),
        expiresAt,
      };

      store.createConsentGrant(newGrant);

      store.createAuditLog({
        actorUserId: req.user!.id,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: 'CONSENT_GRANTED',
        entityType: 'ConsentGrant',
        entityId: newGrant.id,
        outcome: 'SUCCESS',
        metadata: {
          grantee: org.tradeName,
          scopes: newGrant.scopes,
          expiresAt,
        },
      });

      return res.status(201).json({
        message: `Consent granted to ${org.tradeName} for ${durationDays} days.`,
        grant: newGrant,
      });
    } catch (error) {
      console.error('Consent grant error:', error);
      return res.status(500).json({ error: 'Failed to process consent grant.' });
    }
  }
);

// ==========================================
// 3. CANDIDATE REVOKE CONSENT
// ==========================================
router.patch('/:id/revoke', authenticateToken, requireRole('CANDIDATE'), (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const grant = store.getConsentGrantById(id);

  if (!grant) {
    return res.status(404).json({ error: 'Consent grant record not found.' });
  }

  if (grant.candidateId !== req.user!.id) {
    return res.status(403).json({ error: 'Unauthorized to revoke this consent grant.' });
  }

  const updated = store.updateConsentGrant(id, {
    status: 'REVOKED',
    revokedAt: new Date().toISOString(),
  });

  store.createAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    actorRole: req.user!.role,
    action: 'CONSENT_REVOKED',
    entityType: 'ConsentGrant',
    entityId: id,
    outcome: 'SUCCESS',
    metadata: {
      grantee: grant.granteeOrganizationName,
    },
  });

  return res.json({
    message: `Consent for ${grant.granteeOrganizationName} has been immediately revoked.`,
    grant: updated,
  });
});

// ==========================================
// 4. HR CONSENT-GATED COMPETING OFFER CHECK
// ==========================================
router.post(
  '/check-competing-offer',
  authenticateToken,
  requireRole('HR', 'COMPANY'),
  requireVerifiedOrg,
  handleCompetingOfferCheck
);

router.post(
  '/competing-offer-check',
  authenticateToken,
  requireRole('HR', 'COMPANY'),
  requireVerifiedOrg,
  handleCompetingOfferCheck
);

function handleCompetingOfferCheck(req: AuthRequest, res: Response) {
    const { candidateEmail } = req.body as { candidateEmail: string };

    if (!candidateEmail) {
      return res.status(400).json({ error: 'Candidate email is required.' });
    }

    const orgId = req.user!.organizationId!;
    const org = store.getOrganizationById(orgId);
    const emailNorm = candidateEmail.toLowerCase().trim();

    // Check candidate user
    const candidateUser = store.getUserByEmail(emailNorm);
    if (!candidateUser) {
      return res.status(404).json({
        error: 'No registered candidate found with this email address.',
      });
    }

    // Check active consent
    const now = new Date();
    const activeGrant = store
      .getConsentGrants()
      .find(
        (g) =>
          g.candidateId === candidateUser.id &&
          g.granteeOrganizationId === orgId &&
          g.status === 'ACTIVE' &&
          new Date(g.expiresAt) > now &&
          !g.revokedAt &&
          g.scopes.includes('OFFER_EXISTENCE')
      );

    if (!activeGrant) {
      store.createAuditLog({
        actorUserId: req.user!.id,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: 'COMPETING_OFFER_LOOKUP_DENIED',
        entityType: 'ConsentGrant',
        entityId: 'none',
        outcome: 'DENIED',
        metadata: { candidateEmail: emailNorm, reason: 'NO_ACTIVE_CONSENT' },
      });

      return res.status(403).json({
        error:
          'Access Denied: Candidate has not granted active consent for competing offer verification to your organization.',
        requiresConsent: true,
      });
    }

    // Active consent found: Query verified offers
    const candidateOffers = store
      .getOffers()
      .filter(
        (o) =>
          o.candidateEmail.toLowerCase() === emailNorm &&
          o.verificationStatus === 'VERIFIED' &&
          (o.offerStatus === 'OFFERED' || o.offerStatus === 'ACCEPTED' || o.offerStatus === 'JOINED')
      );

    const hasCompetingOffer = candidateOffers.some((o) => o.organizationId !== orgId);
    const activeOfferCount = candidateOffers.length;

    // Log this access in the immutable access ledger
    store.logConsentAccess({
      id: `access-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      consentGrantId: activeGrant.id,
      accessingUserId: req.user!.id,
      accessingUserName: req.user!.fullName,
      accessingOrganizationId: orgId,
      accessedCandidateEmail: emailNorm,
      scopeUsed: 'OFFER_EXISTENCE',
      fieldsAccessed: ['hasCompetingOffer', 'activeOfferCount'],
      accessedAt: now.toISOString(),
    });

    // Notify candidate that an authorized lookup occurred
    store.createNotification({
      userId: candidateUser.id,
      type: 'CONSENT_ACCESS',
      title: `Consent Used by ${org?.tradeName || 'Employer'}`,
      message: `${req.user!.fullName} from ${org?.tradeName} verified your competing offer status under active consent grant.`,
    });

    return res.json({
      authorized: true,
      candidateEmail: emailNorm,
      hasCompetingOffer,
      activeOfferCount,
      scopeGranted: activeGrant.scopes,
      expiresAt: activeGrant.expiresAt,
    });
  }

export default router;
