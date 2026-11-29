import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env';
import { store } from '../services/store';
import { DbUserService } from '../services/db-user.service';
import { UserRole } from '../types';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: UserRole;
    fullName: string;
    organizationId?: string;
  };
}

export async function authenticateToken(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required. Please log in.' });
  }

  try {
    const payload = jwt.verify(token, ENV.JWT_SECRET) as {
      id: string;
      email: string;
      role: UserRole;
    };

    let user = store.getUserById(payload.id);
    if (!user) {
      user = await DbUserService.findUserById(payload.id);
    }
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'User session invalid or deactivated.' });
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      organizationId: user.organizationId,
    };
    next();
  } catch {
    return res.status(403).json({ error: 'Invalid or expired token.' });
  }
}

export async function authenticateOptionalToken(req: AuthRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return next();
  }

  try {
    const payload = jwt.verify(token, ENV.JWT_SECRET) as {
      id: string;
      email: string;
      role: UserRole;
    };

    let user = store.getUserById(payload.id);
    if (!user) {
      user = await DbUserService.findUserById(payload.id);
    }
    if (user && user.isActive) {
      req.user = {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        organizationId: user.organizationId,
      };
    }
  } catch {
    // Optional token - ignore error and proceed as guest
  }
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const effectiveAllowed = new Set<UserRole>(allowedRoles);
    if (effectiveAllowed.has('ADMIN')) effectiveAllowed.add('PLATFORM_ADMIN');
    if (effectiveAllowed.has('PLATFORM_ADMIN')) effectiveAllowed.add('ADMIN');

    if (!effectiveAllowed.has(req.user.role)) {
      return res.status(403).json({
        error: `Forbidden. Action requires one of: ${allowedRoles.join(', ')}. Your role: ${req.user.role}`,
      });
    }

    next();
  };
}

export function requireVerifiedOrg(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  if (req.user.role === 'HR' || req.user.role === 'COMPANY') {
    if (!req.user.organizationId) {
      return res.status(403).json({ error: 'User is not linked to any company/organization.' });
    }

    const org = store.getOrganizationById(req.user.organizationId);
    if (!org) {
      return res.status(403).json({ error: 'Organization record not found.' });
    }

    if (org.verificationStatus !== 'VERIFIED') {
      return res.status(403).json({
        error: `Action restricted. Your organization '${org.tradeName}' verification status is '${org.verificationStatus}'. Awaiting Platform Admin verification.`,
      });
    }
  }

  next();
}
