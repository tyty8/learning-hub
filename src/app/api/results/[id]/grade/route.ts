import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

// [id] here is `${userId}::${itemId}`
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [userId, itemId] = id.split('::');
  const { grade, feedback } = await req.json();
  await sql`UPDATE test_results SET grade = ${grade}, feedback = ${feedback || ''}, graded_at = NOW()
    WHERE user_id = ${userId} AND item_id = ${itemId}`;
  return NextResponse.json({ ok: true });
}
