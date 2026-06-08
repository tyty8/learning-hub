import { NextRequest, NextResponse } from 'next/server';
import { fetchState, ensureSchemaOnce } from '@/lib/data';
import { requireAuth } from '@/lib/session';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  try {
    await ensureSchemaOnce();
    const state = await fetchState();
    return NextResponse.json(state);
  } catch (e) {
    console.error('[state GET]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
