import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { readJson, schemas } from '@/lib/validate';

/** Bulk enroll/unenroll a set of learners in one module. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id: moduleId } = await params;
    const { data, error } = await readJson(req, schemas.bulkEnroll);
    if (error) return error;

    const [mod] = await sql`SELECT id FROM modules WHERE id = ${moduleId}`;
    if (!mod) return NextResponse.json({ error: 'Module not found' }, { status: 404 });

    if (data.action === 'add') {
      await sql.transaction(
        data.userIds.map((userId) =>
          sql`INSERT INTO user_module_assignments (user_id, module_id) VALUES (${userId}, ${moduleId}) ON CONFLICT DO NOTHING`
        )
      );
    } else {
      await sql.transaction(
        data.userIds.map((userId) =>
          sql`DELETE FROM user_module_assignments WHERE user_id = ${userId} AND module_id = ${moduleId}`
        )
      );
    }
    return NextResponse.json({ ok: true, count: data.userIds.length });
  } catch (e) {
    console.error('[enroll POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
