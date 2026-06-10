'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, Button, Card, Badge, Avatar, ProgressBar, Input, Field, Modal, SearchInput, Segmented, SectionTitle, EmptyState, relTime, Tooltip, Menu, Select, Sparkline } from './ui';
import type { AppState, User, Module } from '@/types';
import { LC, moduleProgress } from '@/lib/store';
import { learnerStats, pendingSubmissions, dueInfo, activityFeed, atRiskLearners, upcomingDue, lastActivityTs } from '@/lib/analytics';
import { setTourDone, getTheme, setTheme, type ThemePref, getReportSnapshots, recordReportSnapshot } from '@/lib/prefs';

const USER_COLORS = ['#1f6feb', '#7c3aed', '#db2777', '#d97706', '#059669', '#0891b2', '#dc2626', '#64748b', '#0e7490', '#be123c'];

/* ---------- SettingsPage ---------- */
export function SettingsPage() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errMsg, setErrMsg] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [theme, setThemeState] = useState<ThemePref>('system');

  useEffect(() => { setThemeState(getTheme()); }, []);

  function pickTheme(t: ThemePref) {
    setTheme(t);
    setThemeState(t);
  }

  async function handleReseed() {
    setConfirmOpen(false);
    setConfirmText('');
    setStatus('loading');
    setErrMsg('');
    try {
      await LC.factoryReset();
      setStatus('success');
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : 'Error desconocido');
      setStatus('error');
    }
  }

  return (
    <div style={{ maxWidth: 640 }}>
      <SectionTitle title="Configuración" />

      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 42, height: 42, borderRadius: 11, background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
            <Icon name="moon" size={20} style={{ color: 'var(--ink-3)' }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 5 }}>Apariencia</div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>
              Elige entre tema claro, oscuro o seguir la preferencia del sistema.
            </div>
          </div>
          <Segmented value={theme} onChange={(v) => pickTheme(v as ThemePref)} options={[
            { value: 'light', label: 'Claro', icon: 'sun' },
            { value: 'dark', label: 'Oscuro', icon: 'moon' },
            { value: 'system', label: 'Sistema' },
          ]} size="sm" />
        </div>
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 20 }}>
          <div style={{ width: 42, height: 42, borderRadius: 11, background: 'var(--bad-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
            <Icon name="refresh" size={20} style={{ color: 'var(--bad)' }} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 5 }}>Reiniciar datos de demo</div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>
              Borra toda la base de datos y la recarga con los datos de ejemplo completos: 4 módulos, 8 usuarios, progreso variado y entregas de muestra. Útil para restablecer la app antes de una demostración.
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Button kind="danger" icon="refresh" onClick={() => setConfirmOpen(true)} disabled={status === 'loading'}>
            {status === 'loading' ? 'Reiniciando…' : 'Reiniciar base de datos'}
          </Button>
          {status === 'success' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--good)', fontSize: 13.5, fontWeight: 600 }}>
              <Icon name="checkCircle" size={16} /> Datos restaurados correctamente
            </div>
          )}
          {status === 'error' && (
            <div style={{ fontSize: 13.5, color: 'var(--bad)' }}>{errMsg}</div>
          )}
        </div>
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
          <div style={{ width: 42, height: 42, borderRadius: 11, background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
            <Icon name="sparkle" size={20} style={{ color: 'var(--ink-3)' }} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 5 }}>Datos de demo incluidos</div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>
              <strong>5 módulos</strong>: Bienvenida, Políticas, Beneficios, Tecnología y seguridad digital, y un borrador de Trabajo híbrido.<br />
              <strong>8 usuarios</strong>: 1 administradora (Dana) y 7 estudiantes con distintos niveles de progreso y fechas límite variadas.<br />
              <strong>Entregas variadas</strong>: tests MC aprobados y suspendidos, respuestas abiertas pendientes y calificadas con comentarios, y archivos subidos.
            </div>
          </div>
        </div>
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 42, height: 42, borderRadius: 11, background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
            <Icon name="eye" size={20} style={{ color: 'var(--accent)' }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 5 }}>Tour guiado</div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>
              Vuelve a mostrar el recorrido de bienvenida en ambas vistas la próxima vez que las abras.
            </div>
          </div>
          <Button kind="secondary" onClick={() => { setTourDone('admin', false); setTourDone('learner', false); window.location.reload(); }}>
            Reiniciar tour
          </Button>
        </div>
      </Card>

      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 42, height: 42, borderRadius: 11, background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flex: 'none' }}>🎓</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 5 }}>Acerca de</div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>
              Centro de Aprendizaje Northwind — aplicación de demostración construida con Next.js 15.<br />
              Atajos de teclado: pulsa <strong>?</strong> en cualquier pantalla. Búsqueda global: <strong>Ctrl+K</strong>.
            </div>
          </div>
        </div>
      </Card>

      <Modal open={confirmOpen} onClose={() => { setConfirmOpen(false); setConfirmText(''); }} title="Reiniciar base de datos" width={460}
        footer={
          <>
            <Button kind="ghost" onClick={() => { setConfirmOpen(false); setConfirmText(''); }}>Cancelar</Button>
            <Button kind="danger" disabled={confirmText.trim().toUpperCase() !== 'RESET'} onClick={handleReseed}>Reiniciar todo</Button>
          </>
        }>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6 }}>
            Se borrarán <strong>todos</strong> los usuarios, módulos, progreso y entregas actuales y se recargarán los datos de demo.
            Esta acción no se puede deshacer.
          </div>
          <Field label="Escribe RESET para confirmar">
            <Input value={confirmText} onChange={setConfirmText} placeholder="RESET" autoFocus />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

/* ---------- StatCard ---------- */
function StatCard({ label, value, sub, icon, tone = 'neutral', onClick, extra }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon?: string; tone?: 'accent' | 'good' | 'warn' | 'neutral'; onClick?: () => void; extra?: React.ReactNode }) {
  const colors = { accent: 'var(--accent)', good: 'var(--good)', warn: 'var(--warn)', neutral: 'var(--ink-3)' };
  return (
    <Card style={{ flex: 1, minWidth: 140 }} hover={!!onClick} onClick={onClick}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        {icon && <div style={{ width: 34, height: 34, borderRadius: 9, background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors[tone] }}><Icon name={icon} size={17} /></div>}
        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-3)', letterSpacing: '.02em', textTransform: 'uppercase' }}>{label}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-.03em', color: colors[tone] === 'var(--ink-3)' ? 'var(--ink)' : colors[tone] }}>{value}</div>
        {extra}
      </div>
      {sub && <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 3 }}>{sub}</div>}
    </Card>
  );
}

/* ---------- AdminDashboard ---------- */
export function AdminDashboard({ state, onNav }: { state: AppState; onNav: (page: string, extra?: Record<string, string>) => void }) {
  const learners = state.users.filter((u) => u.role === 'learner');
  const pending = pendingSubmissions(state);
  const avgPct = learners.length ? Math.round(learners.reduce((acc, u) => acc + learnerStats(state, u.id).pct, 0) / learners.length) : 0;
  const activeModules = state.modules.filter((m) => !m.archived);
  const feed = useMemo(() => activityFeed(state, 8), [state]);
  const risk = useMemo(() => atRiskLearners(state), [state]);
  const due = useMemo(() => upcomingDue(state, 7), [state]);

  // Record a daily snapshot so the average-progress tile can show a trend over time.
  // Read snapshots only in the effect: localStorage is unavailable during SSR.
  const [snaps, setSnaps] = useState<number[]>([]);
  useEffect(() => {
    recordReportSnapshot(avgPct);
    setSnaps(getReportSnapshots().map((s) => s.pct));
  }, [avgPct]);
  const weekAgo = snaps.slice(0, -1).slice(-7)[0];
  const delta = weekAgo != null ? avgPct - weekAgo : null;

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <SectionTitle kicker="Panel de Control" title="Dashboard Admin" />

      <div style={{ display: 'flex', gap: 14, marginBottom: 24, flexWrap: 'wrap' }}>
        <StatCard label="Estudiantes" value={learners.length} icon="users" onClick={() => onNav('users')} />
        <StatCard label="Módulos activos" value={activeModules.length} icon="modules" onClick={() => onNav('modules')} />
        <StatCard label="Progreso promedio" value={avgPct + '%'} icon="chart" tone="accent" onClick={() => onNav('reports')}
          sub={delta != null && delta !== 0 ? `${delta > 0 ? '+' : ''}${delta} pts esta semana` : undefined}
          extra={snaps.length >= 2 ? <Sparkline values={snaps.slice(-14)} /> : undefined} />
        <StatCard label="Entregas pendientes" value={pending.length === 0 ? '🎉' : pending.length} icon="grade"
          tone={pending.length > 0 ? 'warn' : 'good'}
          sub={pending.length === 0 ? 'Sin entregas pendientes' : 'Esperando revisión'}
          onClick={() => onNav('grade')} />
      </div>

      {pending.length > 0 && (
        <Card style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Entregas pendientes</h2>
            <Button kind="secondary" size="sm" onClick={() => onNav('grade')}>Ver todas</Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pending.slice(0, 5).map(({ result, user, item, module: mod }) => (
              <div key={result.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', background: 'var(--surface-2)', borderRadius: 10, border: '1px solid var(--border)' }}>
                <Avatar user={user} size={34} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{user.name}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{mod.title} › {item.title}</div>
                </div>
                <Badge tone="warn">{result.kind === 'open' ? 'Abierta' : 'Archivo'}</Badge>
                <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{relTime(result.submittedAt)}</div>
                <Button kind="soft" size="sm" onClick={() => onNav('grade', { highlight: result.id })}>Calificar</Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 24 }}>
        {/* Activity feed */}
        <Card>
          <h2 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 700 }}>Actividad reciente</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {feed.map((ev) => (
              <div key={ev.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '7px 4px' }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', marginTop: 6, flex: 'none', background: ev.type === 'grade' ? 'var(--good)' : ev.type === 'return' ? 'var(--bad)' : 'var(--accent)' }} />
                <div style={{ fontSize: 13, lineHeight: 1.45, color: 'var(--ink-2)', minWidth: 0 }}>
                  <strong style={{ color: 'var(--ink)' }}>{ev.user.name}</strong>{' '}
                  {ev.type === 'submit' ? 'entregó' : ev.type === 'grade' ? 'recibió calificación en' : 'recibió devolución de'}{' '}
                  «{ev.item.title}»
                  <span style={{ color: 'var(--ink-3)' }}> · {ev.module.title} · {relTime(ev.ts)}</span>
                </div>
              </div>
            ))}
            {feed.length === 0 && <div style={{ fontSize: 13.5, color: 'var(--ink-3)', padding: '14px 0' }}>Aún no hay actividad. Las entregas y calificaciones aparecerán aquí.</div>}
          </div>
        </Card>

        {/* At-risk learners */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Estudiantes en riesgo</h2>
            {risk.length > 0 && <Badge tone="bad">{risk.length}</Badge>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {risk.slice(0, 5).map(({ user, overdue, inactiveDays }) => (
              <div key={user.id} onClick={() => onNav('users', { userId: user.id })} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '8px 10px', borderRadius: 9, background: 'var(--surface-2)' }}>
                <Avatar user={user} size={30} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{user.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {overdue.length > 0
                      ? `${overdue.length} ${overdue.length === 1 ? 'módulo vencido' : 'módulos vencidos'}`
                      : inactiveDays === null ? 'Sin actividad registrada' : `Sin actividad hace ${inactiveDays} d`}
                  </div>
                </div>
                {overdue.length > 0 ? <Badge tone="bad" icon="alert">Vencido</Badge> : <Badge tone="warn" icon="clock">Inactivo</Badge>}
              </div>
            ))}
            {risk.length === 0 && (
              <div style={{ fontSize: 13.5, color: 'var(--ink-3)', padding: '14px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Icon name="checkCircle" size={16} style={{ color: 'var(--good)' }} /> Nadie en riesgo: sin vencimientos ni inactividad
              </div>
            )}
          </div>
        </Card>
      </div>

      {due.length > 0 && (
        <Card style={{ marginBottom: 24 }}>
          <h2 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 700 }}>Fechas límite esta semana</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {due.slice(0, 6).map(({ user, mod, dueAt }) => {
              const info = dueInfo(dueAt);
              return (
                <div key={user.id + mod.id} onClick={() => onNav('users', { userId: user.id })} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 9, background: 'var(--surface-2)', cursor: 'pointer' }}>
                  <Avatar user={user} size={28} />
                  <div style={{ fontSize: 13.5, fontWeight: 600, flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {user.name} <span style={{ color: 'var(--ink-3)', fontWeight: 500 }}>· {mod.emoji || '📘'} {mod.title}</span>
                  </div>
                  <div style={{ width: 120 }}><ProgressBar pct={moduleProgress(state, user.id, mod.id).pct} h={5} /></div>
                  {info && <Badge tone={info.tone === 'good' ? 'neutral' : info.tone} icon="calendar">{info.label}</Badge>}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 24 }}>
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Estudiantes</h2>
            <Button kind="secondary" size="sm" onClick={() => onNav('users')}>Ver todos</Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {learners.slice(0, 5).map((u) => {
              const { pct } = learnerStats(state, u.id);
              return (
                <div key={u.id} onClick={() => onNav('users', { userId: u.id })} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '8px 10px', borderRadius: 9, background: 'var(--surface-2)' }}>
                  <Avatar user={u} size={30} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.name}</div>
                    <ProgressBar pct={pct} h={5} />
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-3)', width: 34, textAlign: 'right', fontWeight: 600 }}>{pct}%</div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Módulos</h2>
            <Button kind="secondary" size="sm" onClick={() => onNav('modules')}>Ver todos</Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {activeModules.slice(0, 5).map((mod) => {
              const enrolled = state.users.filter((u) => u.assignedModules?.includes(mod.id)).length;
              return (
                <div key={mod.id} onClick={() => onNav('editor', { moduleId: mod.id })} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '8px 10px', borderRadius: 9, background: 'var(--surface-2)' }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: mod.color || 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flex: 'none' }}>{mod.emoji || '📘'}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{mod.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{mod.items.length} elementos · {enrolled} inscritos</div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ---------- UsersPage ---------- */
type UserSort = 'name' | 'progress' | 'activity';
type UserFilter = 'all' | 'learners' | 'admins' | 'overdue' | 'notstarted';

export function UsersPage({ state, initialUserId, onNav }: { state: AppState; initialUserId?: string; onNav: (page: string, extra?: Record<string, string>) => void }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<UserSort>('name');
  const [filter, setFilter] = useState<UserFilter>('all');
  const [selectedId, setSelectedId] = useState(initialUserId || '');
  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addRole, setAddRole] = useState<'learner' | 'admin'>('learner');
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkSel, setBulkSel] = useState<Set<string>>(new Set());
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    let list = state.users.filter((u) =>
      !search || u.name.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase())
    );
    if (filter === 'learners') list = list.filter((u) => u.role === 'learner');
    if (filter === 'admins') list = list.filter((u) => u.role === 'admin');
    if (filter === 'overdue') list = list.filter((u) => u.role === 'learner' && Object.entries(u.dueDates || {}).some(([modId, due]) => due < Date.now() && moduleProgress(state, u.id, modId).pct < 100));
    if (filter === 'notstarted') list = list.filter((u) => u.role === 'learner' && learnerStats(state, u.id).pct === 0);
    const sorted = [...list];
    if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    if (sort === 'progress') sorted.sort((a, b) => learnerStats(state, b.id).pct - learnerStats(state, a.id).pct);
    if (sort === 'activity') sorted.sort((a, b) => (lastActivityTs(state, b.id) || 0) - (lastActivityTs(state, a.id) || 0));
    return sorted;
  }, [state, search, sort, filter]);

  const selectedUser = state.users.find((u) => u.id === selectedId);

  async function handleAdd() {
    if (!addName.trim()) return;
    await LC.addUser({ name: addName.trim(), email: addEmail.trim() });
    setAddOpen(false); setAddName(''); setAddEmail('');
  }

  function toggleBulk(id: string) {
    const next = new Set(bulkSel);
    if (next.has(id)) next.delete(id); else next.add(id);
    setBulkSel(next);
  }

  // Keyboard navigation: ↑/↓ moves the selection through the visible list
  function onListKey(e: React.KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const idx = filtered.findIndex((u) => u.id === selectedId);
    const next = e.key === 'ArrowDown' ? Math.min(idx + 1, filtered.length - 1) : Math.max(idx - 1, 0);
    if (filtered[next]) setSelectedId(filtered[next].id);
  }

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', display: 'flex', gap: 20, height: '100%' }}>
      <div style={{ width: 320, flex: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <SectionTitle kicker="Gestión" title="Usuarios">
          <Button icon="plus" size="sm" onClick={() => setAddOpen(true)}>Añadir</Button>
        </SectionTitle>
        <SearchInput value={search} onChange={setSearch} width={320} />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <Select value={filter} onChange={(v) => setFilter(v as UserFilter)} options={[
            { value: 'all', label: 'Todos' },
            { value: 'learners', label: 'Estudiantes' },
            { value: 'admins', label: 'Admins' },
            { value: 'overdue', label: 'Con vencidos' },
            { value: 'notstarted', label: 'Sin empezar' },
          ]} />
          <Select value={sort} onChange={(v) => setSort(v as UserSort)} options={[
            { value: 'name', label: 'Por nombre' },
            { value: 'progress', label: 'Por progreso' },
            { value: 'activity', label: 'Por actividad' },
          ]} />
          <Tooltip label={bulkMode ? 'Salir de selección múltiple' : 'Seleccionar varios para asignar módulos'} side="bottom">
            <button onClick={() => { setBulkMode(!bulkMode); setBulkSel(new Set()); }} style={{ border: '1px solid ' + (bulkMode ? 'var(--accent)' : 'var(--border-strong)'), background: bulkMode ? 'var(--accent-soft)' : 'var(--surface)', color: bulkMode ? 'var(--accent)' : 'var(--ink-3)', borderRadius: 7, padding: 7, display: 'flex', cursor: 'pointer' }}>
              <Icon name="checkCircle" size={15} />
            </button>
          </Tooltip>
        </div>
        {bulkMode && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12.5, color: 'var(--ink-3)', flex: 1 }}>{bulkSel.size} seleccionados</span>
            <Button size="sm" kind="soft" disabled={bulkSel.size === 0} onClick={() => setBulkModalOpen(true)}>Asignar módulo…</Button>
          </div>
        )}
        <div ref={listRef} tabIndex={0} onKeyDown={onListKey} style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, outline: 'none' }}>
          {filtered.map((u) => {
            const { pct } = learnerStats(state, u.id);
            const active = u.id === selectedId;
            const lastTs = lastActivityTs(state, u.id);
            return (
              <div key={u.id} onClick={() => bulkMode && u.role === 'learner' ? toggleBulk(u.id) : setSelectedId(u.id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, cursor: 'pointer', border: '1px solid ' + (active && !bulkMode ? 'var(--accent)' : bulkMode && bulkSel.has(u.id) ? 'var(--accent)' : 'var(--border)'), background: (active && !bulkMode) || (bulkMode && bulkSel.has(u.id)) ? 'var(--accent-soft)' : 'var(--surface)', boxShadow: 'var(--sh-1)' }}>
                {bulkMode && u.role === 'learner' && (
                  <input type="checkbox" checked={bulkSel.has(u.id)} onChange={() => toggleBulk(u.id)} onClick={(e) => e.stopPropagation()} style={{ width: 15, height: 15, accentColor: 'var(--accent)' }} />
                )}
                <Avatar user={u} size={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>
                    {u.role === 'admin' ? 'Admin' : pct + '% completado'}
                    {u.role === 'learner' && <span> · {lastTs ? 'activo ' + relTime(lastTs) : 'sin actividad'}</span>}
                  </div>
                </div>
                <Badge tone={u.role === 'admin' ? 'accent' : 'neutral'} style={{ fontSize: 11 }}>{u.role}</Badge>
              </div>
            );
          })}
          {filtered.length === 0 && <EmptyState icon="users" title="No hay usuarios" sub="Prueba con otros filtros" />}
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 0, overflowY: 'auto' }}>
        {selectedUser ? (
          <UserDetail state={state} user={selectedUser} onNav={onNav} />
        ) : (
          <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <EmptyState icon="users" title="Selecciona un usuario" sub="Haz clic en un usuario para ver sus detalles. Usa ↑/↓ para moverte por la lista." />
          </div>
        )}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Añadir Usuario"
        footer={<><Button kind="ghost" onClick={() => setAddOpen(false)}>Cancelar</Button><Button onClick={handleAdd}>Crear usuario</Button></>}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Nombre completo *"><Input value={addName} onChange={setAddName} placeholder="María García" autoFocus /></Field>
          <Field label="Email"><Input value={addEmail} onChange={setAddEmail} placeholder="maria@empresa.com" type="email" /></Field>
          <Field label="Rol">
            <Segmented value={addRole} onChange={(v) => setAddRole(v as 'learner' | 'admin')} options={[{ value: 'learner', label: 'Estudiante' }, { value: 'admin', label: 'Admin' }]} />
          </Field>
        </div>
      </Modal>

      {bulkModalOpen && (
        <BulkAssignModal state={state} userIds={[...bulkSel]} onClose={() => { setBulkModalOpen(false); setBulkSel(new Set()); setBulkMode(false); }} />
      )}
    </div>
  );
}

/* ---------- BulkAssignModal: assign one module to many learners ---------- */
function BulkAssignModal({ state, userIds, onClose }: { state: AppState; userIds: string[]; onClose: () => void }) {
  const [modId, setModId] = useState('');
  const [busy, setBusy] = useState(false);
  const mods = state.modules.filter((m) => !m.archived);

  async function apply(action: 'add' | 'remove') {
    if (!modId || busy) return;
    setBusy(true);
    try {
      await LC.bulkEnroll(modId, userIds, action);
      onClose();
    } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title={`Asignar módulo a ${userIds.length} estudiantes`} width={440}
      footer={
        <>
          <Button kind="ghost" onClick={onClose}>Cancelar</Button>
          <Button kind="danger" disabled={!modId || busy} onClick={() => apply('remove')}>Quitar</Button>
          <Button disabled={!modId || busy} onClick={() => apply('add')}>{busy ? 'Aplicando…' : 'Inscribir'}</Button>
        </>
      }>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {mods.map((m) => (
          <button key={m.id} onClick={() => setModId(m.id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 9, border: '1.5px solid ' + (modId === m.id ? 'var(--accent)' : 'transparent'), background: modId === m.id ? 'var(--accent-soft)' : 'var(--surface-2)', cursor: 'pointer', textAlign: 'left', width: '100%' }}>
            <div style={{ width: 30, height: 30, borderRadius: 8, background: m.color || 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flex: 'none' }}>{m.emoji || '📘'}</div>
            <div style={{ fontWeight: 600, fontSize: 14, flex: 1 }}>{m.title}</div>
            {modId === m.id && <Icon name="check" size={16} stroke={2.5} style={{ color: 'var(--accent)' }} />}
          </button>
        ))}
      </div>
    </Modal>
  );
}

/* ---------- UserDetail ---------- */
function UserDetail({ state, user, onNav }: { state: AppState; user: User; onNav: (page: string, extra?: Record<string, string>) => void }) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editName, setEditName] = useState(user.name);
  const [editEmail, setEditEmail] = useState(user.email || '');
  const [editTitle, setEditTitle] = useState(user.title || '');
  const [editColor, setEditColor] = useState(user.color || USER_COLORS[0]);
  const [copied, setCopied] = useState(false);
  const stats = learnerStats(state, user.id);

  const timeline = useMemo(() => activityFeed(state, 100).filter((ev) => ev.user.id === user.id).slice(0, 8), [state, user.id]);
  const submissionCount = Object.keys(state.results?.[user.id] || {}).length;

  async function handleSave() {
    await LC.updateUser(user.id, { name: editName, email: editEmail, title: editTitle, color: editColor });
    setEditOpen(false);
  }
  async function handleDelete() {
    await LC.deleteUser(user.id);
    setDeleteOpen(false);
  }
  async function copyEmail() {
    if (!user.email) return;
    try {
      await navigator.clipboard.writeText(user.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard unavailable */ }
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
        <Avatar user={user} size={56} ring />
        <div style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.02em' }}>{user.name}</div>
          <div style={{ fontSize: 14, color: 'var(--ink-3)' }}>{user.title || user.email || user.role}</div>
        </div>
        {user.email && (
          <>
            <Tooltip label={copied ? '¡Copiado!' : 'Copiar email'} side="bottom">
              <button onClick={copyEmail} style={{ border: '1px solid var(--border-strong)', background: 'var(--surface)', color: copied ? 'var(--good)' : 'var(--ink-3)', borderRadius: 8, padding: 8, display: 'flex', cursor: 'pointer' }}>
                <Icon name={copied ? 'check' : 'copy'} size={15} />
              </button>
            </Tooltip>
            <Tooltip label="Enviar recordatorio por email" side="bottom">
              <a href={`mailto:${user.email}?subject=${encodeURIComponent('Recordatorio: formación pendiente en Northwind')}`} style={{ border: '1px solid var(--border-strong)', background: 'var(--surface)', color: 'var(--ink-3)', borderRadius: 8, padding: 8, display: 'flex' }}>
                <Icon name="mail" size={15} />
              </a>
            </Tooltip>
          </>
        )}
        <Button kind="secondary" icon="edit" size="sm" onClick={() => { setEditName(user.name); setEditEmail(user.email || ''); setEditTitle(user.title || ''); setEditColor(user.color || USER_COLORS[0]); setEditOpen(true); }}>Editar</Button>
        <Button kind="danger" icon="trash" size="sm" onClick={() => setDeleteOpen(true)}>Eliminar</Button>
      </div>

      {user.role === 'learner' && (
        <>
          <div style={{ display: 'flex', gap: 14, marginBottom: 22, flexWrap: 'wrap' }}>
            <StatCard label="Progreso global" value={stats.pct + '%'} icon="chart" tone="accent" />
            <StatCard label="Elementos" value={stats.doneItems + ' / ' + stats.totalItems} icon="check" />
            <StatCard label="Puntuación media" value={stats.avgScore != null ? stats.avgScore + '%' : '—'} icon="award" tone={stats.avgScore != null && stats.avgScore >= 80 ? 'good' : 'warn'} />
          </div>

          <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 700 }}>Módulos asignados</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 22 }}>
            {state.modules.map((mod) => {
              const assigned = user.assignedModules?.includes(mod.id);
              const mp = moduleProgress(state, user.id, mod.id);
              const dueAt = user.dueDates?.[mod.id];
              const due = dueInfo(dueAt);
              return (
                <div key={mod.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'var(--surface-2)', borderRadius: 10, border: '1px solid var(--border)', opacity: mod.archived ? 0.6 : 1, flexWrap: 'wrap' }}>
                  <div style={{ fontSize: 20 }}>{mod.emoji || '📘'}</div>
                  <div style={{ flex: 1, minWidth: 140 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 14 }}>
                      {mod.title}
                      {due && mp.pct < 100 && <Badge tone={due.tone === 'good' ? 'neutral' : due.tone} icon="calendar">{due.label}</Badge>}
                    </div>
                    {assigned && <ProgressBar pct={mp.pct} h={5} />}
                  </div>
                  {assigned && (
                    <Tooltip label="Fecha límite del módulo" side="top">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 8px', border: '1px solid var(--border-strong)', borderRadius: 7, background: 'var(--surface)' }}>
                        <Icon name="calendar" size={13} style={{ color: 'var(--ink-3)' }} />
                        <input
                          type="date"
                          value={dueAt ? new Date(dueAt).toISOString().slice(0, 10) : ''}
                          onChange={(e) => {
                            const v = e.target.value;
                            LC.setDueDate(user.id, mod.id, v ? new Date(v + 'T23:59:59').getTime() : null);
                          }}
                          style={{ padding: 0, fontSize: 12.5, border: 'none', background: 'transparent', color: dueAt ? 'var(--ink)' : 'var(--ink-3)', fontFamily: 'inherit', outline: 'none' }}
                        />
                      </span>
                    </Tooltip>
                  )}
                  <div style={{ fontSize: 12.5, color: 'var(--ink-3)', width: 50, textAlign: 'right' }}>{assigned ? mp.pct + '%' : ''}</div>
                  <Button kind={assigned ? 'danger' : 'soft'} size="sm" onClick={() => LC.toggleAssign(user.id, mod.id)}>
                    {assigned ? 'Quitar' : 'Asignar'}
                  </Button>
                  {assigned && mp.pct > 0 && <Button kind="ghost" size="sm" icon="restore" onClick={() => LC.resetLearnerModule(user.id, mod.id)}>Reset</Button>}
                </div>
              );
            })}
          </div>

          <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 700 }}>Actividad reciente</h3>
          <Card pad={16} style={{ marginBottom: 22 }}>
            {timeline.length === 0 ? (
              <div style={{ fontSize: 13.5, color: 'var(--ink-3)' }}>Sin actividad registrada todavía.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {timeline.map((ev, i) => (
                  <div key={ev.id} style={{ display: 'flex', gap: 12, position: 'relative', paddingBottom: i < timeline.length - 1 ? 14 : 0 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 'none', width: 10 }}>
                      <div style={{ width: 9, height: 9, borderRadius: '50%', marginTop: 5, background: ev.type === 'grade' ? 'var(--good)' : ev.type === 'return' ? 'var(--bad)' : 'var(--accent)' }} />
                      {i < timeline.length - 1 && <div style={{ width: 2, flex: 1, background: 'var(--border)', marginTop: 3 }} />}
                    </div>
                    <div style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--ink-2)', minWidth: 0 }}>
                      {ev.type === 'submit' && <>Entregó «{ev.item.title}»</>}
                      {ev.type === 'grade' && <>Recibió <strong>{ev.result.grade}</strong> en «{ev.item.title}»{ev.result.feedback ? ' con comentarios' : ''}</>}
                      {ev.type === 'return' && <>Entrega devuelta para corregir: «{ev.item.title}»</>}
                      <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{ev.module.title} · {relTime(ev.ts)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Editar Usuario"
        footer={<><Button kind="ghost" onClick={() => setEditOpen(false)}>Cancelar</Button><Button onClick={handleSave}>Guardar</Button></>}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Nombre"><Input value={editName} onChange={setEditName} /></Field>
          <Field label="Email"><Input value={editEmail} onChange={setEditEmail} type="email" /></Field>
          <Field label="Cargo"><Input value={editTitle} onChange={setEditTitle} placeholder="Product Manager" /></Field>
          <Field label="Color del avatar">
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {USER_COLORS.map((c) => (
                <button key={c} onClick={() => setEditColor(c)} style={{ width: 28, height: 28, borderRadius: '50%', background: c, border: '3px solid ' + (editColor === c ? 'var(--ink)' : 'transparent'), cursor: 'pointer' }} />
              ))}
              <Avatar user={{ name: editName || user.name, color: editColor }} size={32} />
            </div>
          </Field>
        </div>
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title={`¿Eliminar a ${user.name}?`} width={440}
        footer={<><Button kind="ghost" onClick={() => setDeleteOpen(false)}>Cancelar</Button><Button kind="danger" icon="trash" onClick={handleDelete}>Eliminar definitivamente</Button></>}>
        <div style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.65 }}>
          Esta acción no se puede deshacer. Se eliminarán también:
          <ul style={{ margin: '10px 0 0', paddingLeft: 20 }}>
            <li><strong>{submissionCount}</strong> {submissionCount === 1 ? 'entrega y su calificación' : 'entregas y sus calificaciones'}</li>
            <li>Su progreso en <strong>{user.assignedModules?.length || 0}</strong> {(user.assignedModules?.length || 0) === 1 ? 'módulo asignado' : 'módulos asignados'}</li>
          </ul>
        </div>
      </Modal>
    </div>
  );
}

/* ---------- ModulesList ---------- */
export function ModulesList({ state, onNav, onPreviewModule }: { state: AppState; onNav: (page: string, extra?: Record<string, string>) => void; onPreviewModule?: (modId: string) => void }) {
  const [filter, setFilter] = useState<'active' | 'archived'>('active');
  const [view, setView] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const shown = state.modules
    .filter((m) => (filter === 'archived' ? m.archived : !m.archived))
    .filter((m) => !search || m.title.toLowerCase().includes(search.toLowerCase()));

  async function handleAdd() {
    setLoading(true);
    try {
      const id = await LC.addModule();
      onNav('editor', { moduleId: id });
    } finally { setLoading(false); }
  }

  async function handleDuplicate(mod: Module) {
    const id = await LC.duplicateModule(mod.id);
    onNav('editor', { moduleId: id });
  }

  function modMenu(mod: Module) {
    const items = [
      { label: 'Editar', icon: 'edit', onClick: () => onNav('editor', { moduleId: mod.id }) },
      { label: 'Duplicar módulo', icon: 'copy', onClick: () => void handleDuplicate(mod) },
      ...(onPreviewModule ? [{ label: 'Vista de estudiante', icon: 'eye', onClick: () => onPreviewModule(mod.id) }] : []),
      { label: mod.archived ? 'Restaurar' : 'Archivar', icon: 'archive', onClick: () => void LC.updateModule(mod.id, { archived: !mod.archived }) },
    ];
    return <Menu items={items} />;
  }

  function avgProgress(mod: Module): { avg: number; enrolled: number } {
    const enrolledUsers = state.users.filter((u) => u.role === 'learner' && u.assignedModules?.includes(mod.id));
    const pcts = enrolledUsers.map((u) => moduleProgress(state, u.id, mod.id).pct);
    return { avg: pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0, enrolled: enrolledUsers.length };
  }

  return (
    <div style={{ maxWidth: view === 'grid' ? 980 : 800, margin: '0 auto' }}>
      <SectionTitle kicker="Contenido" title="Módulos de Formación">
        <SearchInput value={search} onChange={setSearch} width={190} placeholder="Buscar módulo…" />
        <Segmented value={filter} onChange={(v) => setFilter(v as 'active' | 'archived')} options={[{ value: 'active', label: 'Activos' }, { value: 'archived', label: 'Archivados' }]} size="sm" />
        <Segmented value={view} onChange={(v) => setView(v as 'list' | 'grid')} options={[{ value: 'list', label: '', icon: 'list' }, { value: 'grid', label: '', icon: 'grid' }]} size="sm" />
        <Button icon="plus" onClick={handleAdd} disabled={loading}>Nuevo módulo</Button>
      </SectionTitle>

      {view === 'list' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {shown.map((mod) => {
            const { avg, enrolled } = avgProgress(mod);
            const lessons = mod.items.filter((it) => it.type === 'lesson').length;
            const tests = mod.items.filter((it) => it.type !== 'lesson').length;
            const draft = !mod.archived && !mod.published;
            return (
              <Card key={mod.id} pad={16} style={{ display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer', border: draft ? '1.5px dashed var(--border-strong)' : undefined, opacity: draft ? 0.85 : 1 }} hover onClick={() => onNav('editor', { moduleId: mod.id })}>
                <div style={{ width: 44, height: 44, borderRadius: 11, background: mod.color || 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flex: 'none' }}>{mod.emoji || '📘'}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 3 }}>{mod.title}</div>
                  <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>{lessons} lecciones · {tests} pruebas · {enrolled} inscritos</div>
                  {enrolled > 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, maxWidth: 280 }}>
                      <ProgressBar pct={avg} h={5} tone={avg === 100 ? 'good' : 'accent'} />
                      <span style={{ fontSize: 11.5, color: 'var(--ink-3)', fontWeight: 600, flex: 'none' }}>{avg}% medio</span>
                    </div>
                  )}
                </div>
                {mod.archived && <Badge>Archivado</Badge>}
                {!mod.archived && mod.published && <Badge tone="good">Publicado</Badge>}
                {draft && <Badge tone="warn">Borrador</Badge>}
                {modMenu(mod)}
                <Icon name="chevR" size={18} style={{ color: 'var(--ink-3)' }} />
              </Card>
            );
          })}
          {shown.length === 0 && <EmptyState icon="modules" title="Sin módulos" sub={search ? `Sin resultados para «${search}»` : filter === 'archived' ? 'No hay módulos archivados' : 'Crea tu primer módulo de formación'} action={filter === 'active' && !search ? <Button icon="plus" onClick={handleAdd}>Nuevo módulo</Button> : undefined} />}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 18 }}>
          {shown.map((mod) => {
            const { avg, enrolled } = avgProgress(mod);
            const draft = !mod.archived && !mod.published;
            return (
              <Card key={mod.id} pad={0} hover onClick={() => onNav('editor', { moduleId: mod.id })} style={{ overflow: 'hidden', cursor: 'pointer', border: draft ? '1.5px dashed var(--border-strong)' : undefined }}>
                <div style={{ height: 100, background: mod.color || 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44, position: 'relative' }}>
                  {mod.landing?.heroSrc ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={mod.landing.heroSrc} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (mod.emoji || '📘')}
                  <span style={{ position: 'absolute', top: 8, right: 8 }} onClick={(e) => e.stopPropagation()}>{modMenu(mod)}</span>
                </div>
                <div style={{ padding: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <div style={{ fontWeight: 700, fontSize: 14.5, flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{mod.title}</div>
                    {mod.archived ? <Badge>Archivado</Badge> : mod.published ? <Badge tone="good">Publicado</Badge> : <Badge tone="warn">Borrador</Badge>}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginBottom: 8 }}>{mod.items.length} elementos · {enrolled} inscritos</div>
                  {enrolled > 0 && <ProgressBar pct={avg} h={5} tone={avg === 100 ? 'good' : 'accent'} />}
                </div>
              </Card>
            );
          })}
          {shown.length === 0 && <div style={{ gridColumn: '1/-1' }}><EmptyState icon="modules" title="Sin módulos" sub={search ? `Sin resultados para «${search}»` : 'Crea tu primer módulo'} /></div>}
        </div>
      )}
    </div>
  );
}
