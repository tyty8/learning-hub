import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const body = await req.json() as Record<string, unknown>;
    const { title, emoji, color, archived, published } = body;
    if (title !== undefined) await sql`UPDATE modules SET title = ${title as string} WHERE id = ${id}`;
    if (emoji !== undefined) await sql`UPDATE modules SET emoji = ${emoji as string} WHERE id = ${id}`;
    if (color !== undefined) await sql`UPDATE modules SET color = ${color as string} WHERE id = ${id}`;
    if (archived !== undefined) await sql`UPDATE modules SET archived = ${archived as boolean} WHERE id = ${id}`;
    if (published !== undefined) await sql`UPDATE modules SET published = ${published as boolean} WHERE id = ${id}`;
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
