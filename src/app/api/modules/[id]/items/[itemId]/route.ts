import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  const { itemId } = await params;
  const body = await req.json();
  const { title, lesson, mc, open, file: fileConf } = body;
  if (title !== undefined) await sql`UPDATE module_items SET title = ${title} WHERE id = ${itemId}`;
  if (lesson !== undefined) await sql`UPDATE module_items SET lesson = ${JSON.stringify(lesson)} WHERE id = ${itemId}`;
  if (mc !== undefined) await sql`UPDATE module_items SET mc_config = ${JSON.stringify(mc)} WHERE id = ${itemId}`;
  if (open !== undefined) await sql`UPDATE module_items SET open_config = ${JSON.stringify(open)} WHERE id = ${itemId}`;
  if (fileConf !== undefined) await sql`UPDATE module_items SET file_config = ${JSON.stringify(fileConf)} WHERE id = ${itemId}`;
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  const { itemId } = await params;
  await sql`DELETE FROM module_items WHERE id = ${itemId}`;
  return NextResponse.json({ ok: true });
}
