import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id: moduleId, itemId } = await params;
    const body = await req.json() as { dir?: number };
    const dir = body.dir;
    if (dir !== -1 && dir !== 1) {
      return NextResponse.json({ error: 'dir must be -1 or 1' }, { status: 400 });
    }

    const items = await sql`SELECT id, position FROM module_items WHERE module_id = ${moduleId} ORDER BY position ASC`;
    const idx = items.findIndex((r) => r.id === itemId);
    const j = idx + dir;
    if (idx < 0 || j < 0 || j >= items.length) return NextResponse.json({ ok: true });

    const aPos = items[idx].position as number;
    const bPos = items[j].position as number;
    const aId  = items[idx].id as string;
    const bId  = items[j].id  as string;

    // Swap atomically inside a transaction
    await sql.transaction([
      sql`UPDATE module_items SET position = ${bPos} WHERE id = ${aId}`,
      sql`UPDATE module_items SET position = ${aPos} WHERE id = ${bId}`,
    ]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[move POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
