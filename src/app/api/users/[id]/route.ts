import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { readJson, schemas } from '@/lib/validate';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const { data, error } = await readJson(req, schemas.userUpdate);
    if (error) return error;
    const { name, email, title, color } = data;
    await sql`UPDATE users SET
      name  = COALESCE(${name  ?? null}, name),
      email = COALESCE(${email ?? null}, email),
      title = COALESCE(${title ?? null}, title),
      color = COALESCE(${color ?? null}, color)
      WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[users PUT]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    // Prevent deleting the only admin
    const [me] = await sql`SELECT role FROM users WHERE id = ${id}`;
    if (me?.role === 'admin') {
      const [{ count }] = await sql`SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin'`;
      if ((count as number) <= 1) {
        return NextResponse.json({ error: 'Cannot delete the only admin user' }, { status: 400 });
      }
    }
    await sql`DELETE FROM users WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[users DELETE]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
