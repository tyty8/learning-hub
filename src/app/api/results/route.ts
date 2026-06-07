import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { uid } from '@/lib/data';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { userId, moduleId, itemId, kind } = body;
  const id = uid('r');

  await sql`DELETE FROM test_results WHERE user_id = ${userId} AND item_id = ${itemId}`;

  if (kind === 'mc') {
    const { answers, scorePct, passed, correctCount, total } = body;
    await sql`INSERT INTO test_results (id, user_id, item_id, kind, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total)
      VALUES (${id}, ${userId}, ${itemId}, 'mc', ${JSON.stringify(answers)}, ${scorePct}, ${passed}, ${correctCount}, ${total})`;
    await sql`INSERT INTO learner_progress (user_id, module_id, item_id) VALUES (${userId}, ${moduleId}, ${itemId}) ON CONFLICT DO NOTHING`;
  } else if (kind === 'open') {
    const { answerText } = body;
    await sql`INSERT INTO test_results (id, user_id, item_id, kind, answer_text)
      VALUES (${id}, ${userId}, ${itemId}, 'open', ${answerText})`;
    await sql`INSERT INTO learner_progress (user_id, module_id, item_id) VALUES (${userId}, ${moduleId}, ${itemId}) ON CONFLICT DO NOTHING`;
  } else if (kind === 'file') {
    const { fileName, fileSize, fileType, fileUrl } = body;
    await sql`INSERT INTO test_results (id, user_id, item_id, kind, file_name, file_size, file_type, file_url)
      VALUES (${id}, ${userId}, ${itemId}, 'file', ${fileName}, ${fileSize}, ${fileType}, ${fileUrl || null})`;
    await sql`INSERT INTO learner_progress (user_id, module_id, item_id) VALUES (${userId}, ${moduleId}, ${itemId}) ON CONFLICT DO NOTHING`;
  }

  return NextResponse.json({ id });
}
