'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Icon, Button, Card, Badge, Avatar, ProgressBar, Ring, Textarea, Field, EmptyState, ImagePlaceholder, fmtBytes } from './ui';
import type { AppState, User, Module, ModuleItem, TestResult } from '@/types';
import { LC, moduleProgress } from '@/lib/store';
import { renderMarkdown } from '@/lib/markdown';
import { dueInfo } from '@/lib/analytics';
import { getDraft, setDraft, clearDraft, getLastActivity, setLastActivity } from '@/lib/prefs';
import { CertificateButton } from './certificate';

/* ---------- helpers ---------- */
function isDone(state: AppState, userId: string, moduleId: string, itemId: string): boolean {
  return state.progress[userId]?.[moduleId]?.completed?.includes(itemId) ?? false;
}

function getResult(state: AppState, userId: string, itemId: string): TestResult | undefined {
  return state.results?.[userId]?.[itemId];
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
export function LearnerHome({ state, learner, onOpenModule, onOpenItem }: { state: AppState; learner: User; onOpenModule: (modId: string) => void; onOpenItem?: (modId: string, itemId: string) => void }) {
  const assigned = state.modules.filter((m) => learner.assignedModules?.includes(m.id) && !m.archived && m.published);
  const finished = assigned.filter((m) => moduleProgress(state, learner.id, m.id).pct === 100);

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }} data-tour="learner-home">
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 28 }}>
        <Avatar user={learner} size={48} ring />
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', letterSpacing: '.06em', textTransform: 'uppercase' }}>Bienvenido/a de vuelta</div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: '-.025em' }}>{learner.name}</h1>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 16 }}>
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

      {assigned.length === 0 ? (
        <EmptyState icon="book" title="Sin módulos asignados" sub="Tu administrador te asignará módulos de formación en breve" />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 18 }}>
          {assigned.map((mod) => {
            const mp = moduleProgress(state, learner.id, mod.id);
            const done = mp.pct === 100;
            const due = done ? null : dueInfo(learner.dueDates?.[mod.id]);
            return (
              <Card key={mod.id} pad={0} hover onClick={() => onOpenModule(mod.id)} style={{ overflow: 'hidden', cursor: 'pointer' }}>
                <div style={{ height: 100, background: mod.color || 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 48, opacity: 0.9, position: 'relative' }}>
                  {mod.landing?.heroSrc ? (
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
                  <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 6 }}>{mp.done}/{mp.total} completados · {mp.pct}%</div>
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

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <button onClick={onBack} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, cursor: 'pointer', marginBottom: 16 }}>
        <Icon name="chevL" size={16} />Mis módulos
      </button>

      <ImagePlaceholder src={l.heroSrc} label="Imagen del módulo" height={200} style={{ marginBottom: 24 }} />

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, marginBottom: 24, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)', letterSpacing: '.06em', textTransform: 'uppercase', marginBottom: 6 }}>Módulo de formación</div>
          <h1 style={{ margin: '0 0 8px', fontSize: 30, fontWeight: 800, letterSpacing: '-.025em' }}>{l.title || mod.title}</h1>
          {l.tagline && <p style={{ margin: 0, fontSize: 17, color: 'var(--ink-2)', lineHeight: 1.45 }}>{l.tagline}</p>}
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

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', fontWeight: 700, fontSize: 14 }}>
          Contenido del módulo · {mod.items.length} elementos
        </div>
        {mod.items.map((it, idx) => {
          const done = isDone(state, learner.id, mod.id, it.id);
          const result = getResult(state, learner.id, it.id);
          const typeIcon = it.type === 'lesson' ? 'book' : it.type === 'mc' ? 'radio' : it.type === 'open' ? 'text' : 'upload';
          return (
            <div key={it.id} onClick={() => onStart(it.id)} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', borderTop: idx === 0 ? 'none' : '1px solid var(--border)', cursor: 'pointer', transition: 'background .1s' }} onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface-2)')} onMouseLeave={(e) => (e.currentTarget.style.background = '')}>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: done ? 'var(--good-soft)' : 'var(--surface-2)', border: '1px solid ' + (done ? 'var(--good)' : 'var(--border)'), display: 'flex', alignItems: 'center', justifyContent: 'center', color: done ? 'var(--good)' : 'var(--ink-3)', flex: 'none' }}>
                {done ? <Icon name="check" size={16} stroke={2.5} /> : <Icon name={typeIcon} size={16} />}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{it.title || 'Sin título'}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{it.type === 'lesson' ? 'Lección' : it.type === 'mc' ? 'Test opción múltiple' : it.type === 'open' ? 'Respuesta abierta' : 'Entrega de archivo'}</div>
              </div>
              {result?.grade != null && (
                <Badge tone={result.grade >= (it.open?.maxScore || it.file?.maxScore || 100) * 0.7 ? 'good' : 'warn'}>{result.grade}/{it.open?.maxScore || it.file?.maxScore || 100}</Badge>
              )}
              {result?.kind === 'mc' && result.scorePct != null && (
                <Badge tone={result.passed ? 'good' : 'bad'}>{result.scorePct}%</Badge>
              )}
              {result && result.grade == null && result.kind !== 'mc' && <Badge tone="warn">En revisión</Badge>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- LearnerPlayer ---------- */
export function LearnerPlayer({ state, learner, mod, itemId, onPrev, onNext, onBack }: { state: AppState; learner: User; mod: Module; itemId: string; onPrev: (() => void) | null; onNext: (() => void) | null; onBack: () => void }) {
  const item = mod.items.find((it) => it.id === itemId);

  // Remember the last place this learner was working, for the continue banner
  useEffect(() => {
    if (item) setLastActivity(learner.id, mod.id, item.id);
  }, [learner.id, mod.id, item]);

  if (!item) return <EmptyState icon="book" title="Elemento no encontrado" action={<Button onClick={onBack}>Volver</Button>} />;

  const done = isDone(state, learner.id, mod.id, item.id);
  const result = getResult(state, learner.id, item.id);
  const mp = moduleProgress(state, learner.id, mod.id);

  return (
    <div style={{ maxWidth: 780, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <button onClick={onBack} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, cursor: 'pointer' }}>
          <Icon name="chevL" size={16} />{mod.title}
        </button>
        <div style={{ flex: 1 }} />
        <div style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{mp.done}/{mp.total}</div>
        <ProgressBar pct={mp.pct} h={6} />
      </div>

      <div style={{ marginBottom: 24 }}>
        {item.type === 'lesson' && <LessonPlayer state={state} learner={learner} mod={mod} item={item} done={done} />}
        {item.type === 'mc' && <MCPlayer state={state} learner={learner} mod={mod} item={item} result={result} />}
        {item.type === 'open' && <OpenPlayer state={state} learner={learner} mod={mod} item={item} result={result} />}
        {item.type === 'file' && <FilePlayer state={state} learner={learner} mod={mod} item={item} result={result} />}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 16, borderTop: '1px solid var(--border)' }}>
        <Button kind="secondary" icon="chevL" onClick={onPrev || undefined} disabled={!onPrev}>Anterior</Button>
        <Button kind="secondary" iconR="chevR" onClick={onNext || undefined} disabled={!onNext}>Siguiente</Button>
      </div>
    </div>
  );
}

/* ---------- LessonPlayer ---------- */
function LessonPlayer({ state, learner, mod, item, done }: { state: AppState; learner: User; mod: Module; item: ModuleItem; done: boolean }) {
  async function handleDone() {
    await LC.markComplete(learner.id, mod.id, item.id);
  }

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
function MCPlayer({ state, learner, mod, item, result }: { state: AppState; learner: User; mod: Module; item: ModuleItem; result?: TestResult }) {
  const [selected, setSelected] = useState<(number | null)[]>(item.mc?.questions.map(() => null) || []);
  const [submitted, setSubmitted] = useState(result?.kind === 'mc');
  const [showResult, setShowResult] = useState(submitted);
  const [submitting, setSubmitting] = useState(false);

  const questions = item.mc?.questions || [];
  const canSubmit = selected.every((s) => s !== null);

  async function handleSubmit() {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    try {
      await LC.submitMC(learner.id, mod.id, item, selected as number[]);
      setSubmitted(true); setShowResult(true);
    } finally { setSubmitting(false); }
  }

  const res = result?.kind === 'mc' ? result : null;
  const passed = res?.passed;

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.02em', margin: '0 0 6px' }}>{item.title}</h1>
      <div style={{ fontSize: 13, color: 'var(--ink-3)', marginBottom: 22 }}>
        {questions.length} preguntas · Para aprobar: {item.mc?.passPct ?? 70}%
      </div>

      {showResult && res && (
        <div style={{ padding: '14px 18px', borderRadius: 12, marginBottom: 22, background: passed ? 'var(--good-soft)' : 'var(--bad-soft)', border: '1px solid ' + (passed ? 'var(--good)' : 'var(--bad)'), display: 'flex', alignItems: 'center', gap: 14 }}>
          <Icon name={passed ? 'checkCircle' : 'x'} size={24} style={{ color: passed ? 'var(--good)' : 'var(--bad)' }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, color: passed ? 'var(--good)' : 'var(--bad)' }}>{passed ? '¡Aprobado!' : 'No aprobado'}</div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-2)' }}>{res.correctCount}/{res.total} correctas · {res.scorePct}% · Mínimo: {item.mc?.passPct}%</div>
          </div>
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
        <div style={{ marginTop: 20 }}>
          <Button onClick={handleSubmit} disabled={!canSubmit || submitting} size="lg">
            {submitting ? 'Enviando…' : 'Enviar respuestas'}
          </Button>
        </div>
      )}
    </div>
  );
}

/* ---------- OpenPlayer ---------- */
function OpenPlayer({ state, learner, mod, item, result }: { state: AppState; learner: User; mod: Module; item: ModuleItem; result?: TestResult }) {
  const submitted = result?.kind === 'open';
  // Resubmission: a graded answer can be reopened and replaced
  const [editing, setEditing] = useState(false);
  const [answer, setAnswer] = useState(() => result?.answerText || getDraft(learner.id, item.id));
  const [submitting, setSubmitting] = useState(false);
  const [draftRestored, setDraftRestored] = useState(() => !result?.answerText && !!getDraft(learner.id, item.id));
  const canEdit = !submitted || editing;
  const graded = submitted && result?.grade != null;
  const maxScore = item.open?.maxScore || 100;
  const lowGrade = graded && (result!.grade ?? 0) < maxScore * 0.7;

  // Autosave the draft while typing (only when the field is editable)
  useEffect(() => {
    if (!canEdit) return;
    const t = setTimeout(() => setDraft(learner.id, item.id, answer), 400);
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

      {graded && !editing && (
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
      {submitted && result?.grade == null && !editing && (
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
        <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
          <Button onClick={handleSubmit} disabled={!answer.trim() || submitting} size="lg">
            {submitting ? 'Enviando…' : editing ? 'Entregar nueva respuesta' : 'Entregar respuesta'}
          </Button>
          {editing && <Button kind="ghost" onClick={() => setEditing(false)}>Cancelar</Button>}
        </div>
      )}
    </div>
  );
}

/* ---------- FilePlayer ---------- */
function FilePlayer({ state, learner, mod, item, result }: { state: AppState; learner: User; mod: Module; item: ModuleItem; result?: TestResult }) {
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const submitted = result?.kind === 'file' && !editing;
  const graded = result?.kind === 'file' && result.grade != null;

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
            <Icon name={file ? 'checkCircle' : 'upload'} size={28} style={{ color: file ? 'var(--good)' : 'var(--ink-3)', marginBottom: 10 }} />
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
          {(file || editing) && (
            <div style={{ marginTop: 14, display: 'flex', gap: 10 }}>
              {file && <Button onClick={handleSubmit} disabled={submitting} size="lg">{submitting ? 'Subiendo…' : 'Entregar archivo'}</Button>}
              {file && <Button kind="ghost" onClick={() => setFile(null)}>Cambiar archivo</Button>}
              {editing && <Button kind="ghost" onClick={() => { setEditing(false); setFile(null); }}>Cancelar</Button>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
