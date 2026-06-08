import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAuth } from '@/lib/session';

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await req.json() as { userId?: string; moduleId?: string; itemId?: string };
    const { userId, moduleId, itemId } = body;
    if (!userId || !moduleId || !itemId) {
      return NextResponse.json({ error: 'userId, moduleId and itemId are required' }, { status: 400 });
    }
    // Validate the target user exists
    const [user] = await sql`SELECT id FROM users WHERE id = ${userId}`;
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    await sql`INSERT INTO learner_progress (user_id, module_id, item_id)
      VALUES (${userId}, ${moduleId}, ${itemId})
      ON CONFLICT (user_id, item_id) DO NOTHING`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[progress POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  // Resetting a learner's progress is an admin action
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  if (auth.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  try {
    const body = await req.json() as { userId?: string; moduleId?: string };
    const { userId, moduleId } = body;
    if (!userId || !moduleId) {
      return NextResponse.json({ error: 'userId and moduleId are required' }, { status: 400 });
    }
    // Validate user exists
    const [user] = await sql`SELECT id FROM users WHERE id = ${userId}`;
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    // Delete progress and associated results atomically
    await sql.transaction([
      sql`DELETE FROM learner_progress WHERE user_id = ${userId} AND module_id = ${moduleId}`,
      sql`DELETE FROM test_results WHERE user_id = ${userId}
          AND item_id IN (SELECT id FROM module_items WHERE module_id = ${moduleId})`,
    ]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[progress DELETE]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
