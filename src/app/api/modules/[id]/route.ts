import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { readJson, schemas } from '@/lib/validate';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const { data, error } = await readJson(req, schemas.moduleUpdate);
    if (error) return error;
    const { title, emoji, color, archived, published } = data;
    if (title !== undefined) await sql`UPDATE modules SET title = ${title} WHERE id = ${id}`;
    if (emoji !== undefined) await sql`UPDATE modules SET emoji = ${emoji} WHERE id = ${id}`;
    if (color !== undefined) await sql`UPDATE modules SET color = ${color} WHERE id = ${id}`;
    if (archived !== undefined) await sql`UPDATE modules SET archived = ${archived} WHERE id = ${id}`;
    if (published !== undefined) await sql`UPDATE modules SET published = ${published} WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[modules PUT]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    await sql`DELETE FROM modules WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[modules DELETE]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
