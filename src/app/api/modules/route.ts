import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { uid } from '@/lib/data';
import { requireAdmin } from '@/lib/session';

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const id = uid('mod');
    await sql`INSERT INTO modules (id, title, emoji, color, published, landing)
      VALUES (${id}, 'Módulo sin título', '📘', '#1f6feb', false, '{}')`;
    return NextResponse.json({ id });
  } catch (e) {
    console.error('[modules POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
