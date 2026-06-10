import { describe, it, expect } from 'vitest';
import { moduleProgress } from '@/lib/store';
import { dueInfo, learnerStats, pendingSubmissions } from '@/lib/analytics';
import type { AppState } from '@/types';

const STATE: AppState = {
  users: [
    { id: 'u1', name: 'Ana', role: 'learner', assignedModules: ['m1'], dueDates: {} },
  ],
  modules: [
    {
      id: 'm1', title: 'Módulo 1', published: true, items: [
        { id: 'i1', type: 'lesson', title: 'L1' },
        { id: 'i2', type: 'mc', title: 'T1' },
        { id: 'i3', type: 'open', title: 'O1' },
        { id: 'i4', type: 'file', title: 'F1' },
      ],
    },
  ],
  progress: {
    u1: { m1: { completed: ['i1', 'i2', 'ghost-item'] } },
  },
  results: {
    u1: {
      i3: { id: 'r1', kind: 'open', itemId: 'i3', answerText: 'hola', grade: null, submittedAt: 100 },
      i4: { id: 'r2', kind: 'file', itemId: 'i4', fileName: 'a.pdf', grade: 5, gradedAt: 200, submittedAt: 150 },
    },
  },
};

describe('moduleProgress', () => {
  it('counts only items that still exist in the module', () => {
    const mp = moduleProgress(STATE, 'u1', 'm1');
    expect(mp.total).toBe(4);
    expect(mp.done).toBe(2); // ghost-item is ignored
    expect(mp.pct).toBe(50);
  });

  it('returns zeros for an unknown module', () => {
    const mp = moduleProgress(STATE, 'u1', 'nope');
    expect(mp).toEqual({ pct: 0, done: 0, total: 0, mod: null });
  });

  it('returns 0% for a learner with no progress', () => {
    const mp = moduleProgress(STATE, 'u-unknown', 'm1');
    expect(mp.pct).toBe(0);
  });
});

describe('learnerStats', () => {
  it('aggregates progress and average grade across assigned modules', () => {
    const s = learnerStats(STATE, 'u1');
    expect(s.pct).toBe(50);
    expect(s.doneItems).toBe(2);
    expect(s.totalItems).toBe(4);
    expect(s.avgScore).toBe(5); // only the graded file result counts
  });
});

describe('pendingSubmissions', () => {
  it('returns only ungraded, unarchived submissions', () => {
    const subs = pendingSubmissions(STATE);
    expect(subs).toHaveLength(1);
    expect(subs[0].result.id).toBe('r1');
    expect(subs[0].item.id).toBe('i3');
  });
});

describe('dueInfo', () => {
  it('returns null without a due date', () => {
    expect(dueInfo(undefined)).toBeNull();
  });
  it('flags overdue dates', () => {
    expect(dueInfo(Date.now() - 2 * 86400000)?.tone).toBe('bad');
  });
  it('warns when due within three days', () => {
    expect(dueInfo(Date.now() + 2 * 86400000)?.tone).toBe('warn');
  });
  it('is calm when the deadline is far away', () => {
    expect(dueInfo(Date.now() + 10 * 86400000)?.tone).toBe('good');
  });
});
