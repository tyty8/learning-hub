import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { uid } from '@/lib/data';
import { requireAuth } from '@/lib/session';

const VALID_KINDS = new Set(['mc', 'open', 'file']);

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await req.json() as Record<string, unknown>;
    const { userId, moduleId, itemId, kind } = body as {
      userId?: string; moduleId?: string; itemId?: string; kind?: string;
    };

    if (!userId || !moduleId || !itemId || !kind) {
      return NextResponse.json({ error: 'userId, moduleId, itemId and kind are required' }, { status: 400 });
    }
    if (!VALID_KINDS.has(kind)) {
      return NextResponse.json({ error: 'kind must be mc, open, or file' }, { status: 400 });
    }

    // Validate the target user exists
    const [user] = await sql`SELECT id FROM users WHERE id = ${userId}`;
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const id = uid('r');

    if (kind === 'mc') {
      const { answers } = body as { answers?: unknown[] };
      if (!Array.isArray(answers)) {
        return NextResponse.json({ error: 'answers must be an array' }, { status: 400 });
      }

      // Fetch the item's mc_config from the database — never trust the client's score
      const [itemRow] = await sql`SELECT mc_config FROM module_items WHERE id = ${itemId}`;
      if (!itemRow?.mc_config) {
        return NextResponse.json({ error: 'Item not found' }, { status: 404 });
      }
      const mcConfig = itemRow.mc_config as { passPct: number; questions: Array<{ correct: number }> };
      const questions = mcConfig.questions;
      if (!Array.isArray(questions) || answers.length !== questions.length) {
        return NextResponse.json({ error: 'Answer count does not match question count' }, { status: 400 });
      }

      let correct = 0;
      questions.forEach((q, i) => { if (answers[i] === q.correct) correct++; });
      const scorePct = Math.round((correct / questions.length) * 100);
      const passed = scorePct >= mcConfig.passPct;

      await sql.transaction([
        sql`DELETE FROM test_results WHERE user_id = ${userId} AND item_id = ${itemId}`,
        sql`INSERT INTO test_results (id, user_id, item_id, kind, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total)
            VALUES (${id}, ${userId}, ${itemId}, 'mc', ${JSON.stringify(answers)}, ${scorePct}, ${passed}, ${correct}, ${questions.length})`,
        sql`INSERT INTO learner_progress (user_id, module_id, item_id)
            VALUES (${userId}, ${moduleId}, ${itemId}) ON CONFLICT DO NOTHING`,
      ]);
      return NextResponse.json({ id, scorePct, passed, correctCount: correct, total: questions.length });
    }

    if (kind === 'open') {
      const { answerText } = body as { answerText?: string };
      if (typeof answerText !== 'string' || !answerText.trim()) {
        return NextResponse.json({ error: 'answerText is required' }, { status: 400 });
      }
      await sql.transaction([
        sql`DELETE FROM test_results WHERE user_id = ${userId} AND item_id = ${itemId}`,
        sql`INSERT INTO test_results (id, user_id, item_id, kind, answer_text)
            VALUES (${id}, ${userId}, ${itemId}, 'open', ${answerText})`,
        sql`INSERT INTO learner_progress (user_id, module_id, item_id)
            VALUES (${userId}, ${moduleId}, ${itemId}) ON CONFLICT DO NOTHING`,
      ]);
      return NextResponse.json({ id });
    }

    if (kind === 'file') {
      const { fileName, fileSize, fileType, fileUrl } = body as {
        fileName?: string; fileSize?: number; fileType?: string; fileUrl?: string;
      };
      if (!fileName) return NextResponse.json({ error: 'fileName is required' }, { status: 400 });
      await sql.transaction([
        sql`DELETE FROM test_results WHERE user_id = ${userId} AND item_id = ${itemId}`,
        sql`INSERT INTO test_results (id, user_id, item_id, kind, file_name, file_size, file_type, file_url)
            VALUES (${id}, ${userId}, ${itemId}, 'file', ${fileName}, ${fileSize ?? null}, ${fileType ?? null}, ${fileUrl ?? null})`,
        sql`INSERT INTO learner_progress (user_id, module_id, item_id)
            VALUES (${userId}, ${moduleId}, ${itemId}) ON CONFLICT DO NOTHING`,
      ]);
      return NextResponse.json({ id });
    }

    return NextResponse.json({ error: 'Unhandled kind' }, { status: 400 });
  } catch (e) {
    console.error('[results POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
