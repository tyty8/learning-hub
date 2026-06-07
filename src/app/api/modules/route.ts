import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { uid } from '@/lib/data';

export async function POST() {
  const id = uid('mod');
  await sql`INSERT INTO modules (id, title, emoji, color, published, landing)
    VALUES (${id}, 'Módulo sin título', '📘', '#1f6feb', false, '{}')`;
  return NextResponse.json({ id });
}
