import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { store } from '../services/store';
import { DbUserService } from '../services/db-user.service';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth';
import { User } from '../types';

const router = Router();

// GET /api/company/profile
router.get('/profile', authenticateToken, requireRole('COMPANY', 'HR'), (req: AuthRequest, res: Response) => {
  const orgId = req.user!.organizationId;
  if (!orgId) return res.status(404).json({ error: 'No organization linked.' });

  const org = store.getOrganizationById(orgId);
  if (!org) return res.status(404).json({ error: 'Organization not found.' });

  return res.json({ organization: org });
});

// GET /api/company/team
router.get('/team', authenticateToken, requireRole('COMPANY'), (req: AuthRequest, res: Response) => {
  const orgId = req.user!.organizationId;
  if (!orgId) return res.status(404).json({ error: 'No organization linked.' });

  const teamMembers = store.getUsers().filter((u) => u.organizationId === orgId && u.role === 'HR');
  return res.json({
    members: teamMembers.map((m) => ({
      id: m.id,
      fullName: m.fullName,
      email: m.email,
      jobTitle: m.jobTitle,
      isActive: m.isActive,
      createdAt: m.createdAt,
    })),
  });
});

// POST /api/company/team (Authorize/Invite HR Account)
const InviteHrSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  jobTitle: z.string().default('HR Recruiter'),
  password: z.string().min(8).default('Password123!'),
});

router.post('/team', authenticateToken, requireRole('COMPANY'), (req: AuthRequest, res: Response) => {
  return handleInviteHr(req, res);
});

router.post('/team/invite', authenticateToken, requireRole('COMPANY'), (req: AuthRequest, res: Response) => {
  return handleInviteHr(req, res);
});

async function handleInviteHr(req: AuthRequest, res: Response) {
  try {
    const parseResult = InviteHrSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }

    const { fullName, email, jobTitle, password } = parseResult.data;
    const orgId = req.user!.organizationId;
    if (!orgId) {
      return res.status(400).json({ error: 'User is not linked to any registered organization.' });
    }
    const org = store.getOrganizationById(orgId);
    if (!org) {
      return res.status(404).json({ error: 'Organization not found in system of record.' });
    }

    const existing = await DbUserService.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'A user with this email already exists.' });
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);

    const newHr = await DbUserService.createUser({
      email,
      passwordHash,
      fullName,
      role: 'HR',
      companyName: org.tradeName,
      jobTitle,
    });

    store.createAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'HR_MEMBER_INVITED',
      entityType: 'User',
      entityId: newHr.id,
      outcome: 'SUCCESS',
      metadata: { organizationId: org.id, memberEmail: email },
    });

    return res.status(201).json({
      message: 'Authorized HR professional account created successfully.',
      member: {
        id: newHr.id,
        fullName: newHr.fullName,
        email: newHr.email,
        jobTitle: newHr.jobTitle,
      },
    });
  } catch (error) {
    console.error('Invite HR error:', error);
    return res.status(500).json({ error: 'Failed to create HR account.' });
  }
}

// GET /api/company/activity (Dashboard Metrics)
router.get('/activity', authenticateToken, requireRole('COMPANY', 'HR'), (req: AuthRequest, res: Response) => {
  const orgId = req.user!.organizationId;
  if (!orgId) {
    return res.json({
      metrics: {
        totalIssued: 0,
        totalOffersIssued: 0,
        verifiedIssued: 0,
        verifiedOffersCount: 0,
        pendingVerificationRequests: 0,
        acceptedOffers: 0,
        teamSize: 0,
        activeRecruiters: 0,
        verificationPassRate: 100,
      },
      recentIssued: [],
      recentVerificationRequests: [],
    });
  }

  const org = store.getOrganizationById(orgId);
  const orgName = org?.tradeName.toLowerCase();

  const allOffers = store.getOffers();
  const issuedOffers = allOffers.filter((o) => o.organizationId === orgId && o.sourceType === 'HR_ISSUED');
  const candidateVerifications = allOffers.filter(
    (o) =>
      o.sourceType === 'CANDIDATE_UPLOADED' &&
      orgName &&
      o.companyName.toLowerCase().includes(orgName)
  );

  const team = store.getUsers().filter((u) => u.organizationId === orgId);
  const verifiedCount = issuedOffers.filter((o) => o.verificationStatus === 'VERIFIED').length;

  return res.json({
    metrics: {
      totalIssued: issuedOffers.length,
      totalOffersIssued: issuedOffers.length,
      verifiedIssued: verifiedCount,
      verifiedOffersCount: verifiedCount,
      pendingVerificationRequests: candidateVerifications.filter((o) => o.verificationStatus === 'PENDING_VERIFICATION').length,
      acceptedOffers: issuedOffers.filter((o) => o.offerStatus === 'ACCEPTED' || o.offerStatus === 'JOINED').length,
      teamSize: team.length,
      activeRecruiters: team.length,
      verificationPassRate: issuedOffers.length > 0 ? Math.round((verifiedCount / issuedOffers.length) * 100) : 100,
    },
    recentIssued: issuedOffers.slice(0, 5),
    recentVerificationRequests: candidateVerifications.slice(0, 5),
  });
});

export default router;
