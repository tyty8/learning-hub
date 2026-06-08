'use client';

import React, { useState } from 'react';
import { Icon, Button, Card, Badge, Avatar, ProgressBar, Ring, Input, Textarea, Field, Modal, SearchInput, Segmented, SectionTitle, EmptyState, relTime, fmtBytes, TabBar } from './ui';
import type { AppState, User, Module, ModuleItem, TestResult } from '@/types';
import { LC, moduleProgress, useAppState } from '@/lib/store';
import { renderMarkdown } from '@/lib/markdown';

/* ---------- SettingsPage ---------- */
export function SettingsPage() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errMsg, setErrMsg] = useState('');

  async function handleReseed() {
    if (!confirm('¿Reiniciar la base de datos con los datos de demo? Se borrarán todos los cambios actuales.')) return;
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
          <Button kind="danger" icon="refresh" onClick={handleReseed} disabled={status === 'loading'}>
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
      <Card>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
          <div style={{ width: 42, height: 42, borderRadius: 11, background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
            <Icon name="sparkle" size={20} style={{ color: 'var(--ink-3)' }} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 5 }}>Datos de demo incluidos</div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>
              <strong>4 módulos</strong>: Bienvenida, Políticas, Beneficios y Tecnología y seguridad digital.<br />
              <strong>8 usuarios</strong>: 1 administradora (Dana) y 7 estudiantes con distintos niveles de progreso.<br />
              <strong>Entregas variadas</strong>: tests MC aprobados y suspendidos, respuestas abiertas pendientes de calificación y archivos subidos.
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

/* ---------- helpers ---------- */
function learnerStats(state: AppState, userId: string) {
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

function pendingSubmissions(state: AppState) {
  const subs: Array<{ result: TestResult; user: User; item: ModuleItem; module: Module }> = [];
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

/* ---------- StatCard ---------- */
function StatCard({ label, value, sub, icon, tone = 'neutral' }: { label: string; value: React.ReactNode; sub?: string; icon?: string; tone?: 'accent' | 'good' | 'warn' | 'neutral' }) {
  const colors = { accent: 'var(--accent)', good: 'var(--good)', warn: 'var(--warn)', neutral: 'var(--ink-3)' };
  return (
    <Card style={{ flex: 1, minWidth: 140 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        {icon && <div style={{ width: 34, height: 34, borderRadius: 9, background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors[tone] }}><Icon name={icon} size={17} /></div>}
        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-3)', letterSpacing: '.02em', textTransform: 'uppercase' }}>{label}</div>
      </div>
      <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-.03em', color: colors[tone] === 'var(--ink-3)' ? 'var(--ink)' : colors[tone] }}>{value}</div>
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

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <SectionTitle kicker="Panel de Control" title="Dashboard Admin">
        <Button kind="soft" icon="refresh" onClick={() => LC.factoryReset()}>Restablecer datos</Button>
      </SectionTitle>

      <div style={{ display: 'flex', gap: 14, marginBottom: 28, flexWrap: 'wrap' }}>
        <StatCard label="Estudiantes" value={learners.length} icon="users" />
        <StatCard label="Módulos activos" value={activeModules.length} icon="modules" />
        <StatCard label="Progreso promedio" value={avgPct + '%'} icon="chart" tone="accent" />
        <StatCard label="Entregas pendientes" value={pending.length} icon="grade" tone={pending.length > 0 ? 'warn' : 'good'} />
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
export function UsersPage({ state, initialUserId, onNav }: { state: AppState; initialUserId?: string; onNav: (page: string, extra?: Record<string, string>) => void }) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(initialUserId || '');
  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addRole, setAddRole] = useState<'learner' | 'admin'>('learner');

  const filtered = state.users.filter((u) =>
    !search || u.name.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase())
  );
  const selectedUser = state.users.find((u) => u.id === selectedId);

  async function handleAdd() {
    if (!addName.trim()) return;
    await LC.addUser({ name: addName.trim(), email: addEmail.trim() });
    setAddOpen(false); setAddName(''); setAddEmail('');
  }

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', display: 'flex', gap: 20, height: '100%' }}>
      <div style={{ width: 300, flex: 'none', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle kicker="Gestión" title="Usuarios">
          <Button icon="plus" size="sm" onClick={() => setAddOpen(true)}>Añadir</Button>
        </SectionTitle>
        <SearchInput value={search} onChange={setSearch} />
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {filtered.map((u) => {
            const { pct } = learnerStats(state, u.id);
            const active = u.id === selectedId;
            return (
              <div key={u.id} onClick={() => setSelectedId(u.id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, cursor: 'pointer', border: '1px solid ' + (active ? 'var(--accent)' : 'var(--border)'), background: active ? 'var(--accent-soft)' : 'var(--surface)', boxShadow: 'var(--sh-1)' }}>
                <Avatar user={u} size={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{u.role === 'admin' ? 'Admin' : pct + '% completado'}</div>
                </div>
                <Badge tone={u.role === 'admin' ? 'accent' : 'neutral'} style={{ fontSize: 11 }}>{u.role}</Badge>
              </div>
            );
          })}
          {filtered.length === 0 && <EmptyState icon="users" title="No hay usuarios" />}
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 0, overflowY: 'auto' }}>
        {selectedUser ? (
          <UserDetail state={state} user={selectedUser} onNav={onNav} />
        ) : (
          <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <EmptyState icon="users" title="Selecciona un usuario" sub="Haz clic en un usuario para ver sus detalles" />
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
    </div>
  );
}

/* ---------- UserDetail ---------- */
function UserDetail({ state, user, onNav }: { state: AppState; user: User; onNav: (page: string, extra?: Record<string, string>) => void }) {
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState(user.name);
  const [editEmail, setEditEmail] = useState(user.email || '');
  const [editTitle, setEditTitle] = useState(user.title || '');
  const stats = learnerStats(state, user.id);

  async function handleSave() {
    await LC.updateUser(user.id, { name: editName, email: editEmail, title: editTitle });
    setEditOpen(false);
  }
  async function handleDelete() {
    if (!confirm(`¿Eliminar a ${user.name}?`)) return;
    await LC.deleteUser(user.id);
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <Avatar user={user} size={56} ring />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.02em' }}>{user.name}</div>
          <div style={{ fontSize: 14, color: 'var(--ink-3)' }}>{user.title || user.email || user.role}</div>
        </div>
        <Button kind="secondary" icon="edit" size="sm" onClick={() => { setEditName(user.name); setEditEmail(user.email || ''); setEditTitle(user.title || ''); setEditOpen(true); }}>Editar</Button>
        <Button kind="danger" icon="trash" size="sm" onClick={handleDelete}>Eliminar</Button>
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
              return (
                <div key={mod.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'var(--surface-2)', borderRadius: 10, border: '1px solid var(--border)', opacity: mod.archived ? 0.6 : 1 }}>
                  <div style={{ fontSize: 20 }}>{mod.emoji || '📘'}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{mod.title}</div>
                    {assigned && <ProgressBar pct={mp.pct} h={5} />}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-3)', width: 50, textAlign: 'right' }}>{assigned ? mp.pct + '%' : ''}</div>
                  <Button kind={assigned ? 'danger' : 'soft'} size="sm" onClick={() => LC.toggleAssign(user.id, mod.id)}>
                    {assigned ? 'Quitar' : 'Asignar'}
                  </Button>
                  {assigned && mp.pct > 0 && <Button kind="ghost" size="sm" icon="restore" onClick={() => LC.resetLearnerModule(user.id, mod.id)}>Reset</Button>}
                </div>
              );
            })}
          </div>
        </>
      )}

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Editar Usuario"
        footer={<><Button kind="ghost" onClick={() => setEditOpen(false)}>Cancelar</Button><Button onClick={handleSave}>Guardar</Button></>}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Nombre"><Input value={editName} onChange={setEditName} /></Field>
          <Field label="Email"><Input value={editEmail} onChange={setEditEmail} type="email" /></Field>
          <Field label="Cargo"><Input value={editTitle} onChange={setEditTitle} placeholder="Product Manager" /></Field>
        </div>
      </Modal>
    </div>
  );
}

/* ---------- ModulesList ---------- */
export function ModulesList({ state, onNav }: { state: AppState; onNav: (page: string, extra?: Record<string, string>) => void }) {
  const [filter, setFilter] = useState<'active' | 'archived'>('active');
  const [loading, setLoading] = useState(false);

  const shown = state.modules.filter((m) => filter === 'archived' ? m.archived : !m.archived);

  async function handleAdd() {
    setLoading(true);
    try {
      const id = await LC.addModule();
      onNav('editor', { moduleId: id });
    } finally { setLoading(false); }
  }

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      <SectionTitle kicker="Contenido" title="Módulos de Formación">
        <Segmented value={filter} onChange={(v) => setFilter(v as 'active' | 'archived')} options={[{ value: 'active', label: 'Activos' }, { value: 'archived', label: 'Archivados' }]} size="sm" />
        <Button icon="plus" onClick={handleAdd} disabled={loading}>Nuevo módulo</Button>
      </SectionTitle>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {shown.map((mod) => {
          const enrolled = state.users.filter((u) => u.assignedModules?.includes(mod.id)).length;
          const lessons = mod.items.filter((it) => it.type === 'lesson').length;
          const tests = mod.items.filter((it) => it.type !== 'lesson').length;
          return (
            <Card key={mod.id} pad={16} style={{ display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer' }} hover onClick={() => onNav('editor', { moduleId: mod.id })}>
              <div style={{ width: 44, height: 44, borderRadius: 11, background: mod.color || 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flex: 'none' }}>{mod.emoji || '📘'}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 3 }}>{mod.title}</div>
                <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>{lessons} lecciones · {tests} pruebas · {enrolled} inscritos</div>
              </div>
              {mod.archived && <Badge>Archivado</Badge>}
              {!mod.archived && mod.published && <Badge tone="good">Publicado</Badge>}
              {!mod.archived && !mod.published && <Badge tone="warn">Borrador</Badge>}
              <Icon name="chevR" size={18} style={{ color: 'var(--ink-3)' }} />
            </Card>
          );
        })}
        {shown.length === 0 && <EmptyState icon="modules" title="Sin módulos" sub={filter === 'archived' ? 'No hay módulos archivados' : 'Crea tu primer módulo de formación'} action={filter === 'active' ? <Button icon="plus" onClick={handleAdd}>Nuevo módulo</Button> : undefined} />}
      </div>
    </div>
  );
}

/* ---------- GradingPage ---------- */
export function GradingPage({ state }: { state: AppState }) {
  const [tab, setTab] = useState<'pending' | 'graded'>('pending');
  const pending = pendingSubmissions(state);
  const graded: Array<{ result: TestResult; user: User; item: ModuleItem; module: Module }> = [];
  Object.entries(state.results || {}).forEach(([userId, items]) => {
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    Object.values(items).forEach((r) => {
      if (r.grade == null || r.archived) return;
      const mod = state.modules.find((m) => m.items.some((it) => it.id === r.itemId));
      const item = mod?.items.find((it) => it.id === r.itemId);
      if (mod && item) graded.push({ result: r, user, item, module: mod });
    });
  });

  const shown = tab === 'pending' ? pending : graded;

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <SectionTitle kicker="Evaluaciones" title="Calificaciones">
        <Segmented value={tab} onChange={(v) => setTab(v as 'pending' | 'graded')} options={[
          { value: 'pending', label: 'Pendientes', count: pending.length },
          { value: 'graded', label: 'Calificadas' },
        ]} />
      </SectionTitle>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {shown.map(({ result, user, item, module: mod }) => (
          <GradeRow key={result.id} result={result} user={user} item={item} module={mod} />
        ))}
        {shown.length === 0 && <EmptyState icon="grade" title={tab === 'pending' ? '¡Todo calificado!' : 'Sin calificaciones'} sub={tab === 'pending' ? 'No hay entregas pendientes de revisión' : 'Las entregas calificadas aparecerán aquí'} />}
      </div>
    </div>
  );
}

/* ---------- GradeRow ---------- */
function GradeRow({ result, user, item, module: mod }: { result: TestResult; user: User; item: ModuleItem; module: Module }) {
  const [open, setOpen] = useState(false);
  const [gradeVal, setGradeVal] = useState(String(result.grade ?? ''));
  const [feedback, setFeedback] = useState(result.feedback || '');
  const [saving, setSaving] = useState(false);
  const maxScore = item.open?.maxScore || item.file?.maxScore || 100;
  const pending = result.grade == null;

  async function handleGrade() {
    const n = parseInt(gradeVal);
    if (isNaN(n) || n < 0 || n > maxScore) return;
    setSaving(true);
    try {
      await LC.gradeSubmission(user.id, item.id, n, feedback);
      setOpen(false);
    } finally { setSaving(false); }
  }

  return (
    <>
      <Card pad={16} style={{ cursor: 'pointer' }} hover onClick={() => setOpen(true)}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Avatar user={user} size={38} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14.5 }}>{user.name}</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{mod.title} › {item.title}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            {pending ? <Badge tone="warn">Pendiente</Badge> : <Badge tone="good">{result.grade}/{maxScore}</Badge>}
            <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 3 }}>{relTime(result.submittedAt)}</div>
          </div>
          <Icon name="chevR" size={16} style={{ color: 'var(--ink-3)' }} />
        </div>

        {result.kind === 'open' && result.answerText && (
          <div style={{ marginTop: 10, padding: '10px 12px', background: 'var(--surface-2)', borderRadius: 8, fontSize: 13.5, color: 'var(--ink-2)', borderLeft: '3px solid var(--border-strong)', fontStyle: 'italic', overflow: 'hidden', maxHeight: 56, WebkitLineClamp: 2, display: '-webkit-box', WebkitBoxOrient: 'vertical' }}>
            {result.answerText}
          </div>
        )}
        {result.kind === 'file' && result.fileName && (
          <div style={{ marginTop: 10, display: 'inline-flex', alignItems: 'center', gap: 7, padding: '6px 12px', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }}>
            <Icon name="file" size={14} />{result.fileName}<span style={{ color: 'var(--ink-3)' }}>{fmtBytes(result.fileSize)}</span>
          </div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={'Calificar: ' + item.title} width={600}
        footer={
          <>
            <Button kind="ghost" onClick={() => LC.archiveSubmission(user.id, item.id, true).then(() => setOpen(false))}>Archivar</Button>
            <Button kind="ghost" onClick={() => setOpen(false)}>Cerrar</Button>
            <Button onClick={handleGrade} disabled={saving}>{saving ? 'Guardando…' : 'Guardar calificación'}</Button>
          </>
        }>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Avatar user={user} size={42} />
            <div>
              <div style={{ fontWeight: 700 }}>{user.name}</div>
              <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>{relTime(result.submittedAt)}</div>
            </div>
          </div>

          {result.kind === 'open' && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-3)', marginBottom: 8 }}>RESPUESTA</div>
              <div style={{ padding: 14, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, lineHeight: 1.65, fontSize: 14.5, whiteSpace: 'pre-wrap' }}>{result.answerText}</div>
            </div>
          )}
          {result.kind === 'file' && result.fileName && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-3)', marginBottom: 8 }}>ARCHIVO ENTREGADO</div>
              <a href={result.fileUrl} target="_blank" rel="noopener" style={{ display: 'inline-flex', alignItems: 'center', gap: 9, padding: '10px 16px', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--ink)', fontSize: 14, fontWeight: 600 }}>
                <Icon name="download" size={16} />{result.fileName}<span style={{ color: 'var(--ink-3)' }}>{fmtBytes(result.fileSize)}</span>
              </a>
            </div>
          )}

          {item.open?.prompt && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-3)', marginBottom: 6 }}>PREGUNTA</div>
              <div style={{ fontSize: 14, color: 'var(--ink-2)', fontStyle: 'italic' }}>{item.open.prompt}</div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 14 }}>
            <Field label={`Puntuación (máx. ${maxScore})`} style={{ width: 140 }}>
              <Input value={gradeVal} onChange={setGradeVal} type="number" min={0} max={maxScore} />
            </Field>
            <Field label="Retroalimentación" style={{ flex: 1 }}>
              <Textarea value={feedback} onChange={setFeedback} placeholder="Comentarios para el estudiante…" style={{ minHeight: 80 }} />
            </Field>
          </div>
        </div>
      </Modal>
    </>
  );
}
