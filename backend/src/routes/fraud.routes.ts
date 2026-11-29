import { Router, Response } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { z } from 'zod';
import { store } from '../services/store';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth';
import { FraudReport, BlacklistDecision, FraudAppeal } from '../types';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

// ==========================================
// 1. SUBMIT FRAUD REPORT (With Evidence)
// ==========================================
const SubmitFraudSchema = z.object({
  targetType: z.enum(['ORGANIZATION', 'HR_PROFESSIONAL', 'CANDIDATE']),
  targetEntityName: z.string().min(2),
  targetEntityIdentifier: z.string().min(2), // Email, website, or CIN
  targetOfferId: z.string().optional(),
  category: z.string().min(2),
  description: z.string().min(10, 'Description must detail the fraudulent conduct with evidence.'),
});

router.post(
  ['/reports', '/report'],
  authenticateToken,
  upload.array('evidence', 3),
  (req: AuthRequest, res: Response) => {
    try {
      const parseResult = SubmitFraudSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0].message });
      }

      const files = req.files as Express.Multer.File[] | undefined;
      const evidenceFiles: { filename: string; fileHash: string; uploadedAt: string }[] = [];
      const now = new Date().toISOString();

      if (files && files.length > 0) {
        for (const f of files) {
          const hash = crypto.createHash('sha256').update(f.buffer).digest('hex');
          evidenceFiles.push({
            filename: f.originalname,
            fileHash: hash,
            uploadedAt: now,
          });
        }
      } else {
        evidenceFiles.push({
          filename: 'statement_evidence.txt',
          fileHash: crypto.createHash('sha256').update(req.body.description).digest('hex'),
          uploadedAt: now,
        });
      }

      const newReport: FraudReport = {
        id: `fraud-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        reporterUserId: req.user!.id,
        reporterEmail: req.user!.email,
        targetType: parseResult.data.targetType,
        targetEntityName: parseResult.data.targetEntityName,
        targetEntityIdentifier: parseResult.data.targetEntityIdentifier,
        targetOfferId: parseResult.data.targetOfferId,
        category: parseResult.data.category,
        description: parseResult.data.description,
        evidenceFiles,
        status: 'SUBMITTED',
        createdAt: now,
        updatedAt: now,
      };

      store.createFraudReport(newReport);

      store.createAuditLog({
        actorUserId: req.user!.id,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: 'FRAUD_REPORT_SUBMITTED',
        entityType: 'FraudReport',
        entityId: newReport.id,
        outcome: 'SUCCESS',
        metadata: {
          target: newReport.targetEntityName,
          category: newReport.category,
        },
      });

      return res.status(201).json({
        message:
          'Fraud report received. It will be thoroughly investigated by Platform Administrators. Reports alone never cause immediate blacklisting.',
        report: newReport,
      });
    } catch (error) {
      console.error('Fraud report error:', error);
      return res.status(500).json({ error: 'Failed to submit fraud report.' });
    }
  }
);

// ==========================================
// 2. LIST FRAUD REPORTS
// ==========================================
router.get('/reports', authenticateToken, (req: AuthRequest, res: Response) => {
  const allReports = store.getFraudReports();

  if (req.user!.role === 'ADMIN' || req.user!.role === 'PLATFORM_ADMIN') {
    return res.json({ reports: allReports });
  }

  // Regular user only sees reports they filed
  const userReports = allReports.filter((r) => r.reporterUserId === req.user!.id);
  return res.json({ reports: userReports });
});

// ==========================================
// 3. PUBLIC CONFIRMED BLACKLIST REGISTRY
// ==========================================
router.get('/blacklist', (_req, res: Response) => {
  // Return only confirmed decisions with documented admin rationale
  const blacklist = store.getBlacklistDecisions();
  return res.json({
    totalBlacklisted: blacklist.length,
    records: blacklist,
  });
});

// ==========================================
// 4. SUBMIT APPEAL AGAINST BLACKLIST
// ==========================================
router.post('/appeals', authenticateToken, (req: AuthRequest, res: Response) => {
  const { blacklistDecisionId, explanation } = req.body as {
    blacklistDecisionId: string;
    explanation: string;
  };

  if (!blacklistDecisionId || !explanation || explanation.length < 15) {
    return res.status(400).json({
      error: 'Blacklist decision ID and comprehensive appeal explanation are required.',
    });
  }

  const decisions = store.getBlacklistDecisions();
  const decision = decisions.find((d) => d.id === blacklistDecisionId);

  if (!decision) {
    return res.status(404).json({ error: 'Blacklist decision record not found.' });
  }

  const now = new Date().toISOString();
  const newAppeal: FraudAppeal = {
    id: `appeal-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    blacklistDecisionId,
    submittedByUserId: req.user!.id,
    explanation,
    status: 'SUBMITTED',
    createdAt: now,
    updatedAt: now,
  };

  store.createFraudAppeal(newAppeal);
  decision.appealed = true;

  store.createAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    actorRole: req.user!.role,
    action: 'BLACKLIST_APPEAL_SUBMITTED',
    entityType: 'FraudAppeal',
    entityId: newAppeal.id,
    outcome: 'SUCCESS',
    metadata: { blacklistDecisionId },
  });

  return res.status(201).json({
    message: 'Appeal submitted successfully. A platform administrator will review the evidence.',
    appeal: newAppeal,
  });
});

// ==========================================
// 5. ADMIN INVESTIGATION & ADJUDICATION
// ==========================================
router.patch(
  '/reports/:id/investigate',
  authenticateToken,
  requireRole('ADMIN'),
  (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { status, investigationNotes, accusedResponse } = req.body;

    const report = store.getFraudReportById(id);
    if (!report) return res.status(404).json({ error: 'Report not found.' });

    const updated = store.updateFraudReport(id, {
      status,
      investigationNotes,
      accusedResponse,
    });

    store.createAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'FRAUD_INVESTIGATION_UPDATED',
      entityType: 'FraudReport',
      entityId: id,
      outcome: 'SUCCESS',
      metadata: { status, notes: investigationNotes },
    });

    return res.json({ message: 'Investigation updated.', report: updated });
  }
);

router.post(
  '/reports/:id/adjudicate',
  authenticateToken,
  requireRole('ADMIN'),
  (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { action, reasonSummary } = req.body as {
      action: 'DISMISSED' | 'FORMAL_WARNING' | 'TEMPORARY_SUSPENSION' | 'PERMANENT_BLACKLIST';
      reasonSummary: string;
    };

    if (!reasonSummary || reasonSummary.length < 10) {
      return res.status(400).json({ error: 'Comprehensive documented reason is mandatory for adjudication.' });
    }

    const report = store.getFraudReportById(id);
    if (!report) return res.status(404).json({ error: 'Report not found.' });

    const now = new Date().toISOString();
    let decision: BlacklistDecision | undefined;

    if (action === 'TEMPORARY_SUSPENSION' || action === 'PERMANENT_BLACKLIST') {
      decision = {
        id: `blk-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        fraudReportId: report.id,
        targetType: report.targetType,
        targetIdentifier: report.targetEntityIdentifier,
        targetName: report.targetEntityName,
        action,
        reasonSummary,
        decidedByAdminId: req.user!.id,
        effectiveAt: now,
      };
      store.createBlacklistDecision(decision);

      // If target is an organization in our database, update its status
      const matchedOrg = store
        .getOrganizations()
        .find(
          (o) =>
            o.tradeName.toLowerCase() === report.targetEntityName.toLowerCase() ||
            o.primaryEmailDomain.toLowerCase() === report.targetEntityIdentifier.toLowerCase()
        );
      if (matchedOrg) {
        store.updateOrganization(matchedOrg.id, {
          verificationStatus: action === 'PERMANENT_BLACKLIST' ? 'BLACKLISTED' : 'SUSPENDED',
        });
      }
    }

    const updatedReport = store.updateFraudReport(id, {
      status: action === 'DISMISSED' ? 'DISMISSED' : action === 'FORMAL_WARNING' ? 'WARNING_ISSUED' : 'ADJUDICATED_FRAUD',
      decision,
    });

    store.createAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'FRAUD_REPORT_ADJUDICATED',
      entityType: 'FraudReport',
      entityId: id,
      outcome: 'SUCCESS',
      metadata: { action, reasonSummary },
    });

    return res.json({
      message: `Report adjudicated with outcome: ${action}`,
      report: updatedReport,
      decision,
    });
  }
);

export default router;
