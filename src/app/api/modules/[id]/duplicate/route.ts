import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { uid } from '@/lib/data';
import { requireAdmin } from '@/lib/session';

/** Duplicates a module with all its items. The copy starts as an unpublished draft with no enrollments. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id: moduleId } = await params;
    const [src] = await sql`SELECT title, emoji, color, landing FROM modules WHERE id = ${moduleId}`;
    if (!src) return NextResponse.json({ error: 'Module not found' }, { status: 404 });

    const newId = uid('mod');
    await sql`INSERT INTO modules (id, title, emoji, color, published, landing)
      VALUES (${newId}, ${`${src.title} (copia)`}, ${src.emoji}, ${src.color}, false, ${JSON.stringify(src.landing || {})})`;

    const items = await sql`SELECT position, type, title, lesson, mc_config, open_config, file_config
      FROM module_items WHERE module_id = ${moduleId} ORDER BY position ASC`;
    for (const it of items) {
      await sql`INSERT INTO module_items (id, module_id, position, type, title, lesson, mc_config, open_config, file_config)
        VALUES (${uid(it.type === 'lesson' ? 'les' : 'tst')}, ${newId}, ${it.position}, ${it.type}, ${it.title},
                ${it.lesson ? JSON.stringify(it.lesson) : null},
                ${it.mc_config ? JSON.stringify(it.mc_config) : null},
                ${it.open_config ? JSON.stringify(it.open_config) : null},
                ${it.file_config ? JSON.stringify(it.file_config) : null})`;
    }
    return NextResponse.json({ id: newId });
  } catch (e) {
    console.error('[module duplicate POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
