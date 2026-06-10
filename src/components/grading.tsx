'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Icon, Button, Card, Badge, Avatar, Input, Textarea, Field, Modal, Segmented, SectionTitle, EmptyState, relTime, fmtBytes, Select, Tooltip, ProgressBar } from './ui';
import type { AppState, User, Module, ModuleItem, TestResult } from '@/types';
import { LC } from '@/lib/store';
import { pendingSubmissions, gradedSubmissions, returnedSubmissions, type Submission } from '@/lib/analytics';

const FEEDBACK_CHIPS = [
  '¡Excelente trabajo!',
  'Buen trabajo, sigue así.',
  'Falta más detalle en la respuesta.',
  'Revisa las instrucciones y vuelve a intentarlo.',
  'Bien argumentado y completo.',
];

function FeedbackChips({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
      {FEEDBACK_CHIPS.map((c) => (
        <button key={c} onClick={() => onPick(c)} style={{ border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--ink-2)', fontSize: 12, fontWeight: 600, padding: '4px 10px', borderRadius: 99, cursor: 'pointer' }}>
          {c}
        </button>
      ))}
    </div>
  );
}

/* ---------- score input with attached max ---------- */
function ScoreField({ value, onChange, max, autoFocus }: { value: string; onChange: (v: string) => void; max: number; autoFocus?: boolean }) {
  const n = parseInt(value);
  const invalid = value.trim() !== '' && (isNaN(n) || n < 0 || n > max);
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
        <Input value={value} onChange={onChange} type="number" min={0} max={max} autoFocus={autoFocus}
          style={{ borderTopRightRadius: 0, borderBottomRightRadius: 0, borderColor: invalid ? 'var(--bad)' : undefined, width: 86 }} />
        <span style={{ padding: '10px 12px', fontSize: 14, fontWeight: 700, color: 'var(--ink-3)', background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderLeft: 'none', borderRadius: '0 var(--r-sm) var(--r-sm) 0', whiteSpace: 'nowrap' }}>/ {max}</span>
      </div>
      {invalid && <div style={{ fontSize: 12, color: 'var(--bad)', marginTop: 4, fontWeight: 600 }}>Entre 0 y {max}</div>}
    </div>
  );
}

/* ---------- GradingPage ---------- */
type GradeTab = 'pending' | 'graded' | 'returned';

export function GradingPage({ state }: { state: AppState }) {
  const [tab, setTab] = useState<GradeTab>('pending');
  const [queueOpen, setQueueOpen] = useState(false);
  const [modFilter, setModFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [userFilter, setUserFilter] = useState('all');
  const [order, setOrder] = useState<'oldest' | 'newest'>('oldest');

  const pending = pendingSubmissions(state);
  const graded = gradedSubmissions(state);
  const returned = returnedSubmissions(state);

  const base = tab === 'pending' ? pending : tab === 'graded' ? graded : returned;
  const shown = useMemo(() => {
    let list = base;
    if (modFilter !== 'all') list = list.filter((s) => s.module.id === modFilter);
    if (typeFilter !== 'all') list = list.filter((s) => s.result.kind === typeFilter);
    if (userFilter !== 'all') list = list.filter((s) => s.user.id === userFilter);
    const sorted = [...list].sort((a, b) => (a.result.submittedAt || 0) - (b.result.submittedAt || 0));
    return order === 'oldest' ? sorted : sorted.reverse();
  }, [base, modFilter, typeFilter, userFilter, order]);

  const modsWithSubs = state.modules.filter((m) => [...pending, ...graded, ...returned].some((s) => s.module.id === m.id));
  const usersWithSubs = state.users.filter((u) => [...pending, ...graded, ...returned].some((s) => s.user.id === u.id));

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <SectionTitle kicker="Evaluaciones" title="Calificaciones">
        {pending.length > 0 && (
          <Button icon="play" onClick={() => setQueueOpen(true)}>Calificar en serie ({pending.length})</Button>
        )}
        <Segmented value={tab} onChange={(v) => setTab(v as GradeTab)} options={[
          { value: 'pending', label: 'Pendientes', count: pending.length },
          { value: 'graded', label: 'Calificadas' },
          ...(returned.length > 0 ? [{ value: 'returned', label: 'Devueltas', count: returned.length }] : []),
        ]} />
      </SectionTitle>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <Icon name="filter" size={14} style={{ color: 'var(--ink-3)' }} />
        <Select value={modFilter} onChange={setModFilter} options={[{ value: 'all', label: 'Todos los módulos' }, ...modsWithSubs.map((m) => ({ value: m.id, label: `${m.emoji || '📘'} ${m.title}` }))]} />
        <Select value={typeFilter} onChange={setTypeFilter} options={[{ value: 'all', label: 'Todos los tipos' }, { value: 'open', label: 'Respuesta abierta' }, { value: 'file', label: 'Archivo' }]} />
        <Select value={userFilter} onChange={setUserFilter} options={[{ value: 'all', label: 'Todos los estudiantes' }, ...usersWithSubs.map((u) => ({ value: u.id, label: u.name }))]} />
        <div style={{ flex: 1 }} />
        <Select value={order} onChange={(v) => setOrder(v as 'oldest' | 'newest')} options={[{ value: 'oldest', label: 'Más antiguas primero' }, { value: 'newest', label: 'Más recientes primero' }]} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {shown.map(({ result, user, item, module: mod }) => (
          <GradeRow key={result.id} result={result} user={user} item={item} module={mod} />
        ))}
        {shown.length === 0 && (
          <EmptyState icon={tab === 'pending' ? 'sparkle' : 'grade'}
            title={tab === 'pending' ? '✨ ¡Todo calificado!' : tab === 'returned' ? 'Sin devoluciones' : 'Sin calificaciones'}
            sub={tab === 'pending' ? 'No hay entregas pendientes de revisión' : tab === 'returned' ? 'Las entregas devueltas para corregir aparecerán aquí' : 'Las entregas calificadas aparecerán aquí'} />
        )}
      </div>

      {queueOpen && <GradeQueue state={state} onClose={() => setQueueOpen(false)} />}
    </div>
  );
}

/* ---------- Submission detail (shared by row modal and queue) ---------- */
function SubmissionDetail({ result, user, item }: { result: TestResult; user: User; item: ModuleItem }) {
  const isImage = result.fileType?.startsWith('image/');
  const isPdf = result.fileType === 'application/pdf';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Avatar user={user} size={42} />
        <div>
          <div style={{ fontWeight: 700 }}>{user.name}</div>
          <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>{relTime(result.submittedAt)}</div>
        </div>
      </div>

      {item.open?.prompt && (
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-3)', marginBottom: 6 }}>PREGUNTA</div>
          <div style={{ fontSize: 14, color: 'var(--ink-2)', fontStyle: 'italic' }}>{item.open.prompt}</div>
        </div>
      )}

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
          {result.fileUrl && isImage && (
            <div style={{ marginTop: 10, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border)', maxHeight: 280 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={result.fileUrl} alt={result.fileName} style={{ width: '100%', maxHeight: 280, objectFit: 'contain', display: 'block', background: 'var(--surface-2)' }} />
            </div>
          )}
          {result.fileUrl && isPdf && (
            <iframe src={result.fileUrl} title={result.fileName} style={{ marginTop: 10, width: '100%', height: 320, border: '1px solid var(--border)', borderRadius: 10 }} />
          )}
          {!result.fileUrl && (
            <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--ink-3)' }}>Vista previa no disponible (almacenamiento de archivos no configurado en la demo).</div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- GradeRow ---------- */
export function GradeRow({ result, user, item, module: mod }: { result: TestResult; user: User; item: ModuleItem; module: Module }) {
  const [open, setOpen] = useState(false);
  const [gradeVal, setGradeVal] = useState(String(result.grade ?? ''));
  const [feedback, setFeedback] = useState(result.feedback || '');
  const [quickVal, setQuickVal] = useState('');
  const [saving, setSaving] = useState(false);
  const maxScore = item.open?.maxScore || item.file?.maxScore || 100;
  const pending = result.grade == null && !result.returned;

  async function handleGrade() {
    const n = parseInt(gradeVal);
    if (isNaN(n) || n < 0 || n > maxScore) return;
    setSaving(true);
    try {
      await LC.gradeSubmission(user.id, item.id, n, feedback);
      setOpen(false);
    } finally { setSaving(false); }
  }

  async function handleReturn() {
    setSaving(true);
    try {
      await LC.gradeSubmission(user.id, item.id, null, feedback, true);
      setOpen(false);
    } finally { setSaving(false); }
  }

  async function quickGrade(e: React.MouseEvent) {
    e.stopPropagation();
    const n = parseInt(quickVal);
    if (isNaN(n) || n < 0 || n > maxScore || saving) return;
    setSaving(true);
    try { await LC.gradeSubmission(user.id, item.id, n, ''); }
    finally { setSaving(false); }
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
          {pending && (
            <div onClick={(e) => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Tooltip label={`Calificación rápida (máx. ${maxScore})`} side="top">
                <input value={quickVal} onChange={(e) => setQuickVal(e.target.value)} type="number" min={0} max={maxScore} placeholder={`/${maxScore}`}
                  style={{ width: 64, padding: '6px 8px', fontSize: 13, border: '1px solid var(--border-strong)', borderRadius: 7, background: 'var(--surface)', color: 'var(--ink)', fontFamily: 'inherit' }} />
              </Tooltip>
              <button onClick={quickGrade} disabled={saving || !quickVal.trim()} title="Guardar calificación rápida"
                style={{ border: 'none', background: quickVal.trim() ? 'var(--good-soft)' : 'var(--surface-2)', color: quickVal.trim() ? 'var(--good)' : 'var(--ink-faint)', borderRadius: 7, padding: 7, display: 'flex', cursor: quickVal.trim() ? 'pointer' : 'default' }}>
                <Icon name="check" size={15} stroke={2.5} />
              </button>
            </div>
          )}
          <div style={{ textAlign: 'right' }}>
            {result.returned ? <Badge tone="bad" icon="restore">Devuelta</Badge>
              : pending ? <Badge tone="warn">Pendiente</Badge>
              : <Badge tone="good">{result.grade}/{maxScore}</Badge>}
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
            <Tooltip label="Pide una nueva versión sin poner nota; el estudiante verá tus comentarios" side="top">
              <Button kind="secondary" icon="restore" onClick={handleReturn} disabled={saving || result.returned}>
                {result.returned ? 'Ya devuelta' : 'Devolver para corregir'}
              </Button>
            </Tooltip>
            <Button onClick={handleGrade} disabled={saving}>{saving ? 'Guardando…' : 'Guardar calificación'}</Button>
          </>
        }>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <SubmissionDetail result={result} user={user} item={item} />
          <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
            <Field label="Puntuación" style={{ width: 170 }}>
              <ScoreField value={gradeVal} onChange={setGradeVal} max={maxScore} />
            </Field>
            <Field label="Retroalimentación" style={{ flex: 1 }}>
              <Textarea value={feedback} onChange={setFeedback} placeholder="Comentarios para el estudiante…" style={{ minHeight: 80 }} />
              <FeedbackChips onPick={(t) => setFeedback((f) => (f ? f.trimEnd() + ' ' + t : t))} />
            </Field>
          </div>
        </div>
      </Modal>
    </>
  );
}

/* ---------- GradeQueue: step through every pending submission ---------- */
function GradeQueue({ state, onClose }: { state: AppState; onClose: () => void }) {
  // Snapshot the queue when opened; grading mutates state and would reshuffle a live list
  const [queue] = useState<Submission[]>(() => pendingSubmissions(state));
  const [idx, setIdx] = useState(0);
  const [doneCount, setDoneCount] = useState(0);
  const [gradeVal, setGradeVal] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const [lastGraded, setLastGraded] = useState<{ idx: number; sub: Submission } | null>(null);

  const sub = queue[idx];
  const maxScore = sub ? (sub.item.open?.maxScore || sub.item.file?.maxScore || 100) : 100;
  const finished = idx >= queue.length;

  useEffect(() => {
    // Reset inputs when advancing
    setGradeVal('');
    setFeedback('');
  }, [idx]);

  // Keyboard shortcuts: Ctrl/Cmd+Enter saves, Escape closes, → skips
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void saveAndNext(); }
      if (e.key === 'ArrowRight' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setIdx((i) => i + 1); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, gradeVal, feedback, saving]);

  async function saveAndNext() {
    if (!sub || saving) return;
    const n = parseInt(gradeVal);
    if (isNaN(n) || n < 0 || n > maxScore) return;
    setSaving(true);
    try {
      await LC.gradeSubmission(sub.user.id, sub.item.id, n, feedback);
      setLastGraded({ idx, sub });
      setDoneCount((c) => c + 1);
      setIdx((i) => i + 1);
    } finally { setSaving(false); }
  }

  async function undoLast() {
    if (!lastGraded || saving) return;
    setSaving(true);
    try {
      await LC.gradeSubmission(lastGraded.sub.user.id, lastGraded.sub.item.id, null, '');
      setIdx(lastGraded.idx);
      setDoneCount((c) => Math.max(0, c - 1));
      setLastGraded(null);
    } finally { setSaving(false); }
  }

  return (
    <Modal open onClose={onClose} width={640}
      title={finished ? 'Cola completada' : `Calificar en serie · ${idx + 1} de ${queue.length}`}
      footer={finished ? (
        <>
          {lastGraded && <Button kind="ghost" icon="restore" onClick={undoLast} disabled={saving}>Deshacer última</Button>}
          <Button onClick={onClose}>Cerrar</Button>
        </>
      ) : (
        <>
          {lastGraded && (
            <Tooltip label={`Anula la nota de ${lastGraded.sub.user.name} y vuelve a ella`} side="top">
              <Button kind="ghost" icon="restore" onClick={undoLast} disabled={saving}>Deshacer</Button>
            </Tooltip>
          )}
          <Button kind="ghost" onClick={onClose}>Salir</Button>
          <Button kind="secondary" iconR="chevR" onClick={() => setIdx(idx + 1)}>Omitir</Button>
          <Button onClick={saveAndNext} disabled={saving || !gradeVal.trim()}>
            {saving ? 'Guardando…' : 'Guardar y siguiente'}
          </Button>
        </>
      )}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <ProgressBar pct={queue.length ? Math.round(((finished ? queue.length : idx) / queue.length) * 100) : 0} h={7} tone={finished ? 'good' : 'accent'} />
        <span style={{ fontSize: 12, color: 'var(--ink-3)', fontWeight: 700, flex: 'none' }}>{finished ? queue.length : idx}/{queue.length}</span>
      </div>
      {finished ? (
        <EmptyState icon="checkCircle" title={doneCount > 0 ? `${doneCount} entregas calificadas` : 'Sin cambios'} sub="No quedan más entregas en esta sesión de calificación" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>{sub.module.title} › <strong style={{ color: 'var(--ink)' }}>{sub.item.title}</strong></div>
          <SubmissionDetail result={sub.result} user={sub.user} item={sub.item} />
          <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
            <Field label="Puntuación" style={{ width: 170 }}>
              <ScoreField value={gradeVal} onChange={setGradeVal} max={maxScore} autoFocus />
            </Field>
            <Field label="Retroalimentación" style={{ flex: 1 }}>
              <Textarea value={feedback} onChange={setFeedback} placeholder="Comentarios para el estudiante…" style={{ minHeight: 80 }} />
              <FeedbackChips onPick={(t) => setFeedback((f) => (f ? f.trimEnd() + ' ' + t : t))} />
            </Field>
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>
            Atajos: <strong>Ctrl+Enter</strong> guarda y avanza · <strong>Ctrl+→</strong> omite · <strong>Esc</strong> sale
          </div>
        </div>
      )}
    </Modal>
  );
}
