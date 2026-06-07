import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { uid } from '@/lib/data';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, email, title } = body;
  if (!name?.trim()) return NextResponse.json({ error: 'name required' }, { status: 400 });
  const palette = ['#1f6feb', '#0e7490', '#9333ea', '#c2410c', '#15803d', '#be123c', '#7c3aed', '#0891b2'];
  const [{ count }] = await sql`SELECT COUNT(*)::int AS count FROM users WHERE role = 'learner'`;
  const color = palette[count % palette.length];
  const id = uid('u');
  const finalEmail = email || name.toLowerCase().replace(/\s+/g, '.') + '@northwind.com';
  await sql`INSERT INTO users (id, name, email, title, role, color) VALUES (${id}, ${name.trim()}, ${finalEmail}, ${title || ''}, 'learner', ${color})`;
  return NextResponse.json({ id });
}
