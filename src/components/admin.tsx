'use client';

import React, { useState } from 'react';
import { Icon, Button, Card, Badge, Avatar, ProgressBar, Input, Field, Modal, SearchInput, Segmented, SectionTitle, EmptyState, relTime } from './ui';
import type { AppState, User } from '@/types';
import { LC, moduleProgress } from '@/lib/store';
import { learnerStats, pendingSubmissions, dueInfo } from '@/lib/analytics';
import { setTourDone } from '@/lib/prefs';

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
              <strong>5 módulos</strong>: Bienvenida, Políticas, Beneficios, Tecnología y seguridad digital, y un borrador de Trabajo híbrido.<br />
              <strong>8 usuarios</strong>: 1 administradora (Dana) y 7 estudiantes con distintos niveles de progreso y fechas límite variadas.<br />
              <strong>Entregas variadas</strong>: tests MC aprobados y suspendidos, respuestas abiertas pendientes y calificadas con comentarios, y archivos subidos.
            </div>
          </div>
        </div>
      </Card>
      <Card style={{ marginTop: 16 }}>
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
    </div>
  );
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
              const dueAt = user.dueDates?.[mod.id];
              const due = dueInfo(dueAt);
              return (
                <div key={mod.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'var(--surface-2)', borderRadius: 10, border: '1px solid var(--border)', opacity: mod.archived ? 0.6 : 1 }}>
                  <div style={{ fontSize: 20 }}>{mod.emoji || '📘'}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 14 }}>
                      {mod.title}
                      {due && mp.pct < 100 && <Badge tone={due.tone === 'good' ? 'neutral' : due.tone}>{due.label}</Badge>}
                    </div>
                    {assigned && <ProgressBar pct={mp.pct} h={5} />}
                  </div>
                  {assigned && (
                    <input
                      type="date"
                      title="Fecha límite"
                      value={dueAt ? new Date(dueAt).toISOString().slice(0, 10) : ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        LC.setDueDate(user.id, mod.id, v ? new Date(v + 'T23:59:59').getTime() : null);
                      }}
                      style={{ padding: '5px 8px', fontSize: 12.5, border: '1px solid var(--border-strong)', borderRadius: 7, background: 'var(--surface)', color: dueAt ? 'var(--ink)' : 'var(--ink-3)', fontFamily: 'inherit' }}
                    />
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
