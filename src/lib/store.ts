'use client';

import useSWR, { mutate as globalMutate } from 'swr';
import type { AppState, Module, ModuleItem, User, ModuleProgress } from '@/types';

const STATE_KEY = '/api/state';

function redirectToLogin() {
  if (typeof window !== 'undefined') window.location.href = '/login';
}

async function fetcher(url: string) {
  const res = await fetch(url);
  if (res.status === 401) { redirectToLogin(); throw new Error('Unauthorized'); }
  if (!res.ok) throw new Error('Failed to fetch state');
  return res.json();
}

export function useAppState(initialState?: AppState | null) {
  const { data, error, isLoading } = useSWR<AppState>(STATE_KEY, fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 2000,
    // Server-rendered first paint: the server component passes the state it
    // already fetched, so the UI renders instantly and revalidates in background.
    fallbackData: initialState ?? undefined,
  });
  return { state: data, error, isLoading };
}

async function revalidate() {
  await globalMutate(STATE_KEY);
}

async function api(path: string, method = 'GET', body?: unknown) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) { redirectToLogin(); throw new Error('Unauthorized'); }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error || `API error: ${res.status}`);
  }
  return res.json();
}

/* ---------- analytics helpers ---------- */
export function moduleProgress(state: AppState, userId: string, modId: string): ModuleProgress {
  const mod = state.modules.find((m) => m.id === modId) || null;
  if (!mod) return { pct: 0, done: 0, total: 0, mod: null };
  const total = mod.items.length;
  const p = state.progress[userId]?.[modId] || { completed: [] };
  const done = p.completed.filter((id) => mod.items.some((it) => it.id === id)).length;
  return { pct: total ? Math.round((done / total) * 100) : 0, done, total, mod };
}

export function curLearner(state: AppState, currentLearnerId: string): User | undefined {
  return state.users.find((u) => u.id === currentLearnerId) ?? state.users.find((u) => u.role === 'learner');
}

/** Pure helper: returns a new state with one item marked complete. */
function applyComplete(state: AppState, userId: string, moduleId: string, itemId: string): AppState {
  const userProgress = state.progress[userId] || {};
  const entry = userProgress[moduleId] || { completed: [] };
  if (entry.completed.includes(itemId)) return state;
  return {
    ...state,
    progress: {
      ...state.progress,
      [userId]: {
        ...userProgress,
        [moduleId]: { ...entry, completed: [...entry.completed, itemId] },
      },
    },
  };
}

/* ---------- actions ---------- */
export const LC = {
  // Auth
  logout: async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    redirectToLogin();
  },

  // Users
  addUser: async (u: { name: string; email?: string; title?: string }) => {
    await api('/api/users', 'POST', u);
    await revalidate();
  },
  updateUser: async (id: string, patch: Partial<User>) => {
    await api(`/api/users/${id}`, 'PUT', patch);
    await revalidate();
  },
  deleteUser: async (id: string) => {
    await api(`/api/users/${id}`, 'DELETE');
    await revalidate();
  },
  toggleAssign: async (userId: string, moduleId: string) => {
    await api(`/api/users/${userId}/assign`, 'POST', { moduleId });
    await revalidate();
  },
  setDueDate: async (userId: string, moduleId: string, dueAt: number | null) => {
    await api(`/api/users/${userId}/assign`, 'PUT', { moduleId, dueAt });
    await revalidate();
  },
  bulkEnroll: async (moduleId: string, userIds: string[], action: 'add' | 'remove') => {
    await api(`/api/modules/${moduleId}/enroll`, 'POST', { userIds, action });
    await revalidate();
  },

  // Modules
  addModule: async (): Promise<string> => {
    const { id } = await api('/api/modules', 'POST');
    await revalidate();
    return id;
  },
  updateModule: async (id: string, patch: Partial<Module>) => {
    await api(`/api/modules/${id}`, 'PUT', patch);
    await revalidate();
  },
  updateLanding: async (id: string, patch: Partial<Module['landing']>) => {
    await api(`/api/modules/${id}/landing`, 'PUT', patch);
    await revalidate();
  },
  deleteModule: async (id: string) => {
    await api(`/api/modules/${id}`, 'DELETE');
    await revalidate();
  },
  duplicateModule: async (id: string): Promise<string> => {
    const { id: newId } = await api(`/api/modules/${id}/duplicate`, 'POST');
    await revalidate();
    return newId;
  },

  // Items
  addLesson: async (moduleId: string): Promise<string> => {
    const { id } = await api(`/api/modules/${moduleId}/items`, 'POST', { type: 'lesson' });
    await revalidate();
    return id;
  },
  addTest: async (moduleId: string, testType: 'mc' | 'open' | 'file'): Promise<string> => {
    const { id } = await api(`/api/modules/${moduleId}/items`, 'POST', { type: testType });
    await revalidate();
    return id;
  },
  updateItem: async (moduleId: string, itemId: string, patch: Partial<ModuleItem>) => {
    await api(`/api/modules/${moduleId}/items/${itemId}`, 'PUT', patch);
    await revalidate();
  },
  deleteItem: async (moduleId: string, itemId: string) => {
    await api(`/api/modules/${moduleId}/items/${itemId}`, 'DELETE');
    await revalidate();
  },
  moveItem: async (moduleId: string, itemId: string, dir: number) => {
    await api(`/api/modules/${moduleId}/items/${itemId}/move`, 'POST', { dir });
    await revalidate();
  },
  reorderItems: async (moduleId: string, order: string[]) => {
    await api(`/api/modules/${moduleId}/items/reorder`, 'POST', { order });
    await revalidate();
  },
  duplicateItem: async (moduleId: string, itemId: string): Promise<string> => {
    const { id } = await api(`/api/modules/${moduleId}/items/${itemId}/duplicate`, 'POST');
    await revalidate();
    return id;
  },

  // Progress — optimistic: the checkmark appears instantly, then revalidates
  markComplete: async (userId: string, moduleId: string, itemId: string) => {
    await globalMutate(
      STATE_KEY,
      async (current?: AppState) => {
        await api('/api/progress', 'POST', { userId, moduleId, itemId });
        return current ? applyComplete(current, userId, moduleId, itemId) : current;
      },
      {
        optimisticData: (current?: AppState) =>
          current ? applyComplete(current, userId, moduleId, itemId) : (current as unknown as AppState),
        rollbackOnError: true,
        revalidate: true,
      }
    );
  },
  resetLearnerModule: async (userId: string, moduleId: string) => {
    await api('/api/progress', 'DELETE', { userId, moduleId });
    await revalidate();
  },

  // Results — scoring is now calculated server-side
  submitMC: async (userId: string, moduleId: string, test: ModuleItem, answers: number[]) => {
    await api('/api/results', 'POST', {
      userId, moduleId, itemId: test.id, kind: 'mc', answers,
    });
    await revalidate();
  },
  submitOpen: async (userId: string, moduleId: string, test: ModuleItem, answerText: string) => {
    await api('/api/results', 'POST', {
      userId, moduleId, itemId: test.id, kind: 'open', answerText,
      maxScore: test.open?.maxScore,
    });
    await revalidate();
  },
  submitFile: async (userId: string, moduleId: string, test: ModuleItem, fileMeta: { fileName: string; fileSize: number; fileType: string; fileUrl?: string }) => {
    await api('/api/results', 'POST', {
      userId, moduleId, itemId: test.id, kind: 'file',
      ...fileMeta, maxScore: test.file?.maxScore,
    });
    await revalidate();
  },
  gradeSubmission: async (userId: string, itemId: string, grade: number | null, feedback: string, returned = false) => {
    await api(`/api/results/${userId}::${itemId}/grade`, 'PUT', { grade, feedback, returned });
    await revalidate();
  },
  archiveSubmission: async (userId: string, itemId: string, archived: boolean) => {
    await api(`/api/results/${userId}::${itemId}/archive`, 'PUT', { archived });
    await revalidate();
  },

  // Seed / reset
  factoryReset: async () => {
    await api('/api/seed', 'DELETE');
    await revalidate();
  },

  // File upload
  uploadFile: async (file: File): Promise<string> => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: form });
    if (res.status === 401) { redirectToLogin(); throw new Error('Unauthorized'); }
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error((data as { error?: string }).error || 'Upload failed');
    }
    const { url } = await res.json();
    return url;
  },
};
