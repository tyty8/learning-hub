import { NextResponse } from 'next/server';
import { seedDatabase } from '@/lib/data';

export async function POST() {
  try {
    await seedDatabase();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function DELETE() {
  // Factory reset — re-seed
  try {
    await seedDatabase();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
