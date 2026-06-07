import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const { title, emoji, color, archived, published } = body;
  if (title !== undefined) await sql`UPDATE modules SET title = ${title} WHERE id = ${id}`;
  if (emoji !== undefined) await sql`UPDATE modules SET emoji = ${emoji} WHERE id = ${id}`;
  if (color !== undefined) await sql`UPDATE modules SET color = ${color} WHERE id = ${id}`;
  if (archived !== undefined) await sql`UPDATE modules SET archived = ${archived} WHERE id = ${id}`;
  if (published !== undefined) await sql`UPDATE modules SET published = ${published} WHERE id = ${id}`;
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await sql`DELETE FROM modules WHERE id = ${id}`;
  return NextResponse.json({ ok: true });
}
