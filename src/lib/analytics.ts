import type { AppState, User, Module, ModuleItem, TestResult } from '@/types';
import { moduleProgress } from './store';

/* ---------- time estimates ---------- */
const WORDS_PER_MIN = 180;

/** Rough minutes to complete one item, derived from its content. */
export function estimateItemMinutes(item: ModuleItem): number {
  if (item.type === 'lesson') {
    const words = (item.lesson?.body || '').split(/\s+/).filter(Boolean).length;
    const video = item.lesson?.videoUrl ? 5 : 0;
    return Math.max(1, Math.ceil(words / WORDS_PER_MIN) + video);
  }
  if (item.type === 'mc') return Math.max(1, Math.ceil((item.mc?.questions.length || 1) * 0.75));
  if (item.type === 'open') return 8;
  return 5; // file submission
}

export function estimateModuleMinutes(mod: Module): number {
  return mod.items.reduce((acc, it) => acc + estimateItemMinutes(it), 0);
}

/** Minutes the learner has left in a module (incomplete items only). */
export function remainingMinutes(state: AppState, userId: string, mod: Module): number {
  const completed = state.progress[userId]?.[mod.id]?.completed || [];
  return mod.items.filter((it) => !completed.includes(it.id)).reduce((acc, it) => acc + estimateItemMinutes(it), 0);
}

export function fmtMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Aggregate stats for one learner across their assigned modules. */
export function learnerStats(state: AppState, userId: string) {
  const user = state.users.find((u) => u.id === userId);
  const assigned = state.modules.filter((m) => user?.assignedModules?.includes(m.id));
  let totalItems = 0, doneItems = 0, score = 0, graded = 0;
  assigned.forEach((m) => {
    const mp = moduleProgress(state, userId, m.id);
    totalItems += mp.total; doneItems += mp.done;
  });
  const results = Object.values(state.results?.[userId] || {});
  results.forEach((r) => {
    if (r.grade != null) { score += r.grade; graded++; }
  });
  const avgScore = graded ? Math.round(score / graded) : null;
  const pct = totalItems ? Math.round((doneItems / totalItems) * 100) : 0;
  return { assigned, pct, doneItems, totalItems, avgScore, results };
}

export interface Submission {
  result: TestResult;
  user: User;
  item: ModuleItem;
  module: Module;
}

/** All ungraded, unarchived open/file submissions, newest first. Returned-for-revision items are with the learner, not in the queue. */
export function pendingSubmissions(state: AppState): Submission[] {
  const subs: Submission[] = [];
  Object.entries(state.results || {}).forEach(([userId, items]) => {
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    Object.values(items).forEach((r) => {
      if (r.archived || r.grade != null || r.returned) return;
      const mod = state.modules.find((m) => m.items.some((it) => it.id === r.itemId));
      const item = mod?.items.find((it) => it.id === r.itemId);
      if (mod && item) subs.push({ result: r, user, item, module: mod });
    });
  });
  return subs.sort((a, b) => (b.result.submittedAt || 0) - (a.result.submittedAt || 0));
}

/** Submissions sent back to learners for revision, newest first. */
export function returnedSubmissions(state: AppState): Submission[] {
  const subs: Submission[] = [];
  Object.entries(state.results || {}).forEach(([userId, items]) => {
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    Object.values(items).forEach((r) => {
      if (!r.returned || r.archived) return;
      const mod = state.modules.find((m) => m.items.some((it) => it.id === r.itemId));
      const item = mod?.items.find((it) => it.id === r.itemId);
      if (mod && item) subs.push({ result: r, user, item, module: mod });
    });
  });
  return subs.sort((a, b) => (b.result.returnedAt || 0) - (a.result.returnedAt || 0));
}

/** All graded, unarchived submissions. */
export function gradedSubmissions(state: AppState): Submission[] {
  const subs: Submission[] = [];
  Object.entries(state.results || {}).forEach(([userId, items]) => {
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    Object.values(items).forEach((r) => {
      if (r.grade == null || r.archived) return;
      const mod = state.modules.find((m) => m.items.some((it) => it.id === r.itemId));
      const item = mod?.items.find((it) => it.id === r.itemId);
      if (mod && item) subs.push({ result: r, user, item, module: mod });
    });
  });
  return subs.sort((a, b) => (b.result.gradedAt || 0) - (a.result.gradedAt || 0));
}

/** Due-date helpers (dueAt is epoch ms). */
export function dueInfo(dueAt?: number): { label: string; tone: 'good' | 'warn' | 'bad' } | null {
  if (!dueAt) return null;
  const days = Math.ceil((dueAt - Date.now()) / 86400000);
  if (days < 0) return { label: `Vencido hace ${Math.abs(days)} d`, tone: 'bad' };
  if (days === 0) return { label: 'Vence hoy', tone: 'bad' };
  if (days <= 3) return { label: `Vence en ${days} d`, tone: 'warn' };
  return { label: `Vence en ${days} d`, tone: 'good' };
}

/** Last server-visible activity of a user (latest submission or grade received). Null if none. */
export function lastActivityTs(state: AppState, userId: string): number | null {
  let max = 0;
  Object.values(state.results?.[userId] || {}).forEach((r) => {
    max = Math.max(max, r.submittedAt || 0, r.gradedAt || 0);
  });
  return max || null;
}

export interface ActivityEvent {
  id: string;
  type: 'submit' | 'grade' | 'return';
  ts: number;
  user: User;
  item: ModuleItem;
  module: Module;
  result: TestResult;
}

/** Recent events across all learners (submissions, grades, returns), newest first. */
export function activityFeed(state: AppState, limit = 12): ActivityEvent[] {
  const events: ActivityEvent[] = [];
  Object.entries(state.results || {}).forEach(([userId, items]) => {
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    Object.values(items).forEach((r) => {
      const mod = state.modules.find((m) => m.items.some((it) => it.id === r.itemId));
      const item = mod?.items.find((it) => it.id === r.itemId);
      if (!mod || !item) return;
      if (r.submittedAt) events.push({ id: r.id + ':s', type: 'submit', ts: r.submittedAt, user, item, module: mod, result: r });
      if (r.gradedAt) events.push({ id: r.id + ':g', type: 'grade', ts: r.gradedAt, user, item, module: mod, result: r });
      if (r.returnedAt && r.returned) events.push({ id: r.id + ':r', type: 'return', ts: r.returnedAt, user, item, module: mod, result: r });
    });
  });
  return events.sort((a, b) => b.ts - a.ts).slice(0, limit);
}

export interface RiskInfo {
  user: User;
  overdue: Array<{ mod: Module; dueAt: number }>;
  inactiveDays: number | null; // null = never active
}

/** Learners with overdue modules or no visible activity for 7+ days. */
export function atRiskLearners(state: AppState): RiskInfo[] {
  const out: RiskInfo[] = [];
  state.users.filter((u) => u.role === 'learner').forEach((user) => {
    const overdue: Array<{ mod: Module; dueAt: number }> = [];
    (user.assignedModules || []).forEach((modId) => {
      const mod = state.modules.find((m) => m.id === modId && !m.archived);
      if (!mod) return;
      const dueAt = user.dueDates?.[modId];
      if (dueAt && dueAt < Date.now() && moduleProgress(state, user.id, modId).pct < 100) {
        overdue.push({ mod, dueAt });
      }
    });
    const last = lastActivityTs(state, user.id);
    const inactiveDays = last ? Math.floor((Date.now() - last) / 86400000) : null;
    const hasWork = (user.assignedModules || []).some((modId) => moduleProgress(state, user.id, modId).pct < 100);
    if (overdue.length > 0 || (hasWork && (inactiveDays === null || inactiveDays >= 7))) {
      out.push({ user, overdue, inactiveDays });
    }
  });
  return out.sort((a, b) => b.overdue.length - a.overdue.length);
}

/** Assignments due within the next `days` days that are not yet complete, soonest first. */
export function upcomingDue(state: AppState, days = 7): Array<{ user: User; mod: Module; dueAt: number }> {
  const out: Array<{ user: User; mod: Module; dueAt: number }> = [];
  const horizon = Date.now() + days * 86400000;
  state.users.filter((u) => u.role === 'learner').forEach((user) => {
    Object.entries(user.dueDates || {}).forEach(([modId, dueAt]) => {
      const mod = state.modules.find((m) => m.id === modId && !m.archived);
      if (!mod || dueAt > horizon || dueAt < Date.now()) return;
      if (moduleProgress(state, user.id, modId).pct >= 100) return;
      out.push({ user, mod, dueAt });
    });
  });
  return out.sort((a, b) => a.dueAt - b.dueAt);
}

/** Average days that pending submissions have been waiting for review. Null if none. */
export function pendingAgingDays(state: AppState): number | null {
  const pend = pendingSubmissions(state);
  if (!pend.length) return null;
  const total = pend.reduce((acc, s) => acc + (Date.now() - (s.result.submittedAt || Date.now())), 0);
  return Math.round((total / pend.length / 86400000) * 10) / 10;
}
