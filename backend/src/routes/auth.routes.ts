import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { store } from '../services/store';
import { DbUserService } from '../services/db-user.service';
import { ENV } from '../config/env';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { User, Organization } from '../types';

const router = Router();

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  role: z.enum(['CANDIDATE', 'HR', 'COMPANY']), // Strictly prevents ADMIN registration
  companyName: z.string().optional(),
  registrationNumber: z.string().optional(),
  jobTitle: z.string().optional(),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

// POST /api/auth/register
router.post('/register', async (req, res: Response) => {
  try {
    const parseResult = RegisterSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }

    const { email, password, fullName, role, companyName, registrationNumber, jobTitle } =
      parseResult.data;

    // Check if user already exists
    const existing = await DbUserService.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);

    const newUser = await DbUserService.createUser({
      email,
      passwordHash,
      fullName,
      role,
      companyName,
      registrationNumber,
      jobTitle,
    });

    store.createAuditLog({
      actorUserId: newUser.id,
      actorEmail: newUser.email,
      actorRole: newUser.role,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: newUser.id,
      outcome: 'SUCCESS',
      metadata: { role: newUser.role, organizationId: newUser.organizationId },
    });

    const token = jwt.sign(
      { id: newUser.id, email: newUser.email, role: newUser.role },
      ENV.JWT_SECRET,
      { expiresIn: '24h' }
    );

    return res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        fullName: newUser.fullName,
        role: newUser.role,
        organizationId: newUser.organizationId,
        organizationName: newUser.organizationName,
        jobTitle: newUser.jobTitle,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({ error: 'Internal server error during registration.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res: Response) => {
  try {
    const parseResult = LoginSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }

    const { email, password } = parseResult.data;
    const user = await DbUserService.findUserByEmail(email);

    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (user.blacklistStatus === 'SUSPENDED' || user.blacklistStatus === 'BLACKLISTED') {
      return res.status(403).json({
        error: 'Your account has been suspended by Platform Administration due to a verified policy or fraud violation.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }

    const validPassword = bcrypt.compareSync(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      ENV.JWT_SECRET,
      { expiresIn: '24h' }
    );

    store.createAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      outcome: 'SUCCESS',
    });

    return res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        organizationId: user.organizationId,
        organizationName: user.organizationName,
        jobTitle: user.jobTitle,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Internal server error during login.' });
  }
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req: AuthRequest, res: Response) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

  const user = (await DbUserService.findUserById(req.user.id)) || store.getUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  let orgVerificationStatus: string | undefined;
  if (user.organizationId) {
    const org = store.getOrganizationById(user.organizationId);
    orgVerificationStatus = org?.verificationStatus;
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
      orgVerificationStatus,
    },
  });
});

// POST /api/auth/logout
router.post('/logout', authenticateToken, (req: AuthRequest, res: Response) => {
  store.createAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    actorRole: req.user!.role,
    action: 'USER_LOGOUT',
    entityType: 'User',
    entityId: req.user!.id,
    outcome: 'SUCCESS',
  });

  return res.json({ message: 'Logged out successfully.' });
});

// POST /api/auth/refresh
router.post('/refresh', (req, res: Response) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Refresh token required.' });
  }

  try {
    const payload = jwt.verify(token, ENV.JWT_SECRET) as {
      id: string;
      email: string;
      role: string;
    };

    const user = store.getUserById(payload.id);
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'User session invalid.' });
    }

    const newToken = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      ENV.JWT_SECRET,
      { expiresIn: '24h' }
    );

    return res.json({
      token: newToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        organizationId: user.organizationId,
        organizationName: user.organizationName,
      },
    });
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
});

// Alias Guest OTP endpoints on auth prefix as well
import { handleSendGuestOtp, handleVerifyGuestOtp } from './offer.routes';
router.post('/guest-otp/send', handleSendGuestOtp);
router.post('/guest/send-otp', handleSendGuestOtp);
router.post('/guest-otp/verify', handleVerifyGuestOtp);
router.post('/guest/verify-otp', handleVerifyGuestOtp);

export default router;
