import crypto from 'node:crypto';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const ADMIN_TOKEN_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours

export type SessionRole = 'admin' | 'employee';

export interface SessionPayload {
  role: SessionRole;
  email: string;
  name: string;
  department?: string;
  userId?: number;
  exp: number;
  nonce: string;
}

function getSigningSecret(): string {
  return process.env['ADMIN_SESSION_SECRET']?.trim() || EPHEMERAL_FALLBACK_SECRET;
}

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasscodeHash(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derived = crypto.scryptSync(passcode, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyEnvPasscode(candidate: string, configuredSecret: string): boolean {
  if (!configuredSecret) return false;
  const digestA = crypto.createHash('sha256').update(candidate).digest();
  const digestB = crypto.createHash('sha256').update(configuredSecret).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function verifyEmailMatch(candidateEmail: string, expectedEmail: string): boolean {
  const a = candidateEmail.trim().toLowerCase();
  const b = expectedEmail.trim().toLowerCase();
  if (!a || !b) return false;
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signPayload(data: object): string {
  const payload = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedPayload<T extends { exp?: number }>(token: string, now = Date.now()): T | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as T;
    if (typeof parsed.exp !== 'number' || parsed.exp <= now) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function createAdminToken(now = Date.now()): string {
  return signPayload({
    role: 'admin',
    exp: now + ADMIN_TOKEN_TTL_MS,
    nonce: crypto.randomBytes(12).toString('hex'),
  });
}

export function verifyAdminToken(token: string, now = Date.now()): boolean {
  const parsed = verifySignedPayload<{ exp?: number; role?: string }>(token, now);
  return Boolean(parsed && (!parsed.role || parsed.role === 'admin'));
}

export function createSessionToken(
  input: Omit<SessionPayload, 'exp' | 'nonce'>,
  now = Date.now(),
): string {
  const payload: SessionPayload = {
    role: input.role,
    email: input.email.trim().toLowerCase(),
    name: input.name.trim(),
    department: input.department,
    userId: input.userId,
    exp: now + TOKEN_TTL_MS,
    nonce: crypto.randomBytes(12).toString('hex'),
  };
  return signPayload(payload);
}

export function verifySessionToken(token: string, now = Date.now()): SessionPayload | null {
  const parsed = verifySignedPayload<Partial<SessionPayload>>(token, now);
  if (!parsed) return null;
  if (parsed.role !== 'admin' && parsed.role !== 'employee') return null;
  if (typeof parsed.email !== 'string' || !parsed.email) return null;
  if (typeof parsed.name !== 'string' || !parsed.name) return null;
  return parsed as SessionPayload;
}
