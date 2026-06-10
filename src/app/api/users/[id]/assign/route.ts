import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { readJson, schemas } from '@/lib/validate';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const { data, error } = await readJson(req, schemas.assignToggle);
    if (error) return error;
    const { moduleId } = data;
    const rows = await sql`SELECT 1 FROM user_module_assignments WHERE user_id = ${id} AND module_id = ${moduleId}`;
    if (rows.length > 0) {
      await sql`DELETE FROM user_module_assignments WHERE user_id = ${id} AND module_id = ${moduleId}`;
    } else {
      await sql`INSERT INTO user_module_assignments (user_id, module_id) VALUES (${id}, ${moduleId}) ON CONFLICT DO NOTHING`;
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[assign POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** Sets or clears the due date on an existing assignment. */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const { data, error } = await readJson(req, schemas.assignDue);
    if (error) return error;
    const dueIso = data.dueAt ? new Date(data.dueAt).toISOString() : null;
    await sql`UPDATE user_module_assignments SET due_at = ${dueIso}
      WHERE user_id = ${id} AND module_id = ${data.moduleId}`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[assign PUT]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
