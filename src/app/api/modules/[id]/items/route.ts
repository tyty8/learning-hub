import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { uid } from '@/lib/data';
import { requireAdmin } from '@/lib/session';

const VALID_TYPES = new Set(['lesson', 'mc', 'open', 'file']);

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id: moduleId } = await params;
    const body = await req.json() as { type?: string };
    const itemType = body.type;
    if (!itemType || !VALID_TYPES.has(itemType)) {
      return NextResponse.json({ error: 'Invalid item type' }, { status: 400 });
    }

    const [{ max_pos }] = await sql`SELECT COALESCE(MAX(position), -1) AS max_pos FROM module_items WHERE module_id = ${moduleId}`;
    const pos = Number(max_pos) + 1;
    const itemId = uid(itemType === 'lesson' ? 'les' : 'tst');

    if (itemType === 'lesson') {
      const lesson = JSON.stringify({ videoUrl: '', body: '# Nueva lección\n\nEscribe tu contenido aquí.' });
      await sql`INSERT INTO module_items (id, module_id, position, type, title, lesson)
        VALUES (${itemId}, ${moduleId}, ${pos}, 'lesson', 'Nueva lección', ${lesson})`;
    } else {
      const mc   = itemType === 'mc'   ? JSON.stringify({ passPct: 70, questions: [{ text: '¿Nueva pregunta?', options: ['Opción A', 'Opción B'], correct: 0 }] }) : null;
      const open = itemType === 'open' ? JSON.stringify({ prompt: 'Escribe aquí tu enunciado.', maxScore: 10 }) : null;
      const file = itemType === 'file' ? JSON.stringify({ instructions: 'Describe qué hay que subir.', maxScore: 5, accept: '.pdf,.png,.jpg' }) : null;
      await sql`INSERT INTO module_items (id, module_id, position, type, title, mc_config, open_config, file_config)
        VALUES (${itemId}, ${moduleId}, ${pos}, ${itemType}, 'Nueva prueba', ${mc}, ${open}, ${file})`;
    }
    return NextResponse.json({ id: itemId });
  } catch (e) {
    console.error('[items POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
