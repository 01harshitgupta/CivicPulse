import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import type { User, UserRole } from '@civicpulse/shared';
import { env, isSupabaseAuthConfigured } from '../config/env.js';
import { getRepository } from '../db/index.js';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  organizationId: string;
  role: UserRole;
  mode: 'local_demo_jwt' | 'supabase';
}

declare global {
  namespace Express {
    interface Request {
      user?: User;
      authMode?: 'local_demo_jwt' | 'supabase';
      requestId?: string;
    }
  }
}

export function signAccessToken(user: User): string {
  const payload: AuthTokenPayload = {
    sub: user.id,
    email: user.email,
    organizationId: user.organizationId,
    role: user.role,
    mode: isSupabaseAuthConfigured ? 'supabase' : 'local_demo_jwt',
  };
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '24h' });
}

async function resolveSupabaseUser(token: string): Promise<User | null> {
  if (!isSupabaseAuthConfigured) return null;
  try {
    const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: env.SUPABASE_ANON_KEY,
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { id?: string; email?: string };
    if (!data.id) return null;
    const repo = await getRepository();
    const byUid = await repo.findUserByAuthUid(data.id);
    if (byUid) return byUid;
    if (data.email) {
      const byEmail = await repo.findUserByEmail(data.email);
      if (byEmail) {
        const { passwordHash: _pw, authUid: _au, ...user } = byEmail;
        return user;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Missing bearer token', code: 'UNAUTHORIZED' });
      return;
    }

    // 1. Try local signed JWT first
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
      const repo = await getRepository();
      const user = await repo.findUserById(decoded.sub);
      if (!user || !user.isActive) {
        res.status(401).json({ error: 'User account inactive or not found', code: 'UNAUTHORIZED' });
        return;
      }
      req.user = user;
      req.authMode = decoded.mode ?? 'local_demo_jwt';
      next();
      return;
    } catch {
      // Fall through to Supabase Auth check if configured
    }

    // 2. Try Supabase Auth JWT if configured
    if (isSupabaseAuthConfigured) {
      const sbUser = await resolveSupabaseUser(token);
      if (sbUser && sbUser.isActive) {
        req.user = sbUser;
        req.authMode = 'supabase';
        next();
        return;
      }
    }

    res.status(401).json({ error: 'Invalid or expired authentication token', code: 'INVALID_TOKEN' });
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Insufficient permissions. Required role: ${allowedRoles.join(' or ')}`,
        code: 'FORBIDDEN',
      });
      return;
    }
    next();
  };
}
