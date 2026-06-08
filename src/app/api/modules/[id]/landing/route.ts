import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const patch = await req.json();
    // Only allow known landing keys to prevent arbitrary JSONB injection
    const allowed = ['title', 'tagline', 'heroSrc', 'intro'];
    const safe: Record<string, unknown> = {};
    for (const key of allowed) {
      if (key in patch) safe[key] = patch[key];
    }
    await sql`UPDATE modules SET landing = landing || ${JSON.stringify(safe)}::jsonb WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[landing PUT]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
