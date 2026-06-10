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

/* ---------- theme (light / dark / system) ---------- */
export type ThemePref = 'light' | 'dark' | 'system';
export function getTheme(): ThemePref {
  const v = get('lc_theme');
  return v === 'dark' || v === 'light' ? v : 'system';
}
export function setTheme(t: ThemePref): void {
  set('lc_theme', t === 'system' ? null : t);
  applyTheme(t);
}
/** Resolves the preference and stamps it on <html data-theme="…">. */
export function applyTheme(t?: ThemePref): void {
  if (typeof document === 'undefined') return;
  const pref = t ?? getTheme();
  const resolved = pref === 'system'
    ? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : pref;
  document.documentElement.dataset.theme = resolved;
  window.dispatchEvent(new CustomEvent('lc-theme'));
}
export function resolvedTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/* ---------- learner activity streak (consecutive days with activity) ---------- */
function dayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}
export function recordActivityDay(learnerId: string): void {
  const key = `lc_days_${learnerId}`;
  let days: string[] = [];
  try { days = JSON.parse(get(key) || '[]'); } catch { /* reset below */ }
  const today = dayKey(Date.now());
  if (!days.includes(today)) {
    days.push(today);
    set(key, JSON.stringify(days.slice(-60)));
  }
}
export function getStreak(learnerId: string): number {
  let days: string[] = [];
  try { days = JSON.parse(get(`lc_days_${learnerId}`) || '[]'); } catch { return 0; }
  const have = new Set(days);
  let streak = 0;
  // A streak survives if today OR yesterday has activity, then counts backwards
  let cursor = Date.now();
  if (!have.has(dayKey(cursor))) cursor -= 86400000;
  while (have.has(dayKey(cursor))) { streak++; cursor -= 86400000; }
  return streak;
}

/* ---------- report snapshots (one per day, for trend lines) ---------- */
export interface ReportSnapshot { d: string; pct: number; }
export function recordReportSnapshot(pct: number): void {
  let snaps: ReportSnapshot[] = [];
  try { snaps = JSON.parse(get('lc_snapshots') || '[]'); } catch { /* reset */ }
  const today = dayKey(Date.now());
  const existing = snaps.find((s) => s.d === today);
  if (existing) existing.pct = pct;
  else snaps.push({ d: today, pct });
  set('lc_snapshots', JSON.stringify(snaps.slice(-60)));
}
export function getReportSnapshots(): ReportSnapshot[] {
  try { return JSON.parse(get('lc_snapshots') || '[]'); } catch { return []; }
}
