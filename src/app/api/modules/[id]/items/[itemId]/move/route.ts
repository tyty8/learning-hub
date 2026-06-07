import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  const { id: moduleId, itemId } = await params;
  const { dir } = await req.json(); // -1 or +1

  const items = await sql`SELECT id, position FROM module_items WHERE module_id = ${moduleId} ORDER BY position ASC`;
  const idx = items.findIndex((r) => r.id === itemId);
  const j = idx + dir;
  if (idx < 0 || j < 0 || j >= items.length) return NextResponse.json({ ok: true });

  // Swap positions
  const aPos = items[idx].position;
  const bPos = items[j].position;
  await sql`UPDATE module_items SET position = ${bPos} WHERE id = ${items[idx].id}`;
  await sql`UPDATE module_items SET position = ${aPos} WHERE id = ${items[j].id}`;
  return NextResponse.json({ ok: true });
}
