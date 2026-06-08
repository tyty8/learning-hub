import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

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

    const body = await req.json() as { archived?: unknown };
    const archived = Boolean(body.archived);

    if (archived) {
      await sql`UPDATE test_results SET archived = true, archived_at = NOW()
        WHERE user_id = ${userId} AND item_id = ${itemId}`;
    } else {
      await sql`UPDATE test_results SET archived = false, archived_at = NULL
        WHERE user_id = ${userId} AND item_id = ${itemId}`;
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[archive PUT]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
