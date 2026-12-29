import fs from 'fs';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';

export interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName?: string;
}

interface FirebaseClientConfig {
  apiKey: string;
  projectId: string;
}

let cachedConfig: FirebaseClientConfig | null = null;

function getFirebaseConfig(): FirebaseClientConfig {
  if (cachedConfig) return cachedConfig;
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  const parsed = JSON.parse(raw) as FirebaseClientConfig;
  cachedConfig = parsed;
  return parsed;
}

const FALLBACK_DEFAULT_ADMINS = ['ranjhafarhan363@gmail.com'];
let warnedDefaultAdmin = false;

export function getAllowedAdminEmails(): Set<string> {
  const envRaw = (process.env.ADMIN_EMAILS || '').trim();
  if (envRaw.length > 0) {
    const configured = envRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.includes('@'));
    if (configured.length > 0) {
      return new Set(configured);
    }
  }
  if (!warnedDefaultAdmin) {
    warnedDefaultAdmin = true;
    console.warn(
      '[CoreVault Auth] ADMIN_EMAILS env var not set; using fallback initial admin email.'
    );
  }
  return new Set(FALLBACK_DEFAULT_ADMINS);
}

export function getAdminConfigSummary(): { envConfigured: boolean; adminCount: number } {
  const envRaw = (process.env.ADMIN_EMAILS || '').trim();
  const allowed = getAllowedAdminEmails();
  return {
    envConfigured: envRaw.length > 0,
    adminCount: allowed.size,
  };
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser | null> {
  if (!idToken || idToken.length > 4096) return null;
  const { apiKey } = getFirebaseConfig();
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });
  if (!resp.ok) return null;
  const data = (await resp.json()) as {
    users?: Array<{
      localId?: string;
      email?: string;
      emailVerified?: boolean;
      displayName?: string;
    }>;
  };
  const user = data.users?.[0];
  if (!user || !user.localId || !user.email) return null;
  return {
    uid: user.localId,
    email: user.email.toLowerCase(),
    emailVerified: Boolean(user.emailVerified),
    displayName: user.displayName,
  };
}

export interface AuthenticatedRequest extends Request {
  authUser?: VerifiedUser;
}

export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in as an admin.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const user = await verifyFirebaseIdToken(token);
    if (!user) {
      res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
      return;
    }
    if (!user.emailVerified) {
      res.status(403).json({ error: 'Verified email address required for admin actions.' });
      return;
    }
    const allowed = getAllowedAdminEmails();
    if (!allowed.has(user.email)) {
      res.status(403).json({ error: 'Admin permission required.' });
      return;
    }
    req.authUser = user;
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(500).json({ error: 'Unable to verify authentication session.' });
  }
}
