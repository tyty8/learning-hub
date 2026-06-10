'use client';

/**
 * Per-browser preferences and ephemeral UX state (drafts, tour progress,
 * last-opened item, last-seen notifications). All values are demo-local —
 * losing them costs nothing, so localStorage is the right home.
 */

function get(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try { return window.localStorage.getItem(key); } catch { return null; }
}

function set(key: string, value: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch { /* storage may be unavailable; all features degrade gracefully */ }
}

/* ---------- open-answer drafts ---------- */
export function getDraft(learnerId: string, itemId: string): string {
  return get(`lc_draft_${learnerId}_${itemId}`) || '';
}
export function setDraft(learnerId: string, itemId: string, text: string): void {
  set(`lc_draft_${learnerId}_${itemId}`, text || null);
}
export function clearDraft(learnerId: string, itemId: string): void {
  set(`lc_draft_${learnerId}_${itemId}`, null);
}

/* ---------- continue where you left off ---------- */
export interface LastActivity { moduleId: string; itemId: string; ts: number; }
export function getLastActivity(learnerId: string): LastActivity | null {
  const raw = get(`lc_last_${learnerId}`);
  if (!raw) return null;
  try { return JSON.parse(raw) as LastActivity; } catch { return null; }
}
export function setLastActivity(learnerId: string, moduleId: string, itemId: string): void {
  set(`lc_last_${learnerId}`, JSON.stringify({ moduleId, itemId, ts: Date.now() }));
}

/* ---------- notifications: last time the learner opened the bell ---------- */
export function getSeenTs(learnerId: string): number {
  const raw = get(`lc_seen_${learnerId}`);
  return raw ? Number(raw) || 0 : 0;
}
export function setSeenTs(learnerId: string, ts: number): void {
  set(`lc_seen_${learnerId}`, String(ts));
}

/* ---------- guided tour ---------- */
export function isTourDone(role: string): boolean {
  return get(`lc_tour_${role}`) === '1';
}
export function setTourDone(role: string, done: boolean): void {
  set(`lc_tour_${role}`, done ? '1' : null);
}
