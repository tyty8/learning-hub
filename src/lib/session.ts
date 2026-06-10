import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

export interface SessionData {
  userId: string;
  role: 'admin' | 'learner';
  /** Unix epoch seconds after which the token is no longer valid. */
  exp?: number;
}

export const SESSION_COOKIE = 'lc_sid';
const COOKIE = SESSION_COOKIE;
const MAX_AGE = 7 * 24 * 60 * 60; // 7 days in seconds

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error('SESSION_SECRET environment variable is required');
  return s;
}

function sign(payload: string): string {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}

export function encodeSession(data: SessionData): string {
  const withExp: SessionData = { ...data, exp: data.exp ?? Math.floor(Date.now() / 1000) + MAX_AGE };
  const payload = Buffer.from(JSON.stringify(withExp)).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function decodeSession(token: string): SessionData | null {
  try {
    const dot = token.lastIndexOf('.');
    if (dot < 0) return null;
    const payload = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    const expected = Buffer.from(sign(payload), 'base64url');
    const actual = Buffer.from(sig, 'base64url');
    if (expected.length !== actual.length) return null;
    if (!crypto.timingSafeEqual(expected, actual)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionData;
    // Tokens must carry an expiry; reject missing or elapsed ones so a leaked
    // cookie value cannot be replayed indefinitely.
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

export function getSession(req: NextRequest): SessionData | null {
  const token = req.cookies.get(COOKIE)?.value;
  if (!token) return null;
  return decodeSession(token);
}

export function setSessionCookie(res: NextResponse, data: SessionData): void {
  res.cookies.set(COOKIE, encodeSession(data), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE,
    path: '/',
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(COOKIE, '', { httpOnly: true, maxAge: 0, path: '/' });
}

/** Returns the session or a 401 NextResponse. */
export function requireAuth(req: NextRequest): SessionData | NextResponse {
  const session = getSession(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return session;
}

/** Returns an admin session or a 401/403 NextResponse. */
export function requireAdmin(req: NextRequest): SessionData | NextResponse {
  const session = getSession(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  return session;
}
