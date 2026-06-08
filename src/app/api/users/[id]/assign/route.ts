import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const { moduleId } = body as { moduleId?: string };
    if (!moduleId) return NextResponse.json({ error: 'moduleId required' }, { status: 400 });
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
