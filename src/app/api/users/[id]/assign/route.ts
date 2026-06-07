import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { moduleId } = await req.json();
  // Check if assignment exists
  const rows = await sql`SELECT 1 FROM user_module_assignments WHERE user_id = ${id} AND module_id = ${moduleId}`;
  if (rows.length > 0) {
    await sql`DELETE FROM user_module_assignments WHERE user_id = ${id} AND module_id = ${moduleId}`;
  } else {
    await sql`INSERT INTO user_module_assignments (user_id, module_id) VALUES (${id}, ${moduleId}) ON CONFLICT DO NOTHING`;
  }
  return NextResponse.json({ ok: true });
}
