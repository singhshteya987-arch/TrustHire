import { Router, Response } from 'express';
import { z } from 'zod';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { store } from '../services/store';
import { DbUserService } from '../services/db-user.service';

const router = Router();

const UpdateProfileSchema = z.object({
  fullName: z.string().min(2).optional(),
  phone: z.string().optional(),
  institution: z.string().optional(),
  graduationYear: z.coerce.number().int().min(1970).max(2035).optional(),
  degree: z.string().optional(),
  headline: z.string().max(200).optional(),
});

// GET /api/v1/users/profile
router.get('/profile', authenticateToken, async (req: AuthRequest, res: Response) => {
  const user = (await DbUserService.findUserById(req.user!.id)) || store.getUserById(req.user!.id);
  if (!user) {
    return res.status(404).json({ error: 'User profile not found.' });
  }

  return res.json({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      organizationId: user.organizationId,
      organizationName: user.organizationName,
      jobTitle: user.jobTitle,
      isActive: user.isActive,
      createdAt: user.createdAt,
    },
  });
});

// PATCH /api/v1/users/profile
router.patch('/profile', authenticateToken, async (req: AuthRequest, res: Response) => {
  const parseResult = UpdateProfileSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({ error: parseResult.error.errors[0].message });
  }

  const user = (await DbUserService.findUserById(req.user!.id)) || store.getUserById(req.user!.id);
  if (!user) {
    return res.status(404).json({ error: 'User profile not found.' });
  }

  const updated = await DbUserService.updateUser(req.user!.id, {
    fullName: parseResult.data.fullName || user.fullName,
  });

  store.createAuditLog({
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: 'USER_PROFILE_UPDATED',
    entityType: 'User',
    entityId: user.id,
    outcome: 'SUCCESS',
    metadata: parseResult.data,
  });

  return res.json({
    message: 'Profile updated successfully.',
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      organizationId: user.organizationId,
      organizationName: user.organizationName,
      jobTitle: user.jobTitle,
      isActive: user.isActive,
      createdAt: user.createdAt,
    },
  });
});

export default router;
