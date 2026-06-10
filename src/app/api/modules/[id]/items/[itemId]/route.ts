import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { readJson, schemas } from '@/lib/validate';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { itemId } = await params;
    const { data, error } = await readJson(req, schemas.itemUpdate);
    if (error) return error;
    const { title, lesson, mc, open, file: fileConf } = data;
    if (title !== undefined) await sql`UPDATE module_items SET title = ${title} WHERE id = ${itemId}`;
    if (lesson !== undefined) await sql`UPDATE module_items SET lesson = ${JSON.stringify(lesson)} WHERE id = ${itemId}`;
    if (mc !== undefined) await sql`UPDATE module_items SET mc_config = ${JSON.stringify(mc)} WHERE id = ${itemId}`;
    if (open !== undefined) await sql`UPDATE module_items SET open_config = ${JSON.stringify(open)} WHERE id = ${itemId}`;
    if (fileConf !== undefined) await sql`UPDATE module_items SET file_config = ${JSON.stringify(fileConf)} WHERE id = ${itemId}`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[items PUT]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { itemId } = await params;
    await sql`DELETE FROM module_items WHERE id = ${itemId}`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[items DELETE]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
