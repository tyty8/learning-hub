import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

// URL param `id` is `${userId}::${itemId}` — both parts are validated below.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const parts = id.split('::');
    if (parts.length !== 2) {
      return NextResponse.json({ error: 'Invalid id format' }, { status: 400 });
    }
    const [userId, itemId] = parts;

    const body = await req.json() as { grade?: unknown; feedback?: unknown };
    const { grade, feedback } = body;

    if (typeof grade !== 'number' || !Number.isInteger(grade) || grade < 0 || grade > 10000) {
      return NextResponse.json({ error: 'grade must be a non-negative integer' }, { status: 400 });
    }

    await sql`UPDATE test_results
      SET grade = ${grade}, feedback = ${String(feedback || '')}, graded_at = NOW()
      WHERE user_id = ${userId} AND item_id = ${itemId}`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[grade PUT]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
