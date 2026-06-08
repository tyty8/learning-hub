import { NextRequest, NextResponse } from 'next/server';
import { seedDatabase } from '@/lib/data';
import { requireAdmin } from '@/lib/session';

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    await seedDatabase();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[seed POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    await seedDatabase();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[seed DELETE]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
