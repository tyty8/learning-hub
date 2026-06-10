import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { readJson, schemas } from '@/lib/validate';

// URL param `id` is `${userId}::${itemId}` — both parts are validated below.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const parts = id.split('::');
    if (parts.length !== 2) {
      return NextResponse.json({ error: 'Invalid id format' }, { status: 400 });
    }
    const [userId, itemId] = parts;

    const { data, error } = await readJson(req, schemas.grade);
    if (error) return error;

    if (data.returned) {
      // Send back for revision: no grade, but keep the feedback for the learner
      await sql`UPDATE test_results
        SET grade = NULL, feedback = ${data.feedback}, graded_at = NULL, returned = TRUE, returned_at = NOW()
        WHERE user_id = ${userId} AND item_id = ${itemId}`;
    } else if (data.grade === null) {
      // Undo: clear the grade so the submission is pending again
      await sql`UPDATE test_results
        SET grade = NULL, feedback = ${data.feedback}, graded_at = NULL, returned = FALSE, returned_at = NULL
        WHERE user_id = ${userId} AND item_id = ${itemId}`;
    } else {
      await sql`UPDATE test_results
        SET grade = ${data.grade}, feedback = ${data.feedback}, graded_at = NOW(), returned = FALSE, returned_at = NULL
        WHERE user_id = ${userId} AND item_id = ${itemId}`;
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[grade PUT]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
