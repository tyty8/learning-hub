import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { readJson, schemas } from '@/lib/validate';

/** Sets the full item order of a module (used by drag-and-drop). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id: moduleId } = await params;
    const { data, error } = await readJson(req, schemas.itemsReorder);
    if (error) return error;

    const rows = await sql`SELECT id FROM module_items WHERE module_id = ${moduleId}`;
    const existing = new Set(rows.map((r) => r.id as string));
    const order = data.order.filter((id) => existing.has(id));
    if (order.length !== existing.size) {
      return NextResponse.json({ error: 'Order must include every item of the module' }, { status: 400 });
    }

    await sql.transaction(order.map((id, idx) => sql`UPDATE module_items SET position = ${idx} WHERE id = ${id}`));
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[items reorder POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
