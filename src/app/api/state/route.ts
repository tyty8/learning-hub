import { NextResponse } from 'next/server';
import { fetchState, ensureSchema } from '@/lib/data';

export async function GET() {
  try {
    await ensureSchema();
    const state = await fetchState();
    return NextResponse.json(state);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
