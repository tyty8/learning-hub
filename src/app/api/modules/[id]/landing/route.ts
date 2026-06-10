import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { readJson, schemas } from '@/lib/validate';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    // Schema only admits known landing keys, preventing arbitrary JSONB injection
    const { data, error } = await readJson(req, schemas.landingUpdate);
    if (error) return error;
    await sql`UPDATE modules SET landing = landing || ${JSON.stringify(data)}::jsonb WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[landing PUT]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
