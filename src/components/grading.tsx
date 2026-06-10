'use client';

import React, { useEffect, useState } from 'react';
import { Icon, Button, Card, Badge, Avatar, Input, Textarea, Field, Modal, Segmented, SectionTitle, EmptyState, relTime, fmtBytes } from './ui';
import type { AppState, User, Module, ModuleItem, TestResult } from '@/types';
import { LC } from '@/lib/store';
import { pendingSubmissions, gradedSubmissions, type Submission } from '@/lib/analytics';

/* ---------- GradingPage ---------- */
export function GradingPage({ state }: { state: AppState }) {
  const [tab, setTab] = useState<'pending' | 'graded'>('pending');
  const [queueOpen, setQueueOpen] = useState(false);
  const pending = pendingSubmissions(state);
  const graded = gradedSubmissions(state);

  const shown = tab === 'pending' ? pending : graded;

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <SectionTitle kicker="Evaluaciones" title="Calificaciones">
        {pending.length > 0 && (
          <Button icon="play" onClick={() => setQueueOpen(true)}>Calificar en serie ({pending.length})</Button>
        )}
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

      {queueOpen && <GradeQueue state={state} onClose={() => setQueueOpen(false)} />}
    </div>
  );
}

/* ---------- Submission detail (shared by row modal and queue) ---------- */
function SubmissionDetail({ result, user, item }: { result: TestResult; user: User; item: ModuleItem }) {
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
          <SubmissionDetail result={result} user={user} item={item} />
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

/* ---------- GradeQueue: step through every pending submission ---------- */
function GradeQueue({ state, onClose }: { state: AppState; onClose: () => void }) {
  // Snapshot the queue when opened; grading mutates state and would reshuffle a live list
  const [queue] = useState<Submission[]>(() => pendingSubmissions(state));
  const [idx, setIdx] = useState(0);
  const [doneCount, setDoneCount] = useState(0);
  const [gradeVal, setGradeVal] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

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
      setDoneCount((c) => c + 1);
      setIdx((i) => i + 1);
    } finally { setSaving(false); }
  }

  return (
    <Modal open onClose={onClose} width={640}
      title={finished ? 'Cola completada' : `Calificar en serie · ${idx + 1} de ${queue.length}`}
      footer={finished ? (
        <Button onClick={onClose}>Cerrar</Button>
      ) : (
        <>
          <Button kind="ghost" onClick={onClose}>Salir</Button>
          <Button kind="secondary" iconR="chevR" onClick={() => setIdx(idx + 1)}>Omitir</Button>
          <Button onClick={saveAndNext} disabled={saving || !gradeVal.trim()}>
            {saving ? 'Guardando…' : 'Guardar y siguiente'}
          </Button>
        </>
      )}>
      {finished ? (
        <EmptyState icon="checkCircle" title={doneCount > 0 ? `${doneCount} entregas calificadas` : 'Sin cambios'} sub="No quedan más entregas en esta sesión de calificación" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>{sub.module.title} › <strong style={{ color: 'var(--ink)' }}>{sub.item.title}</strong></div>
          <SubmissionDetail result={sub.result} user={sub.user} item={sub.item} />
          <div style={{ display: 'flex', gap: 14 }}>
            <Field label={`Puntuación (máx. ${maxScore})`} style={{ width: 140 }}>
              <Input value={gradeVal} onChange={setGradeVal} type="number" min={0} max={maxScore} autoFocus />
            </Field>
            <Field label="Retroalimentación" style={{ flex: 1 }}>
              <Textarea value={feedback} onChange={setFeedback} placeholder="Comentarios para el estudiante…" style={{ minHeight: 80 }} />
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
