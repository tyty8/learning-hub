import type { AppState, User, Module, ModuleItem, TestResult } from '@/types';
import { moduleProgress } from './store';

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

/** All ungraded, unarchived open/file submissions, newest first. */
export function pendingSubmissions(state: AppState): Submission[] {
  const subs: Submission[] = [];
  Object.entries(state.results || {}).forEach(([userId, items]) => {
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    Object.values(items).forEach((r) => {
      if (r.archived || r.grade != null) return;
      const mod = state.modules.find((m) => m.items.some((it) => it.id === r.itemId));
      const item = mod?.items.find((it) => it.id === r.itemId);
      if (mod && item) subs.push({ result: r, user, item, module: mod });
    });
  });
  return subs.sort((a, b) => (b.result.submittedAt || 0) - (a.result.submittedAt || 0));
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
