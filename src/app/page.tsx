import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import App from '@/components/app';
import { decodeSession, SESSION_COOKIE } from '@/lib/session';
import { fetchState, ensureSchemaOnce } from '@/lib/data';
import type { AppState } from '@/types';

// Session cookies + live data: this page is always rendered per-request.
export const dynamic = 'force-dynamic';

export default async function Page() {
  // Verify the session signature server-side before fetching any data.
  // (Middleware only checks cookie presence; this is the real gate.)
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = token ? decodeSession(token) : null;
  if (!session) redirect('/login');

  // Fetch the initial state on the server so the first paint already has data.
  // If the database is unreachable, fall back to client-side loading.
  let initialState: AppState | null = null;
  try {
    await ensureSchemaOnce();
    initialState = await fetchState();
  } catch (e) {
    console.error('[page SSR] falling back to client fetch:', e);
  }

  return <App initialState={initialState} />;
}
