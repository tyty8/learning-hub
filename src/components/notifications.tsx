'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Icon, Badge, EmptyState, relTime, useClickOutside } from './ui';
import type { AppState, User } from '@/types';
import { pendingSubmissions, gradedSubmissions } from '@/lib/analytics';
import { getSeenTs, setSeenTs } from '@/lib/prefs';

interface NotificationItem {
  id: string;
  title: string;
  sub: string;
  ts?: number;
  tone: 'good' | 'warn' | 'bad';
  moduleId: string;
  itemId: string;
  userId: string;
}

/**
 * Notification bell for the top bar.
 * Learner: results graded since the last time they opened the bell.
 * Admin: submissions waiting for review.
 */
export function NotificationsBell({ state, role, learner, onOpenItem }: {
  state: AppState;
  role: 'admin' | 'learner';
  learner?: User;
  onOpenItem: (moduleId: string, itemId: string, userId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));

  // Re-read "seen" marker when the popover toggles
  const seenTs = useMemo(
    () => (role === 'learner' && learner ? getSeenTs(learner.id) : 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [role, learner, open]
  );

  const items: NotificationItem[] = useMemo(() => {
    if (role === 'admin') {
      return pendingSubmissions(state).map(({ result, user, item, module: mod }) => ({
        id: result.id,
        title: `${user.name} entregó "${item.title}"`,
        sub: `${mod.title} · ${result.kind === 'open' ? 'respuesta abierta' : 'archivo'}`,
        ts: result.submittedAt,
        tone: 'warn' as const,
        moduleId: mod.id, itemId: item.id, userId: user.id,
      }));
    }
    if (!learner) return [];
    return gradedSubmissions(state)
      .filter(({ user }) => user.id === learner.id)
      .map(({ result, item, module: mod }) => {
        const max = item.open?.maxScore || item.file?.maxScore || 100;
        const good = (result.grade ?? 0) >= max * 0.7;
        return {
          id: result.id,
          title: `"${item.title}" calificada: ${result.grade}/${max}`,
          sub: `${mod.title}${result.feedback ? ' · con comentarios' : ''}`,
          ts: result.gradedAt,
          tone: good ? ('good' as const) : ('bad' as const),
          moduleId: mod.id, itemId: item.id, userId: learner.id,
        };
      });
  }, [state, role, learner]);

  const unseen = role === 'learner'
    ? items.filter((n) => (n.ts || 0) > seenTs).length
    : items.length;

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && role === 'learner' && learner) setSeenTs(learner.id, Date.now());
  }

  return (
    <div ref={ref} style={{ position: 'relative' }} data-tour="notifications">
      <button onClick={toggle} title="Notificaciones" style={{ border: 'none', background: open ? 'var(--surface-2)' : 'none', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', cursor: 'pointer', padding: 8, borderRadius: 9, position: 'relative' }}>
        <Icon name="bell" size={17} />
        {unseen > 0 && (
          <span style={{ position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, borderRadius: 99, background: 'var(--bad)', color: '#fff', fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>
            {unseen > 9 ? '9+' : unseen}
          </span>
        )}
      </button>

      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 8px)', right: 0, width: 360, maxHeight: 420, overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, boxShadow: 'var(--sh-3)', zIndex: 250, animation: 'pop .15s ease' }}>
          <div style={{ padding: '13px 16px', borderBottom: '1px solid var(--border)', fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            {role === 'admin' ? 'Entregas pendientes' : 'Notificaciones'}
            {items.length > 0 && <Badge tone={role === 'admin' ? 'warn' : 'accent'}>{items.length}</Badge>}
          </div>
          {items.length === 0 ? (
            <EmptyState icon="bell" title="Todo al día" sub={role === 'admin' ? 'No hay entregas esperando revisión' : 'Te avisaremos cuando haya novedades'} />
          ) : (
            items.slice(0, 20).map((n) => (
              <button key={n.id} onClick={() => { setOpen(false); onOpenItem(n.moduleId, n.itemId, n.userId); }}
                style={{ display: 'flex', gap: 11, width: '100%', textAlign: 'left', padding: '12px 16px', border: 'none', borderBottom: '1px solid var(--border)', background: 'none', cursor: 'pointer' }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', marginTop: 6, flex: 'none', background: n.tone === 'good' ? 'var(--good)' : n.tone === 'bad' ? 'var(--bad)' : 'var(--warn)' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.35 }}>{n.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>{n.sub}{n.ts ? ` · ${relTime(n.ts)}` : ''}</div>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
