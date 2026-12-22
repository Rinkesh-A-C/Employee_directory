import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken, type SessionRole } from '../lib/admin-passcode.ts';
import { getResolvedAdminEmail } from '../db/admin.ts';

export interface SessionUser {
  role: SessionRole;
  email: string;
  name: string;
  uid: string;
  department?: string;
  userId?: number;
  authProvider: 'credentials' | 'google';
}

export interface AuthRequest extends Request {
  session?: SessionUser;
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice('Bearer '.length).trim();
  }
  const sessionHeader = req.headers['x-session-token'];
  if (typeof sessionHeader === 'string' && sessionHeader.trim()) {
    return sessionHeader.trim();
  }
  return '';
}

export const requireSession = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      error: 'Authentication required. Please sign in as Admin or Employee.',
      code: 'AUTH_REQUIRED',
    });
    return;
  }

  // First try server-signed HMAC session token (email/password login)
  const localSession = verifySessionToken(token);
  if (localSession) {
    req.session = {
      role: localSession.role,
      email: localSession.email,
      name: localSession.name,
      uid: `${localSession.role}:${localSession.userId ?? localSession.email}`,
      department: localSession.department,
      userId: localSession.userId,
      authProvider: 'credentials',
    };
    next();
    return;
  }

  // Fallback to Firebase ID token (Google Sign-In)
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email ?? '').trim().toLowerCase();
    const adminEmail = await getResolvedAdminEmail();
    const isAdmin = Boolean(decoded.email_verified && email && email === adminEmail);

    req.session = {
      role: isAdmin ? 'admin' : 'employee',
      email: email || 'user@meridian.io',
      name: typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim() : email,
      uid: decoded.uid,
      authProvider: 'google',
    };
    next();
  } catch {
    res.status(401).json({
      error: 'Your session is invalid or expired. Please sign in again.',
      code: 'SESSION_EXPIRED',
    });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  if (!req.session) {
    res.status(401).json({
      error: 'Authentication required.',
      code: 'AUTH_REQUIRED',
    });
    return;
  }
  if (req.session.role !== 'admin') {
    res.status(403).json({
      error: 'Administrator privileges are required for this action.',
      code: 'ADMIN_REQUIRED',
    });
    return;
  }
  next();
};
