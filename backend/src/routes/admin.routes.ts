import { Router, Response } from 'express';
import { store } from '../services/store';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth';
import { OrgVerificationStatus } from '../types';

const router = Router();

// Apply Admin role guard to all admin routes
router.use(authenticateToken, requireRole('ADMIN'));

// GET /api/admin/metrics
router.get('/metrics', (_req: AuthRequest, res: Response) => {
  const users = store.getUsers();
  const orgs = store.getOrganizations();
  const offers = store.getOffers();
  const reports = store.getFraudReports();
  const blacklist = store.getBlacklistDecisions();
  const duplicates = store.getDuplicateFlags();
  const audit = store.getAuditLogs();

  return res.json({
    metrics: {
      totalUsers: users.length,
      candidatesCount: users.filter((u) => u.role === 'CANDIDATE').length,
      hrCount: users.filter((u) => u.role === 'HR').length,
      companyCount: users.filter((u) => u.role === 'COMPANY').length,
      totalOrganizations: orgs.length,
      pendingOrgVerifications: orgs.filter((o) => o.verificationStatus === 'PENDING').length,
      verifiedOrganizations: orgs.filter((o) => o.verificationStatus === 'VERIFIED').length,
      totalOffers: offers.length,
      verifiedOffers: offers.filter((o) => o.verificationStatus === 'VERIFIED').length,
      pendingOfferVerifications: offers.filter((o) => o.verificationStatus === 'PENDING_VERIFICATION').length,
      openFraudReports: reports.filter((r) => r.status === 'SUBMITTED' || r.status === 'UNDER_INVESTIGATION').length,
      activeBlacklistCount: blacklist.length,
      detectedDuplicates: duplicates.length,
      totalAuditEvents: audit.length,
    },
  });
});

// GET /api/admin/organizations
router.get('/organizations', (_req: AuthRequest, res: Response) => {
  const orgs = store.getOrganizations();
  return res.json({ organizations: orgs });
});

// PATCH /api/admin/organizations/:id/verify
router.patch('/organizations/:id/verify', (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { status, rejectionReason } = req.body as {
    status: OrgVerificationStatus;
    rejectionReason?: string;
  };

  if (status !== 'VERIFIED' && status !== 'REJECTED' && status !== 'SUSPENDED') {
    return res.status(400).json({ error: 'Status must be VERIFIED, REJECTED, or SUSPENDED.' });
  }

  const org = store.getOrganizationById(id);
  if (!org) return res.status(404).json({ error: 'Organization not found.' });

  const now = new Date().toISOString();
  const updated = store.updateOrganization(id, {
    verificationStatus: status,
    verifiedAt: status === 'VERIFIED' ? now : undefined,
    verifiedByAdminId: req.user!.id,
    rejectionReason,
  });

  store.createAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    actorRole: req.user!.role,
    action: `ORGANIZATION_${status}`,
    entityType: 'Organization',
    entityId: id,
    outcome: 'SUCCESS',
    metadata: { legalEntityName: org.legalEntityName, rejectionReason },
  });

  return res.json({
    message: `Organization ${org.tradeName} verification status updated to ${status}.`,
    organization: updated,
  });
});

// GET /api/admin/users
router.get('/users', (_req: AuthRequest, res: Response) => {
  const users = store.getUsers().map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    organizationName: u.organizationName,
    isActive: u.isActive,
    blacklistStatus: u.blacklistStatus || 'NONE',
    createdAt: u.createdAt,
  }));
  return res.json({ users });
});

// PATCH /api/admin/users/:id/status
router.patch('/users/:id/status', (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { isActive, reason } = req.body as { isActive: boolean; reason?: string };

  const user = store.getUserById(id);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  if (user.role === 'ADMIN' || user.role === 'PLATFORM_ADMIN') {
    return res.status(403).json({ error: 'Cannot alter status of administrative accounts.' });
  }

  const updatedUser = store.updateUser(id, {
    isActive,
    blacklistStatus: isActive ? 'NONE' : 'SUSPENDED',
  });

  store.createAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    actorRole: req.user!.role,
    action: isActive ? 'USER_ACCOUNT_REACTIVATED' : 'USER_ACCOUNT_SUSPENDED',
    entityType: 'User',
    entityId: id,
    outcome: 'SUCCESS',
    metadata: { userEmail: user.email, reason: reason || 'Administrative decision' },
  });

  return res.json({
    message: `Account status for ${user.email} updated to ${isActive ? 'Active' : 'Suspended'}.`,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
      blacklistStatus: user.blacklistStatus,
    },
  });
});

// GET /api/admin/audit-logs
router.get('/audit-logs', (_req: AuthRequest, res: Response) => {
  const logs = store.getAuditLogs();
  return res.json({ logs });
});

// GET /api/admin/duplicates
router.get('/duplicates', (_req: AuthRequest, res: Response) => {
  const flags = store.getDuplicateFlags();
  return res.json({ duplicates: flags });
});

export default router;
