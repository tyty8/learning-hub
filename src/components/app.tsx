'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Icon, Button, Avatar, Modal, Segmented, AppSkeleton } from '@/components/ui';
import { AdminDashboard, UsersPage, ModulesList, SettingsPage } from '@/components/admin';
import { GradingPage } from '@/components/grading';
import { AdminModuleEditor } from '@/components/editor';
import { LearnerHome, LearnerModuleLanding, LearnerPlayer } from '@/components/learner';
import { ReportsPage } from '@/components/reports';
import { NotificationsBell } from '@/components/notifications';
import { GuidedTour, useFirstRunTour } from '@/components/tour';
import { useAppState, LC } from '@/lib/store';
import type { AppState, User } from '@/types';

/* ---------- error screen ---------- */
function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="boot" style={{ flexDirection: 'column', gap: 16, height: '100vh' }}>
      <div style={{ fontSize: 36 }}>⚠️</div>
      <div style={{ fontWeight: 700, fontSize: 17 }}>Error al cargar la aplicación</div>
      <div style={{ fontSize: 14, color: 'var(--ink-3)', maxWidth: 440, textAlign: 'center' }}>{message}</div>
      <Button onClick={onRetry}>Reintentar</Button>
    </div>
  );
}

/* ---------- navigation model (mirrored in the URL) ---------- */
type AdminPage = 'dashboard' | 'users' | 'modules' | 'editor' | 'grade' | 'reports' | 'settings';
type LearnerPage = 'home' | 'module-landing' | 'player';

interface Nav {
  role: 'admin' | 'learner';
  adminPage: AdminPage;
  learnerPage: LearnerPage;
  modId: string | null;
  itemId: string | null;
  learnerId: string;
  extra: Record<string, string>;
}

const DEFAULT_NAV: Nav = { role: 'admin', adminPage: 'dashboard', learnerPage: 'home', modId: null, itemId: null, learnerId: '', extra: {} };

const ADMIN_PAGES = new Set<string>(['dashboard', 'users', 'modules', 'editor', 'grade', 'reports', 'settings']);
const LEARNER_PAGES = new Set<string>(['home', 'module-landing', 'player']);

function navFromUrl(): Nav {
  if (typeof window === 'undefined') return DEFAULT_NAV;
  const q = new URLSearchParams(window.location.search);
  const role = q.get('v') === 'learner' ? 'learner' : 'admin';
  const p = q.get('p') || '';
  return {
    role,
    adminPage: (role === 'admin' && ADMIN_PAGES.has(p) ? p : 'dashboard') as AdminPage,
    learnerPage: (role === 'learner' && LEARNER_PAGES.has(p) ? p : 'home') as LearnerPage,
    modId: q.get('mod'),
    itemId: q.get('item'),
    learnerId: q.get('lr') || '',
    extra: {},
  };
}

function navToUrl(nav: Nav): string {
  const q = new URLSearchParams();
  q.set('v', nav.role);
  q.set('p', nav.role === 'admin' ? nav.adminPage : nav.learnerPage);
  if (nav.modId) q.set('mod', nav.modId);
  if (nav.itemId && nav.role === 'learner' && nav.learnerPage === 'player') q.set('item', nav.itemId);
  if (nav.role === 'learner' && nav.learnerId) q.set('lr', nav.learnerId);
  return `?${q.toString()}`;
}

/* ---------- Sidebar nav items ---------- */
const ADMIN_NAV: Array<{ key: AdminPage; label: string; icon: string }> = [
  { key: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { key: 'users', label: 'Estudiantes', icon: 'users' },
  { key: 'modules', label: 'Módulos', icon: 'modules' },
  { key: 'grade', label: 'Calificaciones', icon: 'grade' },
  { key: 'reports', label: 'Informes', icon: 'chart' },
  { key: 'settings', label: 'Ajustes', icon: 'settings' },
];

/* ---------- Sidebar ---------- */
function Sidebar({ role, adminPage, learnerPage, onAdminNav, onLearnerNav, state, currentLearnerId, onSwitchLearner, onSwitchRole }: {
  role: 'admin' | 'learner';
  adminPage: AdminPage;
  learnerPage: LearnerPage;
  onAdminNav: (page: AdminPage) => void;
  onLearnerNav: (page: LearnerPage) => void;
  state: AppState;
  currentLearnerId: string;
  onSwitchLearner: (id: string) => void;
  onSwitchRole: (role: 'admin' | 'learner') => void;
}) {
  const learner = state.users.find((u) => u.id === currentLearnerId) || state.users.find((u) => u.role === 'learner');
  const pendingGrades = Object.values(state.results || {}).flatMap((items) => Object.values(items)).filter((r) => r.grade == null && r.kind !== 'mc' && !r.archived).length;

  return (
    <div style={{ width: 220, flex: 'none', display: 'flex', flexDirection: 'column', background: 'var(--surface)', borderRight: '1px solid var(--border)', height: '100%' }}>
      {/* Logo */}
      <div style={{ padding: '18px 18px 14px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <div style={{ width: 32, height: 32, borderRadius: 9, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17 }}>🎓</div>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 800, letterSpacing: '-.02em', lineHeight: 1.1 }}>Northwind</div>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600 }}>Learning Center</div>
          </div>
        </div>
      </div>

      {/* Role toggle */}
      <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)' }} data-tour="role-toggle">
        <Segmented value={role} onChange={(v) => onSwitchRole(v as 'admin' | 'learner')} options={[{ value: 'admin', label: 'Admin' }, { value: 'learner', label: 'Est.' }]} size="sm" />
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '10px 10px', display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto' }} data-tour="nav">
        {role === 'admin' ? (
          ADMIN_NAV.map((item) => {
            const active = adminPage === item.key || (adminPage === 'editor' && item.key === 'modules');
            return (
              <button key={item.key} onClick={() => onAdminNav(item.key)} data-tour={item.key === 'grade' ? 'grade-nav' : undefined} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 9, border: 'none', background: active ? 'var(--accent-soft)' : 'transparent', color: active ? 'var(--accent)' : 'var(--ink-2)', fontSize: 14, fontWeight: 600, cursor: 'pointer', textAlign: 'left', position: 'relative' }}>
                <Icon name={item.icon} size={17} />
                {item.label}
                {item.key === 'grade' && pendingGrades > 0 && (
                  <span style={{ marginLeft: 'auto', minWidth: 20, height: 20, borderRadius: 99, background: 'var(--bad)', color: '#fff', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 5px' }}>{pendingGrades}</span>
                )}
              </button>
            );
          })
        ) : (
          <button onClick={() => onLearnerNav('home')} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 9, border: 'none', background: learnerPage === 'home' ? 'var(--accent-soft)' : 'transparent', color: learnerPage === 'home' ? 'var(--accent)' : 'var(--ink-2)', fontSize: 14, fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>
            <Icon name="book" size={17} />
            Mis módulos
          </button>
        )}
      </nav>

      {/* Learner picker (learner mode only) */}
      {role === 'learner' && (
        <div style={{ padding: '12px 12px', borderTop: '1px solid var(--border)' }} data-tour="learner-picker">
          <LearnerPicker state={state} currentId={learner?.id || ''} onChange={onSwitchLearner} />
        </div>
      )}
    </div>
  );
}

function LearnerPicker({ state, currentId, onChange }: { state: AppState; currentId: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const learners = state.users.filter((u) => u.role === 'learner');
  const current = learners.find((u) => u.id === currentId) || learners[0];

  if (!current) return null;

  return (
    <>
      <button onClick={() => setOpen(true)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 9, padding: '8px 10px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--surface-2)', cursor: 'pointer', textAlign: 'left' }}>
        <Avatar user={current} size={28} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{current.name}</div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>Vista de estudiante</div>
        </div>
        <Icon name="chevD" size={14} style={{ color: 'var(--ink-3)', flex: 'none' }} />
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Cambiar estudiante" width={400}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {learners.map((u) => (
            <button key={u.id} onClick={() => { onChange(u.id); setOpen(false); }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 9, border: '1.5px solid ' + (u.id === currentId ? 'var(--accent)' : 'transparent'), background: u.id === currentId ? 'var(--accent-soft)' : 'var(--surface-2)', cursor: 'pointer', textAlign: 'left', width: '100%' }}>
              <Avatar user={u} size={34} />
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{u.name}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{u.title || u.email || 'Estudiante'}</div>
              </div>
              {u.id === currentId && <Icon name="check" size={16} stroke={2.5} style={{ marginLeft: 'auto', color: 'var(--accent)' }} />}
            </button>
          ))}
        </div>
      </Modal>
    </>
  );
}

/* ---------- TopBar ---------- */
function TopBar({ role, adminPage, learnerPage, modTitle, onReset, resetting, children }: { role: string; adminPage: AdminPage; learnerPage: LearnerPage; modTitle?: string; onReset: () => void; resetting: boolean; children?: React.ReactNode }) {
  const titles: Record<string, string> = {
    dashboard: 'Dashboard',
    users: 'Estudiantes',
    modules: 'Módulos',
    editor: modTitle || 'Editor de módulo',
    grade: 'Calificaciones',
    reports: 'Informes',
    settings: 'Ajustes',
    home: 'Mis módulos',
    'module-landing': modTitle || 'Módulo',
    player: modTitle || 'Módulo',
  };
  const key = role === 'admin' ? adminPage : learnerPage;
  return (
    <div style={{ height: 56, display: 'flex', alignItems: 'center', gap: 6, paddingInline: 24, borderBottom: '1px solid var(--border)', background: 'var(--surface)', flex: 'none' }}>
      <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: '-.02em', flex: 1 }}>{titles[key] || ''}</div>
      {children}
      <button onClick={onReset} disabled={resetting} data-tour="reset-demo" title="Restablecer datos demo" style={{ border: 'none', background: 'none', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer', padding: '6px 10px', borderRadius: 7, opacity: resetting ? 0.6 : 1 }}>
        <Icon name="refresh" size={15} />{resetting ? 'Reiniciando…' : 'Demo'}
      </button>
      <button onClick={() => LC.logout()} title="Cerrar sesión" style={{ border: 'none', background: 'none', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer', padding: '6px 10px', borderRadius: 7 }}>
        <Icon name="x" size={15} />Salir
      </button>
    </div>
  );
}

/* ---------- Main App ---------- */
export default function App({ initialState }: { initialState?: AppState | null }) {
  const { state, error, isLoading } = useAppState(initialState);

  const [nav, setNav] = useState<Nav>(DEFAULT_NAV);
  const [resetting, setResetting] = useState(false);
  const tour = useFirstRunTour(nav.role);

  // Restore navigation from the URL on first mount, and on back/forward
  useEffect(() => {
    setNav(navFromUrl());
    const onPop = () => setNav(navFromUrl());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((patch: Partial<Nav>, push = true) => {
    setNav((prev) => {
      const next = { ...prev, ...patch };
      const url = navToUrl(next);
      if (typeof window !== 'undefined' && url !== window.location.search) {
        if (push) window.history.pushState(null, '', url);
        else window.history.replaceState(null, '', url);
      }
      return next;
    });
  }, []);

  // Initialise the learner picker once state loads
  useEffect(() => {
    if (!state || nav.learnerId) return;
    const firstLearner = state.users.find((u) => u.role === 'learner');
    if (firstLearner) navigate({ learnerId: firstLearner.id }, false);
  }, [state, nav.learnerId, navigate]);

  if (error) return <ErrorScreen message={String(error)} onRetry={() => window.location.reload()} />;
  if (isLoading || !state) return <AppSkeleton />;

  const { role, adminPage, learnerPage } = nav;
  const learner: User | undefined = state.users.find((u) => u.id === nav.learnerId) || state.users.find((u) => u.role === 'learner');
  const currentMod = nav.modId ? state.modules.find((m) => m.id === nav.modId) || null : null;

  function adminNav(page: AdminPage, extra: Record<string, string> = {}) {
    navigate({
      adminPage: page,
      extra,
      modId: page === 'editor' ? (extra.moduleId ?? nav.modId) : null,
    });
  }

  function learnerNav(page: LearnerPage, modId?: string, itemId?: string) {
    navigate({
      learnerPage: page,
      modId: modId !== undefined ? modId : nav.modId,
      itemId: itemId !== undefined ? itemId : nav.itemId,
    });
  }

  function getItemNav() {
    if (!currentMod || !nav.itemId) return { prev: null, next: null };
    const idx = currentMod.items.findIndex((it) => it.id === nav.itemId);
    const prev = idx > 0 ? () => learnerNav('player', currentMod.id, currentMod.items[idx - 1].id) : null;
    const next = idx < currentMod.items.length - 1 ? () => learnerNav('player', currentMod.id, currentMod.items[idx + 1].id) : null;
    return { prev, next };
  }

  async function handleReset() {
    if (!confirm('¿Restablecer todos los datos al estado inicial?')) return;
    setResetting(true);
    try {
      await LC.factoryReset();
      window.location.reload();
    } catch {
      setResetting(false);
    }
  }

  /** From a notification: admin goes to the grading queue, learner opens the item. */
  function openFromNotification(moduleId: string, itemId: string) {
    if (role === 'admin') {
      adminNav('grade');
    } else {
      learnerNav('player', moduleId, itemId);
    }
  }

  const { prev, next } = getItemNav();
  const topModTitle = currentMod?.title;
  const adminNavStr = (page: string, extra?: Record<string, string>) => adminNav(page as AdminPage, extra);

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Sidebar
        role={role}
        adminPage={adminPage}
        learnerPage={learnerPage}
        onAdminNav={adminNav}
        onLearnerNav={(p) => learnerNav(p)}
        state={state}
        currentLearnerId={nav.learnerId}
        onSwitchLearner={(id) => navigate({ learnerId: id, learnerPage: 'home', modId: null, itemId: null })}
        onSwitchRole={(r) => navigate(r === 'learner' ? { role: r, learnerPage: 'home', modId: null, itemId: null } : { role: r, adminPage: 'dashboard', modId: null, itemId: null })}
      />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <TopBar role={role} adminPage={adminPage} learnerPage={learnerPage} modTitle={topModTitle} onReset={handleReset} resetting={resetting}>
          <NotificationsBell state={state} role={role} learner={learner} onOpenItem={openFromNotification} />
        </TopBar>
        <main style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
          {role === 'admin' && (
            <>
              {adminPage === 'dashboard' && <AdminDashboard state={state} onNav={adminNavStr} />}
              {adminPage === 'users' && <UsersPage state={state} initialUserId={nav.extra.userId} onNav={adminNavStr} />}
              {adminPage === 'modules' && <ModulesList state={state} onNav={adminNavStr} />}
              {adminPage === 'editor' && nav.modId && (
                <AdminModuleEditor
                  state={state}
                  moduleId={nav.modId}
                  onBack={() => adminNav('modules')}
                  onPreview={() => navigate({ role: 'learner', learnerPage: 'module-landing', modId: nav.modId, itemId: null })}
                />
              )}
              {adminPage === 'grade' && <GradingPage state={state} />}
              {adminPage === 'reports' && <ReportsPage state={state} />}
              {adminPage === 'settings' && <SettingsPage />}
            </>
          )}
          {role === 'learner' && learner && (
            <>
              {learnerPage === 'home' && (
                <LearnerHome
                  state={state}
                  learner={learner}
                  onOpenModule={(modId) => learnerNav('module-landing', modId)}
                  onOpenItem={(modId, itemId) => learnerNav('player', modId, itemId)}
                />
              )}
              {learnerPage === 'module-landing' && currentMod && (
                <LearnerModuleLanding state={state} learner={learner} mod={currentMod}
                  onStart={(itemId) => learnerNav('player', currentMod.id, itemId)}
                  onBack={() => learnerNav('home', '', '')} />
              )}
              {learnerPage === 'player' && currentMod && nav.itemId && (
                <LearnerPlayer state={state} learner={learner} mod={currentMod} itemId={nav.itemId}
                  onPrev={prev} onNext={next}
                  onBack={() => learnerNav('module-landing', currentMod.id, '')} />
              )}
            </>
          )}
        </main>
      </div>

      {tour.show && <GuidedTour role={role} onDone={tour.hide} />}
    </div>
  );
}
