'use client';

import React, { useState, useEffect } from 'react';
import { Icon, Button, Avatar, Badge, Modal, SearchInput, Segmented, Field, Input } from '@/components/ui';
import { AdminDashboard, UsersPage, ModulesList, GradingPage } from '@/components/admin';
import { AdminModuleEditor } from '@/components/editor';
import { LearnerHome, LearnerModuleLanding, LearnerPlayer } from '@/components/learner';
import { ReportsPage } from '@/components/reports';
import { useAppState } from '@/lib/store';
import type { AppState, User } from '@/types';

/* ---------- boot / error screens ---------- */
function Boot() {
  return <div className="boot"><div className="ring" /></div>;
}

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="boot" style={{ flexDirection: 'column', gap: 16 }}>
      <div style={{ fontSize: 36 }}>⚠️</div>
      <div style={{ fontWeight: 700, fontSize: 17 }}>Error al cargar la aplicación</div>
      <div style={{ fontSize: 14, color: 'var(--ink-3)', maxWidth: 440, textAlign: 'center' }}>{message}</div>
      <Button onClick={onRetry}>Reintentar</Button>
    </div>
  );
}

/* ---------- Sidebar nav items ---------- */
type AdminPage = 'dashboard' | 'users' | 'modules' | 'editor' | 'grade' | 'reports';
type LearnerPage = 'home' | 'module-landing' | 'player';

const ADMIN_NAV: Array<{ key: AdminPage; label: string; icon: string }> = [
  { key: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { key: 'users', label: 'Estudiantes', icon: 'users' },
  { key: 'modules', label: 'Módulos', icon: 'modules' },
  { key: 'grade', label: 'Calificaciones', icon: 'grade' },
  { key: 'reports', label: 'Informes', icon: 'chart' },
];

const LEARNER_NAV: Array<{ key: string; label: string; icon: string }> = [
  { key: 'home', label: 'Mis módulos', icon: 'book' },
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
      <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)' }}>
        <Segmented value={role} onChange={(v) => onSwitchRole(v as 'admin' | 'learner')} options={[{ value: 'admin', label: 'Admin' }, { value: 'learner', label: 'Est.' }]} size="sm" />
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '10px 10px', display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto' }}>
        {role === 'admin' ? (
          ADMIN_NAV.map((item) => {
            const active = adminPage === item.key || (adminPage === 'editor' && item.key === 'modules');
            return (
              <button key={item.key} onClick={() => onAdminNav(item.key)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 9, border: 'none', background: active ? 'var(--accent-soft)' : 'transparent', color: active ? 'var(--accent)' : 'var(--ink-2)', fontSize: 14, fontWeight: 600, cursor: 'pointer', textAlign: 'left', position: 'relative' }}>
                <Icon name={item.icon} size={17} />
                {item.label}
                {item.key === 'grade' && pendingGrades > 0 && (
                  <span style={{ marginLeft: 'auto', minWidth: 20, height: 20, borderRadius: 99, background: 'var(--bad)', color: '#fff', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 5px' }}>{pendingGrades}</span>
                )}
              </button>
            );
          })
        ) : (
          LEARNER_NAV.map((item) => {
            const active = learnerPage === 'home';
            return (
              <button key={item.key} onClick={() => onLearnerNav(item.key as LearnerPage)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 9, border: 'none', background: active ? 'var(--accent-soft)' : 'transparent', color: active ? 'var(--accent)' : 'var(--ink-2)', fontSize: 14, fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>
                <Icon name={item.icon} size={17} />
                {item.label}
              </button>
            );
          })
        )}
      </nav>

      {/* Learner picker (learner mode only) */}
      {role === 'learner' && (
        <div style={{ padding: '12px 12px', borderTop: '1px solid var(--border)' }}>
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
function TopBar({ role, adminPage, learnerPage, modTitle, onReset }: { role: string; adminPage: AdminPage; learnerPage: LearnerPage; modTitle?: string; onReset: () => void }) {
  const titles: Record<string, string> = {
    dashboard: 'Dashboard',
    users: 'Estudiantes',
    modules: 'Módulos',
    editor: modTitle || 'Editor de módulo',
    grade: 'Calificaciones',
    reports: 'Informes',
    home: 'Mis módulos',
    'module-landing': modTitle || 'Módulo',
    player: modTitle || 'Módulo',
  };
  const key = role === 'admin' ? adminPage : learnerPage;
  return (
    <div style={{ height: 56, display: 'flex', alignItems: 'center', gap: 14, paddingInline: 24, borderBottom: '1px solid var(--border)', background: 'var(--surface)', flex: 'none' }}>
      <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: '-.02em', flex: 1 }}>{titles[key] || ''}</div>
      <button onClick={onReset} title="Restablecer datos demo" style={{ border: 'none', background: 'none', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer', padding: '6px 10px', borderRadius: 7 }}>
        <Icon name="refresh" size={15} />Demo
      </button>
    </div>
  );
}

/* ---------- Seed gate ---------- */
async function seedIfEmpty(state: AppState): Promise<boolean> {
  if (state.users.length === 0 && state.modules.length === 0) {
    const res = await fetch('/api/seed', { method: 'POST' });
    return res.ok;
  }
  return false;
}

/* ---------- Main App ---------- */
export default function App() {
  const { state, error, isLoading } = useAppState();
  const [seeding, setSeeding] = useState(false);
  const [seeded, setSeeded] = useState(false);

  // Role and nav state
  const [role, setRole] = useState<'admin' | 'learner'>('admin');
  const [adminPage, setAdminPage] = useState<AdminPage>('dashboard');
  const [adminExtra, setAdminExtra] = useState<Record<string, string>>({});
  const [learnerPage, setLearnerPage] = useState<LearnerPage>('home');
  const [currentModId, setCurrentModId] = useState<string | null>(null);
  const [currentItemId, setCurrentItemId] = useState<string | null>(null);
  const [currentLearnerId, setCurrentLearnerId] = useState<string>('');

  // Seed on first load if empty
  useEffect(() => {
    if (!state || seeded || seeding) return;
    if (state.users.length === 0) {
      setSeeding(true);
      seedIfEmpty(state).then((didSeed) => {
        if (didSeed) {
          setSeeded(true);
          window.location.reload();
        }
        setSeeding(false);
      });
    }
    if (!currentLearnerId && state.users.length > 0) {
      const firstLearner = state.users.find((u) => u.role === 'learner');
      if (firstLearner) setCurrentLearnerId(firstLearner.id);
    }
  }, [state, seeded, seeding, currentLearnerId]);

  if (isLoading || seeding) return <Boot />;
  if (error) return <ErrorScreen message={String(error)} onRetry={() => window.location.reload()} />;
  if (!state) return <Boot />;

  const learner = state.users.find((u) => u.id === currentLearnerId) || state.users.find((u) => u.role === 'learner');
  const currentMod = currentModId ? state.modules.find((m) => m.id === currentModId) || null : null;

  function adminNav(page: AdminPage, extra: Record<string, string> = {}) {
    setAdminPage(page);
    setAdminExtra(extra);
    if (page !== 'editor') setCurrentModId(null);
    if (page === 'editor' && extra.moduleId) setCurrentModId(extra.moduleId);
  }

  function learnerNav(page: LearnerPage, modId?: string, itemId?: string) {
    setLearnerPage(page);
    if (modId !== undefined) setCurrentModId(modId);
    if (itemId !== undefined) setCurrentItemId(itemId);
  }

  function getItemNav() {
    if (!currentMod || !currentItemId) return { prev: null, next: null };
    const idx = currentMod.items.findIndex((it) => it.id === currentItemId);
    const prev = idx > 0 ? () => learnerNav('player', currentMod.id, currentMod.items[idx - 1].id) : null;
    const next = idx < currentMod.items.length - 1 ? () => learnerNav('player', currentMod.id, currentMod.items[idx + 1].id) : null;
    return { prev, next };
  }

  async function handleReset() {
    if (!confirm('¿Restablecer todos los datos al estado inicial?')) return;
    await fetch('/api/seed', { method: 'DELETE' });
    await fetch('/api/seed', { method: 'POST' });
    window.location.reload();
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
        currentLearnerId={currentLearnerId}
        onSwitchLearner={(id) => { setCurrentLearnerId(id); learnerNav('home'); }}
        onSwitchRole={(r) => { setRole(r); if (r === 'learner') learnerNav('home'); else adminNav('dashboard'); }}
      />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <TopBar role={role} adminPage={adminPage} learnerPage={learnerPage} modTitle={topModTitle} onReset={handleReset} />
        <main style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
          {role === 'admin' && (
            <>
              {adminPage === 'dashboard' && <AdminDashboard state={state} onNav={adminNavStr} />}
              {adminPage === 'users' && <UsersPage state={state} initialUserId={adminExtra.userId} onNav={adminNavStr} />}
              {adminPage === 'modules' && <ModulesList state={state} onNav={adminNavStr} />}
              {adminPage === 'editor' && currentModId && <AdminModuleEditor state={state} moduleId={currentModId} onBack={() => adminNav('modules')} />}
              {adminPage === 'grade' && <GradingPage state={state} />}
              {adminPage === 'reports' && <ReportsPage state={state} />}
            </>
          )}
          {role === 'learner' && learner && (
            <>
              {learnerPage === 'home' && (
                <LearnerHome state={state} learner={learner} onOpenModule={(modId) => { setCurrentModId(modId); setLearnerPage('module-landing'); }} />
              )}
              {learnerPage === 'module-landing' && currentMod && (
                <LearnerModuleLanding state={state} learner={learner} mod={currentMod}
                  onStart={(itemId) => learnerNav('player', currentMod.id, itemId)}
                  onBack={() => learnerNav('home')} />
              )}
              {learnerPage === 'player' && currentMod && currentItemId && (
                <LearnerPlayer state={state} learner={learner} mod={currentMod} itemId={currentItemId}
                  onPrev={prev} onNext={next}
                  onBack={() => learnerNav('module-landing', currentMod.id)} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
