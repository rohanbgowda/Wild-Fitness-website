import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  profile?: {
    id: number;
    uid: string;
    name: string;
    email: string;
    role: string;
  };
}

function getConfiguredAdminEmails(): string[] {
  const raw = process.env['ADMIN_EMAILS'] ?? '';
  const fromEnv = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const ownerDefault = 'rohanbgowda82@gmail.com';
  return Array.from(new Set([ownerDefault, ...fromEnv]));
}

export async function syncUserProfile(decoded: DecodedIdToken) {
  const uid = decoded.uid;
  const email = (decoded.email ?? '').toLowerCase();
  const name = decoded.name ?? (email ? email.split('@')[0] : 'Admin User');
  const adminEmails = getConfiguredAdminEmails();
  const isEnvAdmin = email !== '' && adminEmails.includes(email);

  try {
    const existing = await db
      .select()
      .from(profiles)
      .where(eq(profiles.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      const nextRole = isEnvAdmin ? 'admin' : current.role;
      const [updated] = await db
        .update(profiles)
        .set({ email, name, role: nextRole })
        .where(eq(profiles.uid, uid))
        .returning();
      return updated;
    }

    const [inserted] = await db
      .insert(profiles)
      .values({
        uid,
        name,
        email,
        role: isEnvAdmin ? 'admin' : 'member',
      })
      .onConflictDoUpdate({
        target: profiles.uid,
        set: { email, name },
      })
      .returning();

    return inserted;
  } catch (error) {
    console.error('Database profile sync failed:', error);
    throw new Error('Authentication profile lookup failed.', { cause: error });
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing sign-in token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty sign-in token.' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Session expired or invalid.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Admin sign-in required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty sign-in token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const profile = await syncUserProfile(decoded);
    if (!profile || profile.role !== 'admin') {
      res.status(403).json({
        error: 'Forbidden: This account does not have WILD FITNESS administrator access.',
      });
      return;
    }
    req.user = decoded;
    req.profile = profile;
    next();
  } catch (error) {
    console.error('Admin verification failed:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired admin session.' });
  }
};
