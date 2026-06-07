import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [userId, itemId] = id.split('::');
  const { archived } = await req.json();
  if (archived) {
    await sql`UPDATE test_results SET archived = true, archived_at = NOW() WHERE user_id = ${userId} AND item_id = ${itemId}`;
  } else {
    await sql`UPDATE test_results SET archived = false, archived_at = NULL WHERE user_id = ${userId} AND item_id = ${itemId}`;
  }
  return NextResponse.json({ ok: true });
}
