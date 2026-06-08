import { NextRequest, NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import crypto from 'crypto';
import { requireAuth } from '@/lib/session';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_PREFIXES = [
  'image/',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument',
  'text/plain',
];

function isMimeAllowed(mime: string): boolean {
  return ALLOWED_MIME_PREFIXES.some((p) => mime.startsWith(p));
}

function sanitizeFilename(name: string): string {
  // Strip directory traversal, keep only basename, replace unsafe chars
  const base = name.replace(/\\/g, '/').split('/').pop() ?? 'upload';
  return base.replace(/[^a-zA-Z0-9._\-]/g, '_').slice(0, 120);
}

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 });

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: `File exceeds ${MAX_BYTES / 1024 / 1024} MB limit` }, { status: 413 });
    }

    const mime = file.type || 'application/octet-stream';
    if (!isMimeAllowed(mime)) {
      return NextResponse.json({ error: 'File type not allowed' }, { status: 415 });
    }

    // Use a randomized server-generated name to prevent path confusion
    const ext = sanitizeFilename(file.name).split('.').pop() ?? '';
    const safeName = `${crypto.randomUUID()}${ext ? '.' + ext : ''}`;

    const blob = await put(safeName, file, { access: 'public' });
    return NextResponse.json({ url: blob.url, originalName: sanitizeFilename(file.name) });
  } catch (e) {
    console.error('[upload POST]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
