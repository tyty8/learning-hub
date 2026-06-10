import { describe, it, expect, beforeAll } from 'vitest';
import { encodeSession, decodeSession } from '@/lib/session';

beforeAll(() => {
  process.env.SESSION_SECRET = 'test-secret-for-unit-tests';
});

describe('session tokens', () => {
  it('round-trips a session', () => {
    const token = encodeSession({ userId: 'u_1', role: 'admin' });
    const decoded = decodeSession(token);
    expect(decoded?.userId).toBe('u_1');
    expect(decoded?.role).toBe('admin');
  });

  it('adds an expiry automatically', () => {
    const token = encodeSession({ userId: 'u_1', role: 'admin' });
    const decoded = decodeSession(token);
    expect(decoded?.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it('rejects an expired token', () => {
    const token = encodeSession({ userId: 'u_1', role: 'admin', exp: Math.floor(Date.now() / 1000) - 10 });
    expect(decodeSession(token)).toBeNull();
  });

  it('rejects a token without expiry (legacy format)', () => {
    // Hand-build a payload with no exp and a valid signature shape — must be rejected
    const token = encodeSession({ userId: 'u_1', role: 'admin' });
    const [, sig] = [token.slice(0, token.lastIndexOf('.')), token.slice(token.lastIndexOf('.') + 1)];
    const legacyPayload = Buffer.from(JSON.stringify({ userId: 'u_1', role: 'admin' })).toString('base64url');
    expect(decodeSession(`${legacyPayload}.${sig}`)).toBeNull();
  });

  it('rejects a tampered payload', () => {
    const token = encodeSession({ userId: 'u_1', role: 'learner' });
    const dot = token.lastIndexOf('.');
    const sig = token.slice(dot + 1);
    const forged = Buffer.from(JSON.stringify({ userId: 'u_1', role: 'admin', exp: Math.floor(Date.now() / 1000) + 9999 })).toString('base64url');
    expect(decodeSession(`${forged}.${sig}`)).toBeNull();
  });

  it('rejects garbage', () => {
    expect(decodeSession('not-a-token')).toBeNull();
    expect(decodeSession('a.b')).toBeNull();
    expect(decodeSession('')).toBeNull();
  });
});
