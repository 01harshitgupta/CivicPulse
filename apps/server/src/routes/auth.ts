import { Router } from 'express';
import { loginSchema, registerSchema } from '@civicpulse/shared';
import { env, isSupabaseAuthConfigured } from '../config/env.js';
import { getRepository } from '../db/index.js';
import { requireAuth, signAccessToken } from '../middleware/auth.js';
import { AppError } from '../middleware/error.js';
import { hashPassword, verifyPassword } from '../utils/crypto.js';

export const authRouter = Router();

authRouter.post('/register', async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const repo = await getRepository();
    const org = await repo.getDefaultOrganization();

    const existing = await repo.findUserByEmail(input.email);
    if (existing) {
      throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS');
    }

    // Never allow self-registration as super_admin
    const safeRole = input.role === 'super_admin' ? 'operator' : input.role;
    const user = await repo.createUser({
      organizationId: org.id,
      email: input.email,
      fullName: input.fullName,
      passwordHash: hashPassword(input.password),
      role: safeRole,
    });

    await repo.addAuditLog({
      organizationId: org.id,
      actorUserId: user.id,
      actorLabel: user.fullName,
      action: 'USER_REGISTERED',
      entityType: 'user',
      entityId: user.id,
      details: { email: user.email, role: user.role },
    });

    const token = signAccessToken(user);
    res.status(201).json({
      token,
      user,
      organization: org,
      authMode: isSupabaseAuthConfigured ? 'supabase' : 'local_demo_jwt',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const repo = await getRepository();
    const stored = await repo.findUserByEmail(input.email);
    if (!stored || !stored.isActive) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    if (!verifyPassword(input.password, stored.passwordHash)) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const { passwordHash: _pw, authUid: _au, ...user } = stored;
    const org = await repo.getOrganizationById(user.organizationId);
    const token = signAccessToken(user);

    res.json({
      token,
      user,
      organization: org,
      authMode: isSupabaseAuthConfigured ? 'supabase' : 'local_demo_jwt',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/demo-login', async (req, res, next) => {
  try {
    if (!env.ENABLE_DEMO_MODE) {
      throw new AppError(403, 'Local demo mode is disabled on this server', 'DEMO_DISABLED');
    }
    const repo = await getRepository();
    const requestedRole = req.body?.role === 'operator' ? 'operator' : 'org_admin';
    const targetEmail =
      requestedRole === 'operator' ? 'operator@civicpulse.demo' : 'admin@civicpulse.demo';
    const stored = await repo.findUserByEmail(targetEmail);
    if (!stored) {
      throw new AppError(404, 'Demo account not seeded. Run npm run seed.', 'DEMO_USER_MISSING');
    }
    const { passwordHash: _pw, authUid: _au, ...user } = stored;
    const org = await repo.getOrganizationById(user.organizationId);
    const token = signAccessToken(user);

    res.json({
      token,
      user,
      organization: org,
      authMode: 'local_demo_jwt',
      demoMode: true,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const repo = await getRepository();
    const org = await repo.getOrganizationById(req.user!.organizationId);
    res.json({
      user: req.user,
      organization: org,
      authMode: req.authMode ?? 'local_demo_jwt',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireAuth, async (req, res, next) => {
  try {
    const repo = await getRepository();
    await repo.addAuditLog({
      organizationId: req.user!.organizationId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'USER_LOGOUT',
      entityType: 'user',
      entityId: req.user!.id,
      details: {},
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
