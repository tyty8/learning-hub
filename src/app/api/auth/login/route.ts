import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { sql } from '@/lib/db';
import { setSessionCookie } from '@/lib/session';
import { ensureSchemaOnce, seedDatabase } from '@/lib/data';
import { rateLimit, rateLimitReset } from '@/lib/ratelimit';
import { readJson, schemas } from '@/lib/validate';

const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000; // 10 minutes

function constantEq(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function clientIp(req: NextRequest): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
}

export async function POST(req: NextRequest) {
  try {
    const ip = clientIp(req);
    const limit = rateLimit(`login:${ip}`, MAX_ATTEMPTS, WINDOW_MS);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Demasiados intentos. Vuelve a intentarlo en ${Math.max(1, Math.ceil(limit.retryAfter / 60))} min.` },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } }
      );
    }

    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) {
      return NextResponse.json(
        { error: 'ADMIN_PASSWORD is not configured on the server.' },
        { status: 500 }
      );
    }

    const { data, error } = await readJson(req, schemas.login);
    if (error) return error;

    if (!constantEq(data.password, adminPassword)) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }
    rateLimitReset(`login:${ip}`);

    await ensureSchemaOnce();

    // Auto-seed on first boot when no users exist yet
    const adminRows = await sql`SELECT id FROM users WHERE role = 'admin' LIMIT 1`;
    if (adminRows.length === 0) {
      await seedDatabase();
    }

    const [admin] = await sql`SELECT id FROM users WHERE role = 'admin' LIMIT 1`;
    if (!admin) {
      return NextResponse.json({ error: 'No admin user found' }, { status: 500 });
    }

    const res = NextResponse.json({ ok: true });
    setSessionCookie(res, { userId: admin.id as string, role: 'admin' });
    return res;
  } catch (e) {
    console.error('[login]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
