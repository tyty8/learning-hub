'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Icon, Button, Card, Badge, Avatar, ProgressBar, Ring, Textarea, Field, EmptyState, ImagePlaceholder, fmtBytes, Tooltip, useClickOutside } from './ui';
import type { AppState, User, Module, ModuleItem, TestResult } from '@/types';
import { LC, moduleProgress } from '@/lib/store';
import { renderMarkdown } from '@/lib/markdown';
import { dueInfo, remainingMinutes, estimateItemMinutes, estimateModuleMinutes, fmtMinutes } from '@/lib/analytics';
import { getDraft, setDraft, clearDraft, getLastActivity, setLastActivity, recordActivityDay, getStreak } from '@/lib/prefs';
import { CertificateButton } from './certificate';

/* ---------- helpers ---------- */
function isDone(state: AppState, userId: string, moduleId: string, itemId: string): boolean {
  return state.progress[userId]?.[moduleId]?.completed?.includes(itemId) ?? false;
}

function getResult(state: AppState, userId: string, itemId: string): TestResult | undefined {
  return state.results?.[userId]?.[itemId];
}

const TYPE_LABEL: Record<ModuleItem['type'], string> = { lesson: 'Lección', mc: 'Test opción múltiple', open: 'Respuesta abierta', file: 'Entrega de archivo' };
const TYPE_ICON: Record<ModuleItem['type'], string> = { lesson: 'book', mc: 'radio', open: 'text', file: 'upload' };

/* ---------- Confetti ---------- */
const CONFETTI_COLORS = ['#1f6feb', '#7c3aed', '#db2777', '#d97706', '#059669', '#0891b2', '#f59e0b'];
function Confetti() {
  const pieces = useMemo(() => Array.from({ length: 90 }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.8,
    duration: 2.2 + Math.random() * 2,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    size: 7 + Math.random() * 7,
  })), []);
  return (
    <>
      {pieces.map((p, i) => (
        <div key={i} className="confetti-piece" style={{ left: p.left + '%', width: p.size, height: p.size * 1.5, background: p.color, animationDelay: p.delay + 's', animationDuration: p.duration + 's' }} />
      ))}
    </>
  );
}

/* ---------- ContinueBanner ---------- */
function ContinueBanner({ state, learner, modules, onResume }: { state: AppState; learner: User; modules: Module[]; onResume: (modId: string, itemId: string) => void }) {
  const [last, setLast] = useState<ReturnType<typeof getLastActivity>>(null);
  useEffect(() => { setLast(getLastActivity(learner.id)); }, [learner.id]);

  if (!last) return null;
  const mod = modules.find((m) => m.id === last.moduleId);
  if (!mod) return null;
  const mp = moduleProgress(state, learner.id, mod.id);
  if (mp.pct === 100) return null;
  // Resume at the saved item if still incomplete, otherwise the first incomplete item
  const completed = state.progress[learner.id]?.[mod.id]?.completed || [];
  const target = !completed.includes(last.itemId)
    ? mod.items.find((it) => it.id === last.itemId)
    : mod.items.find((it) => !completed.includes(it.id));
  if (!target) return null;

  return (
    <Card pad={0} style={{ marginBottom: 22, overflow: 'hidden', border: '1px solid var(--accent-border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px', background: 'var(--accent-soft)' }}>
        <div style={{ width: 44, height: 44, borderRadius: 11, background: mod.color || 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flex: 'none' }}>{mod.emoji || '📘'}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)', letterSpacing: '.05em', textTransform: 'uppercase', marginBottom: 2 }}>Continúa donde lo dejaste</div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{mod.title} › {target.title || 'Siguiente elemento'}</div>
          <div style={{ marginTop: 6, maxWidth: 320 }}><ProgressBar pct={mp.pct} h={6} /></div>
        </div>
        <Button icon="play" onClick={() => onResume(mod.id, target.id)}>Continuar</Button>
      </div>
    </Card>
  );
}

/* ---------- LearnerHome ---------- */
type HomeFilter = 'all' | 'progress' | 'new' | 'done' | 'due';

export function LearnerHome({ state, learner, onOpenModule, onOpenItem }: { state: AppState; learner: User; onOpenModule: (modId: string) => void; onOpenItem?: (modId: string, itemId: string) => void }) {
  const [filter, setFilter] = useState<HomeFilter>('all');
  const [streak, setStreak] = useState(0);
  useEffect(() => { setStreak(getStreak(learner.id)); }, [learner.id]);

  const assigned = state.modules.filter((m) => learner.assignedModules?.includes(m.id) && !m.archived && m.published);
  const finished = assigned.filter((m) => moduleProgress(state, learner.id, m.id).pct === 100);
  const overallPct = assigned.length ? Math.round(assigned.reduce((acc, m) => acc + moduleProgress(state, learner.id, m.id).pct, 0) / assigned.length) : 0;

  const dueSoon = assigned
    .map((m) => ({ mod: m, dueAt: learner.dueDates?.[m.id], mp: moduleProgress(state, learner.id, m.id) }))
    .filter((x): x is { mod: Module; dueAt: number; mp: ReturnType<typeof moduleProgress> } => !!x.dueAt && x.mp.pct < 100)
    .sort((a, b) => a.dueAt - b.dueAt);

  const shown = assigned.filter((m) => {
    const pct = moduleProgress(state, learner.id, m.id).pct;
    if (filter === 'progress') return pct > 0 && pct < 100;
    if (filter === 'new') return pct === 0;
    if (filter === 'done') return pct === 100;
    if (filter === 'due') return !!learner.dueDates?.[m.id] && pct < 100;
    return true;
  });

  const chips: Array<{ key: HomeFilter; label: string }> = [
    { key: 'all', label: 'Todos' },
    { key: 'progress', label: 'En progreso' },
    { key: 'new', label: 'No iniciados' },
    { key: 'done', label: 'Completados' },
    { key: 'due', label: 'Con fecha límite' },
  ];

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }} data-tour="learner-home">
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
        <Avatar user={learner} size={48} ring />
        <div style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', letterSpacing: '.06em', textTransform: 'uppercase' }}>Bienvenido/a de vuelta</div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: '-.025em' }}>{learner.name}</h1>
        </div>
        {streak >= 2 && (
          <Tooltip label={`${streak} días seguidos con actividad`} side="bottom">
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 14px', borderRadius: 99, background: 'var(--warn-soft)', border: '1px solid var(--warn)' }}>
              <Icon name="flame" size={17} style={{ color: 'var(--warn)' }} />
              <span style={{ fontWeight: 800, fontSize: 16, color: 'var(--warn)' }}>{streak}</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--warn)' }}>días</span>
            </div>
          </Tooltip>
        )}
        <div style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
          <Tooltip label="Progreso medio de todos tus módulos" side="bottom">
            <span><Ring pct={overallPct} size={54} stroke={5} /></span>
          </Tooltip>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--accent)' }}>{assigned.length}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-3)', fontWeight: 600 }}>Módulos</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--good)' }}>{finished.length}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-3)', fontWeight: 600 }}>Completados</div>
          </div>
        </div>
      </div>

      {onOpenItem && <ContinueBanner state={state} learner={learner} modules={assigned} onResume={onOpenItem} />}

      {dueSoon.length > 0 && (
        <Card pad={16} style={{ marginBottom: 22 }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Icon name="calendar" size={15} style={{ color: 'var(--warn)' }} />Próximas fechas límite
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {dueSoon.slice(0, 4).map(({ mod, dueAt, mp }) => {
              const info = dueInfo(dueAt);
              return (
                <div key={mod.id} onClick={() => onOpenModule(mod.id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px', borderRadius: 9, background: 'var(--surface-2)', cursor: 'pointer' }}>
                  <span style={{ fontSize: 17 }}>{mod.emoji || '📘'}</span>
                  <span style={{ fontSize: 13.5, fontWeight: 600, flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{mod.title}</span>
                  <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{mp.pct}%</span>
                  {info && <Badge tone={info.tone === 'good' ? 'neutral' : info.tone} icon="calendar">{info.label}</Badge>}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {finished.length > 0 && (
        <div style={{ display: 'flex', gap: 10, marginBottom: 22, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-2)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Icon name="award" size={15} style={{ color: 'var(--good)' }} />Certificados obtenidos:
          </span>
          {finished.map((m) => (
            <span key={m.id}><CertificateButton learner={learner} mod={m} /></span>
          ))}
        </div>
      )}

      {assigned.length > 0 && (
        <div style={{ display: 'flex', gap: 7, marginBottom: 18, flexWrap: 'wrap' }}>
          {chips.map((c) => (
            <button key={c.key} onClick={() => setFilter(c.key)} style={{ padding: '6px 14px', borderRadius: 99, fontSize: 13, fontWeight: 600, cursor: 'pointer', border: '1px solid ' + (filter === c.key ? 'var(--accent)' : 'var(--border)'), background: filter === c.key ? 'var(--accent-soft)' : 'var(--surface)', color: filter === c.key ? 'var(--accent)' : 'var(--ink-2)' }}>
              {c.label}
            </button>
          ))}
        </div>
      )}

      {assigned.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '64px 24px' }}>
          <div style={{ fontSize: 56, marginBottom: 12 }}>🌱</div>
          <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>Sin módulos asignados</div>
          <div style={{ fontSize: 14, color: 'var(--ink-3)', maxWidth: 380, margin: '0 auto' }}>
            Tu instructor te asignará módulos de formación pronto. Cuando lo haga, aparecerán aquí listos para empezar.
          </div>
        </div>
      ) : shown.length === 0 ? (
        <EmptyState icon="book" title="Nada con este filtro" sub="Prueba con otro filtro para ver tus módulos" />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 18 }}>
          {shown.map((mod) => {
            const mp = moduleProgress(state, learner.id, mod.id);
            const done = mp.pct === 100;
            const due = done ? null : dueInfo(learner.dueDates?.[mod.id]);
            const remaining = done ? 0 : remainingMinutes(state, learner.id, mod);
            return (
              <Card key={mod.id} pad={0} hover onClick={() => onOpenModule(mod.id)} style={{ overflow: 'hidden', cursor: 'pointer' }}>
                <div style={{ height: 100, background: mod.color || 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 48, opacity: 0.9, position: 'relative' }}>
                  {mod.landing?.heroSrc ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={mod.landing.heroSrc} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (mod.emoji || '📘')}
                  {due && (
                    <span style={{ position: 'absolute', top: 10, right: 10 }}>
                      <Badge tone={due.tone === 'good' ? 'neutral' : due.tone} icon="calendar" style={{ background: 'var(--surface)', boxShadow: 'var(--sh-1)' }}>{due.label}</Badge>
                    </span>
                  )}
                </div>
                <div style={{ padding: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                    <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.3 }}>{mod.title}</div>
                    {done && <Icon name="checkCircle" size={18} style={{ color: 'var(--good)', flex: 'none' }} />}
                  </div>
                  {mod.landing?.tagline && <div style={{ fontSize: 13, color: 'var(--ink-3)', marginBottom: 10, lineHeight: 1.4 }}>{mod.landing.tagline}</div>}
                  <ProgressBar pct={mp.pct} tone={done ? 'good' : 'accent'} />
                  <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 6, display: 'flex', justifyContent: 'space-between' }}>
                    <span>{mp.done}/{mp.total} completados · {mp.pct}%</span>
                    {!done && remaining > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="clock" size={11} />~{fmtMinutes(remaining)} restantes</span>}
                  </div>
                  {done && (
                    <div style={{ marginTop: 10 }}>
                      <CertificateButton learner={learner} mod={mod} />
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- LearnerModuleLanding ---------- */
export function LearnerModuleLanding({ state, learner, mod, onStart, onBack }: { state: AppState; learner: User; mod: Module; onStart: (itemId: string) => void; onBack: () => void }) {
  const mp = moduleProgress(state, learner.id, mod.id);
  const l = mod.landing || {};
  const firstIncomplete = mod.items.find((it) => !isDone(state, learner.id, mod.id, it.id));
  const firstItem = mod.items[0];
  const totalMinutes = estimateModuleMinutes(mod);
  const instructor = state.users.find((u) => u.role === 'admin');
  const lessonTitles = mod.items.filter((it) => it.type === 'lesson' && it.title?.trim()).map((it) => it.title);

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <button onClick={onBack} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, cursor: 'pointer', marginBottom: 16 }}>
        <Icon name="chevL" size={16} />Mis módulos
      </button>

      <ImagePlaceholder src={l.heroSrc} label="Imagen del módulo" height={200} style={{ marginBottom: 24 }} />

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, marginBottom: 20, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)', letterSpacing: '.06em', textTransform: 'uppercase', marginBottom: 6 }}>Módulo de formación</div>
          <h1 style={{ margin: '0 0 8px', fontSize: 30, fontWeight: 800, letterSpacing: '-.025em' }}>{l.title || mod.title}</h1>
          {l.tagline && <p style={{ margin: 0, fontSize: 17, color: 'var(--ink-2)', lineHeight: 1.45 }}>{l.tagline}</p>}
          <div style={{ display: 'flex', gap: 14, marginTop: 12, fontSize: 13, color: 'var(--ink-3)', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Icon name="list" size={14} />{mod.items.length} elementos</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Icon name="clock" size={14} />~{fmtMinutes(totalMinutes)} en total</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Icon name="check" size={14} />Orden libre: empieza por donde quieras</span>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Ring pct={mp.pct} size={72} stroke={6} />
          <div style={{ fontSize: 12.5, color: 'var(--ink-3)', textAlign: 'center' }}>{mp.done}/{mp.total} elementos</div>
        </div>
      </div>

      {(firstIncomplete || firstItem) && (
        <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Button icon="play" size="lg" onClick={() => onStart((firstIncomplete || firstItem!).id)}>
            {mp.pct > 0 ? 'Continuar' : 'Comenzar'} módulo
          </Button>
          {mp.pct === 100 && <CertificateButton learner={learner} mod={mod} />}
          {mp.pct < 100 && (() => {
            const due = dueInfo(learner.dueDates?.[mod.id]);
            return due ? <Badge tone={due.tone === 'good' ? 'neutral' : due.tone} icon="calendar">{due.label}</Badge> : null;
          })()}
        </div>
      )}

      {l.intro && (
        <div style={{ marginBottom: 24 }}>
          <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(l.intro) }} />
        </div>
      )}

      {lessonTitles.length > 0 && mp.pct < 100 && (
        <Card pad={18} style={{ marginBottom: 24 }}>
          <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 10 }}>Lo que aprenderás</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 8 }}>
            {lessonTitles.map((t, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13.5, color: 'var(--ink-2)' }}>
                <Icon name="check" size={15} stroke={2.5} style={{ color: 'var(--good)', flex: 'none', marginTop: 2 }} />
                {t}
              </div>
            ))}
          </div>
        </Card>
      )}

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', overflow: 'hidden', marginBottom: 24 }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', fontWeight: 700, fontSize: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Contenido del módulo · {mod.items.length} elementos</span>
          <span style={{ fontSize: 12, color: 'var(--ink-3)', fontWeight: 600 }}>~{fmtMinutes(totalMinutes)}</span>
        </div>
        {mod.items.map((it, idx) => {
          const done = isDone(state, learner.id, mod.id, it.id);
          const result = getResult(state, learner.id, it.id);
          const isNext = firstIncomplete?.id === it.id && mp.pct < 100;
          return (
            <div key={it.id} onClick={() => onStart(it.id)} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', borderTop: idx === 0 ? 'none' : '1px solid var(--border)', cursor: 'pointer', transition: 'background .1s', background: isNext ? 'var(--accent-soft-2)' : undefined, borderLeft: isNext ? '3px solid var(--accent)' : '3px solid transparent' }} onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface-2)')} onMouseLeave={(e) => (e.currentTarget.style.background = isNext ? 'var(--accent-soft-2)' : '')}>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: done ? 'var(--good-soft)' : 'var(--surface-2)', border: '1px solid ' + (done ? 'var(--good)' : 'var(--border)'), display: 'flex', alignItems: 'center', justifyContent: 'center', color: done ? 'var(--good)' : 'var(--ink-3)', flex: 'none' }}>
                {done ? <Icon name="check" size={16} stroke={2.5} /> : <Icon name={TYPE_ICON[it.type]} size={16} />}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  {it.title || 'Sin título'}
                  {isNext && <Badge tone="accent">Siguiente</Badge>}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{TYPE_LABEL[it.type]} · ~{fmtMinutes(estimateItemMinutes(it))}</div>
              </div>
              {result?.grade != null && (
                <Badge tone={result.grade >= (it.open?.maxScore || it.file?.maxScore || 100) * 0.7 ? 'good' : 'warn'}>{result.grade}/{it.open?.maxScore || it.file?.maxScore || 100}</Badge>
              )}
              {result?.kind === 'mc' && result.scorePct != null && (
                <Badge tone={result.passed ? 'good' : 'bad'}>{result.scorePct}%</Badge>
              )}
              {result?.returned && <Badge tone="bad" icon="restore">Para corregir</Badge>}
              {result && result.grade == null && !result.returned && result.kind !== 'mc' && <Badge tone="warn">En revisión</Badge>}
              <Icon name="chevR" size={16} style={{ color: 'var(--ink-faint)', flex: 'none' }} />
            </div>
          );
        })}
      </div>

      {instructor && (
        <Card pad={16} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Avatar user={instructor} size={42} ring />
          <div>
            <div style={{ fontSize: 12, color: 'var(--ink-3)', fontWeight: 600 }}>Tu instructora</div>
            <div style={{ fontWeight: 700, fontSize: 14.5 }}>{instructor.name}</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{instructor.title || 'Equipo de formación'}</div>
          </div>
        </Card>
      )}
    </div>
  );
}

/* ---------- Item navigator (jump between items without leaving the player) ---------- */
function ItemNavigator({ state, learner, mod, itemId, onJump }: { state: AppState; learner: User; mod: Module; itemId: string; onJump: (itemId: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));
  const idx = mod.items.findIndex((it) => it.id === itemId);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={() => setOpen(!open)} title="Ir a otro elemento del módulo" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, border: '1px solid var(--border-strong)', background: 'var(--surface)', color: 'var(--ink-2)', fontSize: 13, fontWeight: 600, padding: '6px 12px', borderRadius: 8, cursor: 'pointer' }}>
        <Icon name="list" size={14} />
        {idx + 1} / {mod.items.length}
        <Icon name="chevD" size={13} />
      </button>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 300, width: 300, maxHeight: 320, overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, boxShadow: 'var(--sh-3)', padding: 6, animation: 'pop .12s ease' }}>
          {mod.items.map((it, i) => {
            const done = isDone(state, learner.id, mod.id, it.id);
            const active = it.id === itemId;
            return (
              <button key={it.id} onClick={() => { setOpen(false); onJump(it.id); }}
                style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left', padding: '8px 10px', border: 'none', borderRadius: 8, background: active ? 'var(--accent-soft)' : 'none', color: active ? 'var(--accent)' : 'var(--ink)', cursor: 'pointer' }}>
                <span style={{ width: 20, height: 20, borderRadius: '50%', flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10.5, fontWeight: 700, background: done ? 'var(--good-soft)' : 'var(--surface-2)', color: done ? 'var(--good)' : 'var(--ink-3)', border: '1px solid ' + (done ? 'var(--good)' : 'var(--border)') }}>
                  {done ? <Icon name="check" size={11} stroke={3} /> : i + 1}
                </span>
                <span style={{ fontSize: 13, fontWeight: 600, flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.title || 'Sin título'}</span>
                <Icon name={TYPE_ICON[it.type]} size={13} style={{ color: 'var(--ink-faint)', flex: 'none' }} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- Completion celebration ---------- */
function CompletionOverlay({ learner, mod, onClose }: { learner: User; mod: Module; onClose: () => void }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 350, background: 'rgba(18,24,38,.5)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }} onMouseDown={onClose}>
      <Confetti />
      <div onMouseDown={(e) => e.stopPropagation()} style={{ background: 'var(--surface)', borderRadius: 20, boxShadow: 'var(--sh-3)', padding: '42px 48px', textAlign: 'center', maxWidth: 440, animation: 'pop .25s ease' }}>
        <div style={{ fontSize: 56, marginBottom: 10 }}>🎉</div>
        <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.02em', marginBottom: 8 }}>¡Módulo completado!</div>
        <div style={{ fontSize: 14.5, color: 'var(--ink-2)', lineHeight: 1.55, marginBottom: 22 }}>
          Has terminado <strong>{mod.emoji || '📘'} {mod.title}</strong>. Tu certificado ya está disponible.
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <CertificateButton learner={learner} mod={mod} />
          <Button kind="secondary" onClick={onClose}>Seguir explorando</Button>
        </div>
      </div>
    </div>
  );
}

/* ---------- LearnerPlayer ---------- */
export function LearnerPlayer({ state, learner, mod, itemId, onPrev, onNext, onJump, onBack }: { state: AppState; learner: User; mod: Module; itemId: string; onPrev: (() => void) | null; onNext: (() => void) | null; onJump?: (itemId: string) => void; onBack: () => void }) {
  const item = mod.items.find((it) => it.id === itemId);
  const mp = moduleProgress(state, learner.id, mod.id);
  const [celebrate, setCelebrate] = useState(false);
  const prevPct = useRef(mp.pct);

  // Remember the last place this learner was working + count the day towards the streak
  useEffect(() => {
    if (item) {
      setLastActivity(learner.id, mod.id, item.id);
      recordActivityDay(learner.id);
    }
  }, [learner.id, mod.id, item]);

  // Celebrate the moment the module reaches 100% while studying
  useEffect(() => {
    if (prevPct.current < 100 && mp.pct === 100) setCelebrate(true);
    prevPct.current = mp.pct;
  }, [mp.pct]);

  // Keyboard: ← / → navigate between items (unless typing in a field)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (e.key === 'ArrowLeft' && onPrev) onPrev();
      if (e.key === 'ArrowRight' && onNext) onNext();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onPrev, onNext]);

  if (!item) return <EmptyState icon="book" title="Elemento no encontrado" action={<Button onClick={onBack}>Volver</Button>} />;

  const done = isDone(state, learner.id, mod.id, item.id);
  const result = getResult(state, learner.id, item.id);
  const isLast = mod.items[mod.items.length - 1]?.id === item.id;

  return (
    <div style={{ maxWidth: 780, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <button onClick={onBack} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, cursor: 'pointer' }}>
          <Icon name="chevL" size={16} />{mod.title}
        </button>
        <div style={{ flex: 1 }} />
        <div style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{mp.done}/{mp.total}</div>
        <div style={{ width: 120 }}><ProgressBar pct={mp.pct} h={6} /></div>
        {onJump && <ItemNavigator state={state} learner={learner} mod={mod} itemId={itemId} onJump={onJump} />}
      </div>

      <div style={{ marginBottom: 24 }}>
        {item.type === 'lesson' && <LessonPlayer learner={learner} mod={mod} item={item} done={done} />}
        {item.type === 'mc' && <MCPlayer learner={learner} mod={mod} item={item} result={result} />}
        {item.type === 'open' && <OpenPlayer learner={learner} mod={mod} item={item} result={result} />}
        {item.type === 'file' && <FilePlayer learner={learner} mod={mod} item={item} result={result} />}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 16, borderTop: '1px solid var(--border)' }}>
        <Button kind="secondary" icon="chevL" onClick={onPrev || undefined} disabled={!onPrev}>Anterior</Button>
        <span style={{ fontSize: 12, color: 'var(--ink-faint)' }}>Usa ← → para navegar</span>
        {isLast ? (
          <Button icon="award" onClick={onBack}>Finalizar módulo</Button>
        ) : (
          <Button kind="secondary" iconR="chevR" onClick={onNext || undefined} disabled={!onNext}>Siguiente</Button>
        )}
      </div>

      {celebrate && <CompletionOverlay learner={learner} mod={mod} onClose={() => setCelebrate(false)} />}
    </div>
  );
}

/* ---------- LessonPlayer ---------- */
function LessonPlayer({ learner, mod, item, done }: { learner: User; mod: Module; item: ModuleItem; done: boolean }) {
  const endRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(done);
  doneRef.current = done;

  async function handleDone() {
    await LC.markComplete(learner.id, mod.id, item.id);
  }

  // Auto-complete when the learner reaches the end of the lesson content
  useEffect(() => {
    if (done || !item.lesson?.body) return;
    const el = endRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !doneRef.current) {
        void LC.markComplete(learner.id, mod.id, item.id);
        obs.disconnect();
      }
    }, { threshold: 0.9 });
    obs.observe(el);
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, done]);

  return (
    <div>
      <h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-.025em', margin: '0 0 16px' }}>{item.title}</h1>
      {item.lesson?.videoUrl && (
        <div style={{ position: 'relative', paddingBottom: '56.25%', borderRadius: 12, overflow: 'hidden', marginBottom: 24, background: '#000' }}>
          <iframe src={item.lesson.videoUrl} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }} allowFullScreen />
        </div>
      )}
      {item.lesson?.body && (
        <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(item.lesson.body) }} style={{ marginBottom: 28 }} />
      )}
      {!item.lesson?.body && !item.lesson?.videoUrl && (
        <EmptyState icon="book" title="Lección sin contenido" sub="El administrador añadirá contenido próximamente" />
      )}
      <div ref={endRef} style={{ height: 1 }} />
      {!done ? (
        <Button icon="check" onClick={handleDone}>Marcar como completada</Button>
      ) : (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 16px', background: 'var(--good-soft)', color: 'var(--good)', borderRadius: 10, fontWeight: 700, fontSize: 14 }}>
          <Icon name="checkCircle" size={18} />Lección completada
        </div>
      )}
    </div>
  );
}

/* ---------- MCPlayer ---------- */
function MCPlayer({ learner, mod, item, result }: { learner: User; mod: Module; item: ModuleItem; result?: TestResult }) {
  const [selected, setSelected] = useState<(number | null)[]>(item.mc?.questions.map(() => null) || []);
  const [showResult, setShowResult] = useState(result?.kind === 'mc');
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const questions = item.mc?.questions || [];
  const unanswered = selected.filter((s) => s === null).length;
  const canSubmit = unanswered === 0;

  async function handleSubmit() {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    try {
      await LC.submitMC(learner.id, mod.id, item, selected as number[]);
      setShowResult(true);
      setRetrying(false);
    } finally { setSubmitting(false); }
  }

  function handleRetry() {
    setSelected(questions.map(() => null));
    setShowResult(false);
    setRetrying(true);
  }

  // Number keys 1–9 answer the first unanswered question
  useEffect(() => {
    if (showResult) return;
    const h = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const n = parseInt(e.key);
      if (isNaN(n) || n < 1 || n > 9) return;
      const qi = selected.findIndex((s) => s === null);
      if (qi === -1) return;
      const q = questions[qi];
      if (n <= q.options.length) {
        setSelected((sel) => sel.map((s, i) => (i === qi ? n - 1 : s)));
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [showResult, selected, questions]);

  const res = !retrying && result?.kind === 'mc' ? result : null;
  const passed = res?.passed;

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.02em', margin: '0 0 6px' }}>{item.title}</h1>
      <div style={{ fontSize: 13, color: 'var(--ink-3)', marginBottom: 22 }}>
        {questions.length} preguntas · Para aprobar: {item.mc?.passPct ?? 70}%
      </div>

      {showResult && res && (
        <div style={{ padding: '14px 18px', borderRadius: 12, marginBottom: 22, background: passed ? 'var(--good-soft)' : 'var(--bad-soft)', border: '1px solid ' + (passed ? 'var(--good)' : 'var(--bad)'), display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <Icon name={passed ? 'checkCircle' : 'x'} size={24} style={{ color: passed ? 'var(--good)' : 'var(--bad)' }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 16, color: passed ? 'var(--good)' : 'var(--bad)' }}>{passed ? '¡Aprobado!' : 'No aprobado'}</div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-2)' }}>{res.correctCount}/{res.total} correctas · {res.scorePct}% · Mínimo: {item.mc?.passPct}%</div>
          </div>
          {!passed && (
            <Button kind="secondary" icon="refresh" onClick={handleRetry}>Reintentar</Button>
          )}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {questions.map((q, qi) => {
          const userAnswer = showResult ? (res?.answers?.[qi] ?? selected[qi]) : selected[qi];
          const isCorrect = userAnswer === q.correct;
          return (
            <Card key={qi} pad={18} style={{ border: showResult ? '1px solid ' + (isCorrect ? 'var(--good)' : 'var(--bad)') : '1px solid var(--border)' }}>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12, lineHeight: 1.4 }}>{qi + 1}. {q.text}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {q.options.map((opt, oi) => {
                  const isSelected = userAnswer === oi;
                  const isAnswer = q.correct === oi;
                  let bg = 'var(--surface-2)', border = 'var(--border)', color = 'var(--ink)';
                  if (showResult) {
                    if (isAnswer) { bg = 'var(--good-soft)'; border = 'var(--good)'; color = 'var(--good)'; }
                    else if (isSelected && !isAnswer) { bg = 'var(--bad-soft)'; border = 'var(--bad)'; color = 'var(--bad)'; }
                  } else if (isSelected) { bg = 'var(--accent-soft)'; border = 'var(--accent)'; color = 'var(--accent)'; }
                  return (
                    <button key={oi} disabled={showResult} onClick={() => { if (!showResult) setSelected(selected.map((s, i) => i === qi ? oi : s)); }}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 9, border: '1.5px solid ' + border, background: bg, color, cursor: showResult ? 'default' : 'pointer', textAlign: 'left', fontSize: 14, fontFamily: 'inherit', transition: 'all .1s' }}>
                      <div style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid ' + (isSelected || (showResult && isAnswer) ? color : 'var(--border-strong)'), background: isSelected || (showResult && isAnswer) ? color : 'transparent', flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {(isSelected || (showResult && isAnswer)) && <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />}
                      </div>
                      {opt}
                      {showResult && isAnswer && <Icon name="check" size={16} stroke={2.5} style={{ marginLeft: 'auto' }} />}
                    </button>
                  );
                })}
              </div>
              {showResult && q.explanation && (
                <div style={{ marginTop: 12, padding: '10px 12px', background: 'var(--surface-2)', borderRadius: 8, fontSize: 13.5, color: 'var(--ink-2)', borderLeft: '3px solid var(--accent)' }}>
                  <strong>Explicación:</strong> {q.explanation}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {!showResult && (
        <div style={{ marginTop: 20, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <Button onClick={handleSubmit} disabled={!canSubmit || submitting} size="lg">
            {submitting ? 'Enviando…' : 'Enviar respuestas'}
          </Button>
          {unanswered > 0 && (
            <span style={{ fontSize: 13.5, color: 'var(--warn)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Icon name="alert" size={15} />{unanswered === 1 ? '1 pregunta sin responder' : `${unanswered} preguntas sin responder`}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- OpenPlayer ---------- */
function OpenPlayer({ learner, mod, item, result }: { learner: User; mod: Module; item: ModuleItem; result?: TestResult }) {
  const submitted = result?.kind === 'open';
  // Resubmission: a graded answer can be reopened and replaced
  const [editing, setEditing] = useState(false);
  const [answer, setAnswer] = useState(() => result?.answerText || getDraft(learner.id, item.id));
  const [submitting, setSubmitting] = useState(false);
  const [draftRestored, setDraftRestored] = useState(() => !result?.answerText && !!getDraft(learner.id, item.id));
  const [draftSaved, setDraftSaved] = useState(false);
  const returned = !!result?.returned;
  const canEdit = !submitted || editing || returned;
  const graded = submitted && result?.grade != null;
  const maxScore = item.open?.maxScore || 100;
  const lowGrade = graded && (result!.grade ?? 0) < maxScore * 0.7;
  const words = answer.trim() ? answer.trim().split(/\s+/).length : 0;

  // Autosave the draft while typing (only when the field is editable)
  useEffect(() => {
    if (!canEdit) return;
    const t = setTimeout(() => {
      setDraft(learner.id, item.id, answer);
      if (answer.trim()) {
        setDraftSaved(true);
        setTimeout(() => setDraftSaved(false), 2000);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [answer, canEdit, learner.id, item.id]);

  async function handleSubmit() {
    if (!answer.trim() || submitting) return;
    setSubmitting(true);
    try {
      await LC.submitOpen(learner.id, mod.id, item, answer);
      clearDraft(learner.id, item.id);
      setEditing(false);
      setDraftRestored(false);
    } finally { setSubmitting(false); }
  }

  function startResubmit() {
    setAnswer(result?.answerText || '');
    setEditing(true);
  }

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.02em', margin: '0 0 6px' }}>{item.title}</h1>
      <div style={{ fontSize: 13, color: 'var(--ink-3)', marginBottom: 22 }}>Respuesta abierta · El instructor la revisará</div>

      {item.open?.prompt && (
        <div style={{ padding: '14px 18px', background: 'var(--accent-soft)', borderRadius: 12, border: '1px solid var(--accent-border)', marginBottom: 20, fontSize: 15.5, lineHeight: 1.55, color: 'var(--ink)' }}>
          {item.open.prompt}
        </div>
      )}

      {returned && !editing && (
        <div style={{ padding: '14px 18px', background: 'var(--bad-soft)', borderRadius: 12, border: '1px solid var(--bad)', marginBottom: 20 }}>
          <div style={{ fontWeight: 700, color: 'var(--bad)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Icon name="restore" size={16} />Devuelta para corregir
          </div>
          {result!.feedback && (
            <div style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6 }}>
              <strong>Comentarios del instructor:</strong> {result!.feedback}
            </div>
          )}
          <div style={{ marginTop: 12 }}>
            <Button kind="secondary" size="sm" icon="edit" onClick={startResubmit}>Corregir y volver a entregar</Button>
          </div>
        </div>
      )}
      {graded && !editing && !returned && (
        <div style={{ padding: '14px 18px', background: lowGrade ? 'var(--warn-soft)' : 'var(--good-soft)', borderRadius: 12, border: '1px solid ' + (lowGrade ? 'var(--warn)' : 'var(--good)'), marginBottom: 20 }}>
          <div style={{ fontWeight: 700, color: lowGrade ? 'var(--warn)' : 'var(--good)', marginBottom: 4 }}>Calificada: {result!.grade}/{maxScore}</div>
          {result!.feedback && (
            <div style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6 }}>
              <strong>Comentarios del instructor:</strong> {result!.feedback}
            </div>
          )}
          <div style={{ marginTop: 12 }}>
            <Button kind="secondary" size="sm" icon="edit" onClick={startResubmit}>Volver a entregar</Button>
          </div>
        </div>
      )}
      {submitted && result?.grade == null && !returned && !editing && (
        <div style={{ padding: '14px 18px', background: 'var(--warn-soft)', borderRadius: 12, border: '1px solid var(--warn)', marginBottom: 20 }}>
          <div style={{ fontWeight: 700, color: 'var(--warn)', marginBottom: 2 }}>Entrega recibida</div>
          <div style={{ fontSize: 13.5, color: 'var(--ink-3)' }}>El instructor revisará tu respuesta pronto</div>
        </div>
      )}
      {editing && (
        <div style={{ padding: '12px 16px', background: 'var(--accent-soft)', borderRadius: 10, marginBottom: 16, fontSize: 13.5, color: 'var(--accent)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon name="edit" size={15} />Estás editando una nueva entrega. La anterior se reemplazará.
        </div>
      )}
      {draftRestored && canEdit && !editing && answer.trim() && (
        <div style={{ padding: '10px 14px', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, marginBottom: 16, fontSize: 13, color: 'var(--ink-2)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon name="restore" size={14} />Borrador recuperado automáticamente
        </div>
      )}

      <Field label="Tu respuesta">
        <Textarea value={answer} onChange={setAnswer} disabled={!canEdit} placeholder="Escribe tu respuesta aquí…" style={{ minHeight: 180, fontFamily: 'inherit', opacity: canEdit ? 1 : 0.75 }} />
      </Field>
      {canEdit && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12, color: 'var(--ink-3)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: draftSaved ? 'var(--good)' : 'var(--ink-faint)', fontWeight: 600, transition: 'color .3s' }}>
            {draftSaved && <><Icon name="check" size={12} stroke={2.5} />Borrador guardado</>}
          </span>
          <span>{words} {words === 1 ? 'palabra' : 'palabras'} · {answer.length} caracteres</span>
        </div>
      )}

      {canEdit && (
        <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
          <Button onClick={handleSubmit} disabled={!answer.trim() || submitting} size="lg">
            {submitting ? 'Enviando…' : editing || returned ? 'Entregar nueva respuesta' : 'Entregar respuesta'}
          </Button>
          {editing && <Button kind="ghost" onClick={() => setEditing(false)}>Cancelar</Button>}
        </div>
      )}
    </div>
  );
}

/* ---------- FilePlayer ---------- */
function FilePlayer({ learner, mod, item, result }: { learner: User; mod: Module; item: ModuleItem; result?: TestResult }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const returned = !!result?.returned;
  const submitted = result?.kind === 'file' && !editing && !returned;
  const graded = result?.kind === 'file' && result.grade != null;

  // Image thumbnail for the picked file
  useEffect(() => {
    if (file && file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setPreview(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreview(null);
  }, [file]);

  async function handleSubmit() {
    if (!file || submitting) return;
    setSubmitting(true);
    try {
      let fileUrl: string | undefined;
      try { fileUrl = await LC.uploadFile(file); } catch { /* no blob configured */ }
      await LC.submitFile(learner.id, mod.id, item, { fileName: file.name, fileSize: file.size, fileType: file.type, fileUrl });
      setEditing(false);
      setFile(null);
    } finally { setSubmitting(false); }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) setFile(f);
  }

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.02em', margin: '0 0 6px' }}>{item.title}</h1>
      <div style={{ fontSize: 13, color: 'var(--ink-3)', marginBottom: 22 }}>Entrega de archivo · El instructor lo revisará</div>

      {item.file?.instructions && (
        <div style={{ padding: '14px 18px', background: 'var(--accent-soft)', borderRadius: 12, border: '1px solid var(--accent-border)', marginBottom: 20, fontSize: 15, lineHeight: 1.55 }}>
          {item.file.instructions}
        </div>
      )}

      {returned && (
        <div style={{ padding: '14px 18px', background: 'var(--bad-soft)', borderRadius: 12, border: '1px solid var(--bad)', marginBottom: 20 }}>
          <div style={{ fontWeight: 700, color: 'var(--bad)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Icon name="restore" size={16} />Devuelta para corregir
          </div>
          {result!.feedback && (
            <div style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6 }}>
              <strong>Comentarios del instructor:</strong> {result!.feedback}
            </div>
          )}
          <div style={{ fontSize: 13, color: 'var(--ink-3)', marginTop: 6 }}>Sube un nuevo archivo para reemplazar la entrega anterior.</div>
        </div>
      )}

      {submitted && graded && (
        <div style={{ padding: '14px 18px', background: 'var(--good-soft)', borderRadius: 12, border: '1px solid var(--good)', marginBottom: 20 }}>
          <div style={{ fontWeight: 700, color: 'var(--good)', marginBottom: 4 }}>Calificada: {result!.grade}/{item.file?.maxScore}</div>
          {result!.feedback && (
            <div style={{ fontSize: 14, color: 'var(--ink-2)' }}>
              <strong>Comentarios del instructor:</strong> {result!.feedback}
            </div>
          )}
        </div>
      )}

      {editing && (
        <div style={{ padding: '12px 16px', background: 'var(--accent-soft)', borderRadius: 10, marginBottom: 16, fontSize: 13.5, color: 'var(--accent)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon name="edit" size={15} />Estás subiendo una nueva entrega. La anterior se reemplazará.
        </div>
      )}

      {submitted ? (
        <div>
          <div style={{ padding: '16px 18px', background: 'var(--warn-soft)', borderRadius: 12, border: '1px solid var(--warn)' }}>
            {result?.grade == null && <div style={{ fontWeight: 700, color: 'var(--warn)', marginBottom: 6 }}>Archivo entregado — pendiente de revisión</div>}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
              <Icon name="file" size={16} />{result?.fileName} <span style={{ color: 'var(--ink-3)' }}>{fmtBytes(result?.fileSize)}</span>
            </div>
          </div>
          {graded && (
            <div style={{ marginTop: 14 }}>
              <Button kind="secondary" size="sm" icon="upload" onClick={() => setEditing(true)}>Entregar otro archivo</Button>
            </div>
          )}
        </div>
      ) : (
        <>
          <div onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            style={{ border: '2px dashed ' + (dragOver ? 'var(--accent)' : file ? 'var(--good)' : 'var(--border-strong)'), borderRadius: 'var(--r-lg)', background: dragOver ? 'var(--accent-soft)' : file ? 'var(--good-soft)' : 'var(--surface-2)', padding: '32px 24px', textAlign: 'center', cursor: 'pointer', transition: 'all .15s' }}>
            {preview ? (
              <div style={{ marginBottom: 10 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt={file?.name || ''} style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 10, border: '1px solid var(--border)' }} />
              </div>
            ) : (
              <Icon name={file ? 'checkCircle' : 'upload'} size={28} style={{ color: file ? 'var(--good)' : 'var(--ink-3)', marginBottom: 10 }} />
            )}
            {file ? (
              <>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{file.name}</div>
                <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>{fmtBytes(file.size)}</div>
              </>
            ) : (
              <>
                <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>Arrastra aquí tu archivo o haz clic para seleccionarlo</div>
                {item.file?.accept && <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>Tipos aceptados: {item.file.accept}</div>}
              </>
            )}
            <input ref={inputRef} type="file" accept={item.file?.accept} style={{ display: 'none' }} onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} />
          </div>
          {submitting && (
            <div style={{ marginTop: 12 }}>
              <div className="upload-indeterminate" style={{ height: 8, borderRadius: 99, border: '1px solid var(--accent-border)' }} />
              <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 5, fontWeight: 600 }}>Subiendo {file?.name}…</div>
            </div>
          )}
          {(file || editing) && (
            <div style={{ marginTop: 14, display: 'flex', gap: 10 }}>
              {file && <Button onClick={handleSubmit} disabled={submitting} size="lg">{submitting ? 'Subiendo…' : 'Entregar archivo'}</Button>}
              {file && !submitting && <Button kind="ghost" onClick={() => setFile(null)}>Cambiar archivo</Button>}
              {editing && <Button kind="ghost" onClick={() => { setEditing(false); setFile(null); }}>Cancelar</Button>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
