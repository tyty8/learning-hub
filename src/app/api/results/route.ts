import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { uid } from '@/lib/data';
import { requireAuth } from '@/lib/session';
import { readJson, schemas } from '@/lib/validate';
import { scoreMC } from '@/lib/grading';

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { data, error } = await readJson(req, schemas.resultCreate);
    if (error) return error;
    const { userId, moduleId, itemId, kind } = data;

    // Validate the target user exists
    const [user] = await sql`SELECT id FROM users WHERE id = ${userId}`;
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const id = uid('r');

    if (kind === 'mc') {
      // Fetch the item's mc_config from the database — never trust the client's score
      const [itemRow] = await sql`SELECT mc_config FROM module_items WHERE id = ${itemId}`;
      if (!itemRow?.mc_config) {
        return NextResponse.json({ error: 'Item not found' }, { status: 404 });
      }
      const mcConfig = itemRow.mc_config as { passPct: number; questions: Array<{ correct: number }> };
      const questions = mcConfig.questions;
      if (!Array.isArray(questions) || data.answers.length !== questions.length) {
        return NextResponse.json({ error: 'Answer count does not match question count' }, { status: 400 });
      }

      const score = scoreMC(questions, data.answers, mcConfig.passPct);

      await sql.transaction([
        sql`DELETE FROM test_results WHERE user_id = ${userId} AND item_id = ${itemId}`,
        sql`INSERT INTO test_results (id, user_id, item_id, kind, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total)
            VALUES (${id}, ${userId}, ${itemId}, 'mc', ${JSON.stringify(data.answers)}, ${score.scorePct}, ${score.passed}, ${score.correctCount}, ${score.total})`,
        sql`INSERT INTO learner_progress (user_id, module_id, item_id)
            VALUES (${userId}, ${moduleId}, ${itemId}) ON CONFLICT DO NOTHING`,
      ]);
      return NextResponse.json({ id, ...score });
    }

    if (kind === 'open') {
      await sql.transaction([
        sql`DELETE FROM test_results WHERE user_id = ${userId} AND item_id = ${itemId}`,
        sql`INSERT INTO test_results (id, user_id, item_id, kind, answer_text)
            VALUES (${id}, ${userId}, ${itemId}, 'open', ${data.answerText})`,
        sql`INSERT INTO learner_progress (user_id, module_id, item_id)
            VALUES (${userId}, ${moduleId}, ${itemId}) ON CONFLICT DO NOTHING`,
      ]);
      return NextResponse.json({ id });
    }

    // kind === 'file'
    await sql.transaction([
      sql`DELETE FROM test_results WHERE user_id = ${userId} AND item_id = ${itemId}`,
      sql`INSERT INTO test_results (id, user_id, item_id, kind, file_name, file_size, file_type, file_url)
          VALUES (${id}, ${userId}, ${itemId}, 'file', ${data.fileName}, ${data.fileSize ?? null}, ${data.fileType ?? null}, ${data.fileUrl ?? null})`,
      sql`INSERT INTO learner_progress (user_id, module_id, item_id)
          VALUES (${userId}, ${moduleId}, ${itemId}) ON CONFLICT DO NOTHING`,
    ]);
    return NextResponse.json({ id });
  } catch (e) {
    console.error('[results POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
