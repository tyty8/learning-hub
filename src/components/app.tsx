'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Icon, Button, Avatar, Modal, Segmented, AppSkeleton, Tooltip, Kbd, Badge } from '@/components/ui';
import { AdminDashboard, UsersPage, ModulesList, SettingsPage } from '@/components/admin';
import { GradingPage } from '@/components/grading';
import { AdminModuleEditor } from '@/components/editor';
import { LearnerHome, LearnerModuleLanding, LearnerPlayer } from '@/components/learner';
import { ReportsPage } from '@/components/reports';
import { NotificationsBell } from '@/components/notifications';
import { GuidedTour, useFirstRunTour } from '@/components/tour';
import { useAppState, LC } from '@/lib/store';
import { applyTheme, getTheme, setTheme, resolvedTheme } from '@/lib/prefs';
import type { AppState, User, Module } from '@/types';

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

/* ---------- theme hook ---------- */
function useResolvedTheme(): 'light' | 'dark' {
  const [t, setT] = useState<'light' | 'dark'>('light');
  useEffect(() => {
    setT(resolvedTheme());
    const onChange = () => setT(resolvedTheme());
    window.addEventListener('lc-theme', onChange);
    // follow OS changes while the preference is "system"
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onMq = () => { if (getTheme() === 'system') applyTheme(); };
    mq?.addEventListener?.('change', onMq);
    return () => { window.removeEventListener('lc-theme', onChange); mq?.removeEventListener?.('change', onMq); };
  }, []);
  return t;
}

/* ---------- Sidebar ---------- */
function Sidebar({ role, adminPage, learnerPage, onAdminNav, onLearnerNav, state, currentLearnerId, onSwitchLearner, onSwitchRole, onOpenPalette }: {
  role: 'admin' | 'learner';
  adminPage: AdminPage;
  learnerPage: LearnerPage;
  onAdminNav: (page: AdminPage) => void;
  onLearnerNav: (page: LearnerPage) => void;
  state: AppState;
  currentLearnerId: string;
  onSwitchLearner: (id: string) => void;
  onSwitchRole: (role: 'admin' | 'learner') => void;
  onOpenPalette: () => void;
}) {
  const learner = state.users.find((u) => u.id === currentLearnerId) || state.users.find((u) => u.role === 'learner');
  const pendingGrades = Object.values(state.results || {}).flatMap((items) => Object.values(items)).filter((r) => r.grade == null && r.kind !== 'mc' && !r.archived && !r.returned).length;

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

      {/* Global search */}
      <div style={{ padding: '10px 12px 0' }}>
        <button onClick={onOpenPalette} title="Buscar en toda la app (Ctrl+K)"
          style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--ink-3)', fontSize: 13, cursor: 'pointer' }}>
          <Icon name="search" size={14} />
          <span style={{ flex: 1, textAlign: 'left' }}>Buscar…</span>
          <Kbd>Ctrl K</Kbd>
        </button>
      </div>

      {/* Role / view switch — visually separated because it changes the whole app context */}
      <div style={{ padding: '12px 12px', borderBottom: '1px solid var(--border)' }} data-tour="role-toggle">
        <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--ink-3)', letterSpacing: '.09em', textTransform: 'uppercase', marginBottom: 6, paddingLeft: 2 }}>Vista</div>
        <Segmented value={role} onChange={(v) => onSwitchRole(v as 'admin' | 'learner')} options={[{ value: 'admin', label: 'Admin' }, { value: 'learner', label: 'Estudiante' }]} size="sm" />
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '10px 10px', display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto' }} data-tour="nav">
        {role === 'admin' ? (
          ADMIN_NAV.map((item) => {
            const active = adminPage === item.key || (adminPage === 'editor' && item.key === 'modules');
            return (
              <button key={item.key} onClick={() => onAdminNav(item.key)} title={item.label} data-tour={item.key === 'grade' ? 'grade-nav' : undefined} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 9, border: 'none', background: active ? 'var(--accent-soft)' : 'transparent', color: active ? 'var(--accent)' : 'var(--ink-2)', fontSize: 14, fontWeight: 600, cursor: 'pointer', textAlign: 'left', position: 'relative' }}>
                <Icon name={item.icon} size={17} />
                {item.label}
                {item.key === 'grade' && pendingGrades > 0 && (
                  <Tooltip label={`${pendingGrades} ${pendingGrades === 1 ? 'entrega pendiente' : 'entregas pendientes'} de revisión`} side="right">
                    <span style={{ marginLeft: 'auto', minWidth: 20, height: 20, borderRadius: 99, background: 'var(--bad)', color: '#fff', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 5px' }}>{pendingGrades}</span>
                  </Tooltip>
                )}
              </button>
            );
          })
        ) : (
          <button onClick={() => onLearnerNav('home')} title="Mis módulos" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 9, border: 'none', background: learnerPage === 'home' ? 'var(--accent-soft)' : 'transparent', color: learnerPage === 'home' ? 'var(--accent)' : 'var(--ink-2)', fontSize: 14, fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>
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
      <button onClick={() => setOpen(true)} title="Cambiar de estudiante" style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 9, padding: '8px 10px', borderRadius: 9, border: '1px solid var(--accent-border)', background: 'var(--accent-soft-2)', cursor: 'pointer', textAlign: 'left' }}>
        <Avatar user={current} size={28} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase' }}>Viendo como</div>
          <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{current.name}</div>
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
function TopBar({ role, adminPage, learnerPage, currentMod, learner, onCrumbHome, onReset, resetting, onExitLearnerView, children }: {
  role: 'admin' | 'learner';
  adminPage: AdminPage;
  learnerPage: LearnerPage;
  currentMod?: Module | null;
  learner?: User;
  onCrumbHome: () => void;
  onReset: () => void;
  resetting: boolean;
  onExitLearnerView: () => void;
  children?: React.ReactNode;
}) {
  const theme = useResolvedTheme();
  const titles: Record<string, string> = {
    dashboard: 'Dashboard', users: 'Estudiantes', modules: 'Módulos', grade: 'Calificaciones',
    reports: 'Informes', settings: 'Ajustes', home: 'Mis módulos',
  };
  const key = role === 'admin' ? adminPage : learnerPage;
  // Deep pages get a breadcrumb back to their list instead of a bare title
  const deep = (role === 'admin' && adminPage === 'editor') || (role === 'learner' && learnerPage !== 'home');
  const rootLabel = role === 'admin' ? 'Módulos' : 'Mis módulos';

  return (
    <div style={{ height: 56, display: 'flex', alignItems: 'center', gap: 6, paddingInline: 24, borderBottom: '1px solid var(--border)', background: 'var(--surface)', flex: 'none' }}>
      {deep && currentMod ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, fontSize: 14.5 }}>
          <button onClick={onCrumbHome} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', fontSize: 14.5, fontWeight: 600, cursor: 'pointer', padding: '4px 2px' }}>{rootLabel}</button>
          <Icon name="chevR" size={14} style={{ color: 'var(--ink-faint)', flex: 'none' }} />
          <span style={{ fontWeight: 800, letterSpacing: '-.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {currentMod.emoji || '📘'} {currentMod.title}
          </span>
          {role === 'admin' && adminPage === 'editor' && <Badge tone={currentMod.published ? 'good' : 'warn'}>{currentMod.published ? 'Publicado' : 'Borrador'}</Badge>}
        </div>
      ) : (
        <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: '-.02em', flex: 1 }}>{titles[key] || ''}</div>
      )}

      {role === 'learner' && learner && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 6px 5px 12px', borderRadius: 99, background: 'var(--warn-soft)', border: '1px solid var(--warn)', marginRight: 6 }}>
          <Icon name="eye" size={14} style={{ color: 'var(--warn)' }} />
          <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--warn)', whiteSpace: 'nowrap' }}>Viendo como: {learner.name}</span>
          <button onClick={onExitLearnerView} title="Volver a la vista de administrador" style={{ border: 'none', background: 'var(--surface)', color: 'var(--ink-2)', fontSize: 11.5, fontWeight: 700, padding: '3px 9px', borderRadius: 99, cursor: 'pointer' }}>
            Salir
          </button>
        </div>
      )}

      {children}

      <Tooltip label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} side="bottom">
        <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', cursor: 'pointer', padding: 8, borderRadius: 9 }}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
        </button>
      </Tooltip>
      <Tooltip label="Restablecer datos de demo" side="bottom">
        <button onClick={onReset} disabled={resetting} data-tour="reset-demo" style={{ border: 'none', background: 'none', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer', padding: '6px 10px', borderRadius: 7, opacity: resetting ? 0.6 : 1 }}>
          <Icon name="refresh" size={15} />{resetting ? 'Reiniciando…' : 'Demo'}
        </button>
      </Tooltip>
      <Tooltip label="Cerrar sesión" side="bottom">
        <button onClick={() => LC.logout()} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer', padding: '6px 10px', borderRadius: 7 }}>
          <Icon name="x" size={15} />Salir
        </button>
      </Tooltip>
    </div>
  );
}

/* ---------- Command palette (Ctrl+K) ---------- */
interface PaletteItem {
  id: string;
  group: string;
  icon: string;
  title: string;
  sub?: string;
  run: () => void;
}

function CommandPalette({ state, role, learnerId, onClose, adminNav, learnerNav, onSwitchRole }: {
  state: AppState;
  role: 'admin' | 'learner';
  learnerId: string;
  onClose: () => void;
  adminNav: (page: AdminPage, extra?: Record<string, string>) => void;
  learnerNav: (page: LearnerPage, modId?: string, itemId?: string) => void;
  onSwitchRole: (r: 'admin' | 'learner') => void;
}) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const items = useMemo<PaletteItem[]>(() => {
    const out: PaletteItem[] = [];
    if (role === 'admin') {
      ADMIN_NAV.forEach((p) => out.push({ id: 'pg:' + p.key, group: 'Páginas', icon: p.icon, title: p.label, run: () => adminNav(p.key) }));
      out.push({ id: 'pg:learner', group: 'Páginas', icon: 'eye', title: 'Vista de estudiante', run: () => onSwitchRole('learner') });
      state.users.forEach((u) => out.push({
        id: 'u:' + u.id, group: 'Personas', icon: 'users', title: u.name, sub: u.title || u.email || u.role,
        run: () => adminNav('users', { userId: u.id }),
      }));
      state.modules.forEach((m) => {
        out.push({ id: 'm:' + m.id, group: 'Módulos', icon: 'modules', title: `${m.emoji || '📘'} ${m.title}`, sub: `${m.items.length} elementos`, run: () => adminNav('editor', { moduleId: m.id }) });
        m.items.forEach((it) => out.push({
          id: 'i:' + it.id, group: 'Elementos', icon: it.type === 'lesson' ? 'book' : 'grade', title: it.title || 'Sin título', sub: m.title,
          run: () => adminNav('editor', { moduleId: m.id, itemId: it.id }),
        }));
      });
    } else {
      const learner = state.users.find((u) => u.id === learnerId);
      out.push({ id: 'pg:home', group: 'Páginas', icon: 'book', title: 'Mis módulos', run: () => learnerNav('home', '', '') });
      out.push({ id: 'pg:admin', group: 'Páginas', icon: 'dashboard', title: 'Vista de administrador', run: () => onSwitchRole('admin') });
      state.modules.filter((m) => m.published && !m.archived && learner?.assignedModules?.includes(m.id)).forEach((m) => {
        out.push({ id: 'm:' + m.id, group: 'Módulos', icon: 'modules', title: `${m.emoji || '📘'} ${m.title}`, run: () => learnerNav('module-landing', m.id) });
        m.items.forEach((it) => out.push({ id: 'i:' + it.id, group: 'Elementos', icon: it.type === 'lesson' ? 'book' : 'grade', title: it.title || 'Sin título', sub: m.title, run: () => learnerNav('player', m.id, it.id) }));
      });
    }
    return out;
  }, [state, role, learnerId, adminNav, learnerNav, onSwitchRole]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const match = needle
      ? items.filter((it) => it.title.toLowerCase().includes(needle) || it.sub?.toLowerCase().includes(needle))
      : items.filter((it) => it.group === 'Páginas');
    // Keep result groups together and capped so the list stays scannable
    const byGroup: Record<string, PaletteItem[]> = {};
    match.forEach((it) => { (byGroup[it.group] ||= []).push(it); });
    return Object.entries(byGroup).flatMap(([, arr]) => arr.slice(0, 6));
  }, [q, items]);

  useEffect(() => { setSel(0); }, [q]);

  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, shown.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    if (e.key === 'Enter' && shown[sel]) { onClose(); shown[sel].run(); }
    if (e.key === 'Escape') onClose();
  }

  useEffect(() => {
    listRef.current?.children[sel]?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  let lastGroup = '';
  return (
    <div onMouseDown={onClose} style={{ position: 'fixed', inset: 0, zIndex: 450, background: 'rgba(18,24,38,.42)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: '12vh' }}>
      <div onMouseDown={(e) => e.stopPropagation()} style={{ width: 560, maxWidth: 'calc(100% - 40px)', background: 'var(--surface)', borderRadius: 16, boxShadow: 'var(--sh-3)', overflow: 'hidden', animation: 'pop .15s ease' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
          <Icon name="search" size={17} style={{ color: 'var(--ink-3)' }} />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
            placeholder={role === 'admin' ? 'Buscar páginas, estudiantes, módulos, elementos…' : 'Buscar módulos y lecciones…'}
            style={{ flex: 1, border: 'none', outline: 'none', background: 'none', fontSize: 15.5, color: 'var(--ink)', fontFamily: 'inherit' }} />
          <Kbd>Esc</Kbd>
        </div>
        <div ref={listRef} style={{ maxHeight: 380, overflowY: 'auto', padding: 6 }}>
          {shown.map((it, i) => {
            const header = it.group !== lastGroup ? it.group : null;
            lastGroup = it.group;
            return (
              <React.Fragment key={it.id}>
                {header && <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--ink-3)', letterSpacing: '.07em', textTransform: 'uppercase', padding: '10px 12px 4px' }}>{header}</div>}
                <button onMouseEnter={() => setSel(i)} onClick={() => { onClose(); it.run(); }}
                  style={{ display: 'flex', alignItems: 'center', gap: 11, width: '100%', textAlign: 'left', padding: '9px 12px', border: 'none', borderRadius: 9, background: i === sel ? 'var(--accent-soft)' : 'none', color: i === sel ? 'var(--accent)' : 'var(--ink)', cursor: 'pointer' }}>
                  <Icon name={it.icon} size={16} style={{ color: i === sel ? 'var(--accent)' : 'var(--ink-3)' }} />
                  <span style={{ fontSize: 14, fontWeight: 600, flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.title}</span>
                  {it.sub && <span style={{ fontSize: 12, color: 'var(--ink-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 180 }}>{it.sub}</span>}
                </button>
              </React.Fragment>
            );
          })}
          {shown.length === 0 && <div style={{ padding: '28px 0', textAlign: 'center', color: 'var(--ink-3)', fontSize: 14 }}>Sin resultados para «{q}»</div>}
        </div>
        <div style={{ display: 'flex', gap: 14, padding: '9px 16px', borderTop: '1px solid var(--border)', fontSize: 12, color: 'var(--ink-3)', alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}><Kbd>↑</Kbd><Kbd>↓</Kbd> navegar</span>
          <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}><Kbd>↵</Kbd> abrir</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Keyboard shortcuts help ---------- */
function ShortcutsModal({ onClose }: { onClose: () => void }) {
  const rows: Array<[React.ReactNode, string]> = [
    [<span key="k" style={{ display: 'inline-flex', gap: 4 }}><Kbd>Ctrl</Kbd><Kbd>K</Kbd></span>, 'Buscar en toda la app'],
    [<span key="gd" style={{ display: 'inline-flex', gap: 4 }}><Kbd>G</Kbd><Kbd>D</Kbd></span>, 'Ir al Dashboard'],
    [<span key="ge" style={{ display: 'inline-flex', gap: 4 }}><Kbd>G</Kbd><Kbd>E</Kbd></span>, 'Ir a Estudiantes'],
    [<span key="gm" style={{ display: 'inline-flex', gap: 4 }}><Kbd>G</Kbd><Kbd>M</Kbd></span>, 'Ir a Módulos'],
    [<span key="gc" style={{ display: 'inline-flex', gap: 4 }}><Kbd>G</Kbd><Kbd>C</Kbd></span>, 'Ir a Calificaciones'],
    [<span key="gi" style={{ display: 'inline-flex', gap: 4 }}><Kbd>G</Kbd><Kbd>I</Kbd></span>, 'Ir a Informes'],
    [<span key="ga" style={{ display: 'inline-flex', gap: 4 }}><Kbd>G</Kbd><Kbd>A</Kbd></span>, 'Ir a Ajustes'],
    [<span key="arr" style={{ display: 'inline-flex', gap: 4 }}><Kbd>←</Kbd><Kbd>→</Kbd></span>, 'Elemento anterior / siguiente (reproductor)'],
    [<span key="num" style={{ display: 'inline-flex', gap: 4 }}><Kbd>1</Kbd>–<Kbd>9</Kbd></span>, 'Elegir opción en un test (reproductor)'],
    [<span key="ce" style={{ display: 'inline-flex', gap: 4 }}><Kbd>Ctrl</Kbd><Kbd>↵</Kbd></span>, 'Guardar y avanzar (calificar en serie)'],
    [<Kbd key="q">?</Kbd>, 'Mostrar esta ayuda'],
  ];
  return (
    <Modal open onClose={onClose} title="Atajos de teclado" width={440}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {rows.map(([keys, label], i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 4px', borderBottom: i < rows.length - 1 ? '1px solid var(--border)' : 'none' }}>
            <span style={{ fontSize: 14, color: 'var(--ink-2)' }}>{label}</span>
            {keys}
          </div>
        ))}
      </div>
    </Modal>
  );
}

/* ---------- Main App ---------- */
export default function App({ initialState }: { initialState?: AppState | null }) {
  const { state, error, isLoading } = useAppState(initialState);

  const [nav, setNav] = useState<Nav>(DEFAULT_NAV);
  const [resetting, setResetting] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const gPending = useRef(0);
  const tour = useFirstRunTour(nav.role);

  // Restore navigation from the URL on first mount, and on back/forward
  useEffect(() => {
    setNav(navFromUrl());
    const onPop = () => setNav(navFromUrl());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Apply the persisted theme on mount (the head script already set data-theme; this wires events)
  useEffect(() => { applyTheme(); }, []);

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

  const adminNavCb = useCallback((page: AdminPage, extra: Record<string, string> = {}) => {
    navigate({
      adminPage: page,
      role: 'admin',
      extra,
      modId: page === 'editor' ? (extra.moduleId ?? null) : null,
    });
  }, [navigate]);

  const learnerNavCb = useCallback((page: LearnerPage, modId?: string, itemId?: string) => {
    const patch: Partial<Nav> = { role: 'learner', learnerPage: page };
    if (modId !== undefined) patch.modId = modId || null;
    if (itemId !== undefined) patch.itemId = itemId || null;
    navigate(patch);
  }, [navigate]);

  const switchRole = useCallback((r: 'admin' | 'learner') => {
    navigate(r === 'learner' ? { role: r, learnerPage: 'home', modId: null, itemId: null } : { role: r, adminPage: 'dashboard', modId: null, itemId: null });
  }, [navigate]);

  // Global keyboard shortcuts: Ctrl+K, "g" sequences, "?"
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '?') { setShortcutsOpen((o) => !o); return; }
      if (e.key.toLowerCase() === 'g') { gPending.current = Date.now(); return; }
      if (gPending.current && Date.now() - gPending.current < 1500) {
        const map: Record<string, AdminPage> = { d: 'dashboard', e: 'users', u: 'users', m: 'modules', c: 'grade', i: 'reports', a: 'settings' };
        const page = map[e.key.toLowerCase()];
        if (page) {
          e.preventDefault();
          gPending.current = 0;
          navigate({ role: 'admin', adminPage: page, modId: null, itemId: null });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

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
        onSwitchRole={switchRole}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <TopBar
          role={role} adminPage={adminPage} learnerPage={learnerPage}
          currentMod={currentMod} learner={role === 'learner' ? learner : undefined}
          onCrumbHome={() => role === 'admin' ? adminNav('modules') : learnerNav('home', '', '')}
          onReset={handleReset} resetting={resetting}
          onExitLearnerView={() => switchRole('admin')}
        >
          <NotificationsBell state={state} role={role} learner={learner} onOpenItem={openFromNotification} />
        </TopBar>
        <main style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
          {role === 'admin' && (
            <>
              {adminPage === 'dashboard' && <AdminDashboard state={state} onNav={adminNavStr} />}
              {adminPage === 'users' && <UsersPage state={state} initialUserId={nav.extra.userId} onNav={adminNavStr} />}
              {adminPage === 'modules' && <ModulesList state={state} onNav={adminNavStr} onPreviewModule={(modId) => navigate({ role: 'learner', learnerPage: 'module-landing', modId, itemId: null })} />}
              {adminPage === 'editor' && nav.modId && (
                <AdminModuleEditor
                  state={state}
                  moduleId={nav.modId}
                  initialItemId={nav.extra.itemId}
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
                  onJump={(itemId) => learnerNav('player', currentMod.id, itemId)}
                  onBack={() => learnerNav('module-landing', currentMod.id, '')} />
              )}
            </>
          )}
        </main>
      </div>

      {paletteOpen && (
        <CommandPalette
          state={state} role={role} learnerId={nav.learnerId}
          onClose={() => setPaletteOpen(false)}
          adminNav={adminNavCb} learnerNav={learnerNavCb} onSwitchRole={switchRole}
        />
      )}
      {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}

      {tour.show && <GuidedTour role={role} onDone={tour.hide} />}
    </div>
  );
}
