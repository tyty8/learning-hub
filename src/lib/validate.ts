import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';

/**
 * Parses and validates a JSON request body against a Zod schema.
 * Returns the typed data, or a ready-to-return 400 response.
 */
export async function readJson<S extends z.ZodTypeAny>(
  req: NextRequest,
  schema: S
): Promise<{ data: z.infer<S>; error: null } | { data: null; error: NextResponse }> {
  const raw = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message))
      .join('; ');
    return { data: null, error: NextResponse.json({ error: `Invalid request: ${detail}` }, { status: 400 }) };
  }
  return { data: parsed.data, error: null };
}

/* ---------- shared schemas ---------- */

const mcQuestion = z.object({
  text: z.string(),
  options: z.array(z.string()).min(2).max(6),
  correct: z.number().int().min(0),
  explanation: z.string().optional(),
});

export const schemas = {
  login: z.object({ password: z.string().min(1) }),

  userCreate: z.object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().max(200).optional(),
    title: z.string().trim().max(120).optional(),
  }),
  userUpdate: z.object({
    name: z.string().trim().min(1).max(120).optional(),
    email: z.string().trim().max(200).optional(),
    title: z.string().trim().max(120).optional(),
    color: z.string().max(30).optional(),
  }),

  assignToggle: z.object({ moduleId: z.string().min(1) }),
  assignDue: z.object({
    moduleId: z.string().min(1),
    // epoch ms, or null to clear the due date
    dueAt: z.number().int().positive().nullable(),
  }),
  bulkEnroll: z.object({
    userIds: z.array(z.string().min(1)).min(1).max(500),
    action: z.enum(['add', 'remove']),
  }),

  moduleUpdate: z.object({
    title: z.string().min(1).max(200).optional(),
    emoji: z.string().max(8).optional(),
    color: z.string().max(30).optional(),
    archived: z.boolean().optional(),
    published: z.boolean().optional(),
  }),
  landingUpdate: z.object({
    title: z.string().max(200).optional(),
    tagline: z.string().max(300).optional(),
    heroSrc: z.string().max(1000).optional(),
    intro: z.string().max(20000).optional(),
  }),

  itemCreate: z.object({ type: z.enum(['lesson', 'mc', 'open', 'file']) }),
  itemUpdate: z.object({
    title: z.string().max(200).optional(),
    lesson: z.object({ body: z.string().max(50000).optional(), videoUrl: z.string().max(1000).optional() }).optional(),
    mc: z.object({ passPct: z.number().int().min(0).max(100), questions: z.array(mcQuestion).min(1) }).optional(),
    open: z.object({ prompt: z.string().max(5000).optional(), maxScore: z.number().int().min(1).max(10000).optional() }).optional(),
    file: z.object({ instructions: z.string().max(5000).optional(), maxScore: z.number().int().min(1).max(10000).optional(), accept: z.string().max(300).optional() }).optional(),
  }),
  itemMove: z.object({ dir: z.union([z.literal(-1), z.literal(1)]) }),
  itemsReorder: z.object({ order: z.array(z.string().min(1)).min(1).max(500) }),

  progressCreate: z.object({
    userId: z.string().min(1),
    moduleId: z.string().min(1),
    itemId: z.string().min(1),
  }),
  progressDelete: z.object({
    userId: z.string().min(1),
    moduleId: z.string().min(1),
  }),

  resultCreate: z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('mc'),
      userId: z.string().min(1),
      moduleId: z.string().min(1),
      itemId: z.string().min(1),
      answers: z.array(z.number().int().min(0)),
    }),
    z.object({
      kind: z.literal('open'),
      userId: z.string().min(1),
      moduleId: z.string().min(1),
      itemId: z.string().min(1),
      answerText: z.string().trim().min(1).max(50000),
      maxScore: z.number().optional(),
    }),
    z.object({
      kind: z.literal('file'),
      userId: z.string().min(1),
      moduleId: z.string().min(1),
      itemId: z.string().min(1),
      fileName: z.string().min(1).max(300),
      fileSize: z.number().int().min(0).optional(),
      fileType: z.string().max(200).optional(),
      fileUrl: z.string().max(1000).optional(),
      maxScore: z.number().optional(),
    }),
  ]),

  grade: z.object({
    // null clears the grade (undo) — the submission goes back to pending
    grade: z.number().int().min(0).max(10000).nullable(),
    feedback: z.string().max(5000).optional().default(''),
    // true sends the submission back to the learner for revision
    returned: z.boolean().optional().default(false),
  }),
  archive: z.object({ archived: z.boolean() }),
};
