import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function POST(req: NextRequest) {
  const { userId, moduleId, itemId } = await req.json();
  await sql`INSERT INTO learner_progress (user_id, module_id, item_id) VALUES (${userId}, ${moduleId}, ${itemId}) ON CONFLICT (user_id, item_id) DO NOTHING`;
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const { userId, moduleId } = await req.json();
  await sql`DELETE FROM learner_progress WHERE user_id = ${userId} AND module_id = ${moduleId}`;
  // Also delete results for this module's items
  await sql`DELETE FROM test_results WHERE user_id = ${userId} AND item_id IN (SELECT id FROM module_items WHERE module_id = ${moduleId})`;
  return NextResponse.json({ ok: true });
}
