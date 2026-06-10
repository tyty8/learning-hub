import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { uid } from '@/lib/data';
import { requireAdmin } from '@/lib/session';

/** Duplicates one item, inserting the copy right after the original. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id: moduleId, itemId } = await params;
    const [src] = await sql`SELECT position, type, title, lesson, mc_config, open_config, file_config
      FROM module_items WHERE id = ${itemId} AND module_id = ${moduleId}`;
    if (!src) return NextResponse.json({ error: 'Item not found' }, { status: 404 });

    const newId = uid(src.type === 'lesson' ? 'les' : 'tst');
    const newTitle = `${src.title || 'Sin título'} (copia)`;
    await sql.transaction([
      sql`UPDATE module_items SET position = position + 1 WHERE module_id = ${moduleId} AND position > ${src.position}`,
      sql`INSERT INTO module_items (id, module_id, position, type, title, lesson, mc_config, open_config, file_config)
          VALUES (${newId}, ${moduleId}, ${Number(src.position) + 1}, ${src.type}, ${newTitle},
                  ${src.lesson ? JSON.stringify(src.lesson) : null},
                  ${src.mc_config ? JSON.stringify(src.mc_config) : null},
                  ${src.open_config ? JSON.stringify(src.open_config) : null},
                  ${src.file_config ? JSON.stringify(src.file_config) : null})`,
    ]);
    return NextResponse.json({ id: newId });
  } catch (e) {
    console.error('[item duplicate POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
