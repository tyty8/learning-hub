import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const patch = await req.json();
  await sql`UPDATE modules SET landing = landing || ${JSON.stringify(patch)}::jsonb WHERE id = ${id}`;
  return NextResponse.json({ ok: true });
}
