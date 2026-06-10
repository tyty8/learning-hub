import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { uid } from '@/lib/data';
import { requireAdmin } from '@/lib/session';
import { readJson, schemas } from '@/lib/validate';

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { data, error } = await readJson(req, schemas.userCreate);
    if (error) return error;
    const { name, email, title } = data;
    const palette = ['#1f6feb', '#0e7490', '#9333ea', '#c2410c', '#15803d', '#be123c', '#7c3aed', '#0891b2'];
    const [{ count }] = await sql`SELECT COUNT(*)::int AS count FROM users WHERE role = 'learner'`;
    const color = palette[(count as number) % palette.length];
    const id = uid('u');
    const finalEmail = email || name.toLowerCase().replace(/\s+/g, '.') + '@northwind.com';
    await sql`INSERT INTO users (id, name, email, title, role, color)
      VALUES (${id}, ${name}, ${finalEmail}, ${title || ''}, 'learner', ${color})`;
    return NextResponse.json({ id });
  } catch (e) {
    console.error('[users POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
