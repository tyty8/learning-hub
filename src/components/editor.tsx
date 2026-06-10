'use client';

import React, { useState } from 'react';
import { Icon, Button, Card, Input, Textarea, Field, Modal, Segmented, SectionTitle, EmptyState, ImagePlaceholder, TabBar } from './ui';
import type { AppState, Module, ModuleItem, MCQuestion, User } from '@/types';
import { LC } from '@/lib/store';
import { renderMarkdown } from '@/lib/markdown';

const COLORS = ['#1f6feb', '#7c3aed', '#db2777', '#d97706', '#059669', '#0891b2', '#dc2626', '#64748b'];
const EMOJIS = ['📘', '🎓', '🚀', '⭐', '🔥', '💡', '🧠', '📊', '🛠️', '🎯', '🌱', '✅'];

/* ---------- LandingEditor ---------- */
function LandingEditor({ mod }: { mod: Module }) {
  const l = mod.landing || {};
  const [title, setTitle] = useState(l.title || mod.title);
  const [tagline, setTagline] = useState(l.tagline || '');
  const [intro, setIntro] = useState(l.intro || '');
  const [heroSrc, setHeroSrc] = useState(l.heroSrc || '');
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const [saving, setSaving] = useState(false);
  const modId = mod.id;

  async function save() {
    setSaving(true);
    try { await LC.updateLanding(modId, { title, tagline, intro, heroSrc }); }
    finally { setSaving(false); }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginBottom: 18 }}>
        <Segmented value={tab} onChange={(v) => setTab(v as 'edit' | 'preview')} options={[{ value: 'edit', label: 'Editar', icon: 'edit' }, { value: 'preview', label: 'Vista previa', icon: 'eye' }]} size="sm" />
        <Button size="sm" onClick={save} disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</Button>
      </div>
      {tab === 'edit' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Título de la landing"><Input value={title} onChange={setTitle} /></Field>
          <Field label="Tagline"><Input value={tagline} onChange={setTagline} placeholder="Una breve descripción atractiva…" /></Field>
          <Field label="URL de imagen de portada"><Input value={heroSrc} onChange={setHeroSrc} placeholder="https://…" /></Field>
          <Field label="Introducción (Markdown)" hint="Usa # para títulos, **negrita**, *cursiva*, listas, etc.">
            <Textarea value={intro} onChange={setIntro} style={{ minHeight: 220, fontFamily: 'var(--mono)', fontSize: 13.5 }} />
          </Field>
        </div>
      ) : (
        <div>
          <ImagePlaceholder src={heroSrc} label="Imagen de portada" height={180} style={{ marginBottom: 20 }} />
          <h1 style={{ fontSize: 26, fontWeight: 800, margin: '0 0 6px', letterSpacing: '-.02em' }}>{title}</h1>
          {tagline && <p style={{ fontSize: 16.5, color: 'var(--ink-2)', margin: '0 0 20px' }}>{tagline}</p>}
          {intro && <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(intro) }} />}
        </div>
      )}
    </div>
  );
}

/* ---------- LessonEditor ---------- */
function LessonEditor({ mod, item }: { mod: Module; item: ModuleItem }) {
  const modId = mod.id;
  const [title, setTitle] = useState(item.title || '');
  const [body, setBody] = useState(item.lesson?.body || '');
  const [videoUrl, setVideoUrl] = useState(item.lesson?.videoUrl || '');
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try { await LC.updateItem(modId, item.id, { title, lesson: { body, videoUrl } }); }
    finally { setSaving(false); }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginBottom: 18 }}>
        <Segmented value={tab} onChange={(v) => setTab(v as 'edit' | 'preview')} options={[{ value: 'edit', label: 'Editar', icon: 'edit' }, { value: 'preview', label: 'Vista previa', icon: 'eye' }]} size="sm" />
        <Button size="sm" onClick={save} disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</Button>
      </div>
      {tab === 'edit' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Título de la lección"><Input value={title} onChange={setTitle} /></Field>
          <Field label="URL de vídeo (YouTube, Vimeo…)"><Input value={videoUrl} onChange={setVideoUrl} placeholder="https://www.youtube.com/embed/…" /></Field>
          <Field label="Contenido (Markdown)" hint="Markdown completo soportado">
            <Textarea value={body} onChange={setBody} style={{ minHeight: 280, fontFamily: 'var(--mono)', fontSize: 13.5 }} />
          </Field>
        </div>
      ) : (
        <div>
          <h2 style={{ margin: '0 0 16px', fontSize: 22, fontWeight: 800, letterSpacing: '-.02em' }}>{title}</h2>
          {videoUrl && (
            <div style={{ position: 'relative', paddingBottom: '56.25%', borderRadius: 12, overflow: 'hidden', marginBottom: 20, background: '#000' }}>
              <iframe src={videoUrl} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }} allowFullScreen />
            </div>
          )}
          <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }} />
        </div>
      )}
    </div>
  );
}

/* ---------- MCEditor ---------- */
function MCEditor({ mod, item }: { mod: Module; item: ModuleItem }) {
  const modId = mod.id;
  const [title, setTitle] = useState(item.title || '');
  const [passPct, setPassPct] = useState(String(item.mc?.passPct ?? 70));
  const [questions, setQuestions] = useState<MCQuestion[]>(
    item.mc?.questions || [{ text: '', options: ['', ''], correct: 0 }]
  );
  const [saving, setSaving] = useState(false);

  function addQ() { setQuestions([...questions, { text: '', options: ['', ''], correct: 0 }]); }
  function removeQ(i: number) { setQuestions(questions.filter((_, idx) => idx !== i)); }
  function setQField<K extends keyof MCQuestion>(qi: number, field: K, val: MCQuestion[K]) {
    setQuestions(questions.map((q, i) => i === qi ? { ...q, [field]: val } : q));
  }
  function setOption(qi: number, oi: number, val: string) {
    setQuestions(questions.map((q, i) => i === qi ? { ...q, options: q.options.map((o, j) => j === oi ? val : o) } : q));
  }
  function addOption(qi: number) {
    setQuestions(questions.map((q, i) => i === qi ? { ...q, options: [...q.options, ''] } : q));
  }
  function removeOption(qi: number, oi: number) {
    setQuestions(questions.map((q, i) => i === qi ? { ...q, options: q.options.filter((_, j) => j !== oi), correct: Math.min(q.correct, q.options.length - 2) } : q));
  }

  async function save() {
    setSaving(true);
    try { await LC.updateItem(modId, item.id, { title, mc: { passPct: parseInt(passPct) || 70, questions } }); }
    finally { setSaving(false); }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 18 }}>
        <Button size="sm" onClick={save} disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</Button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 14 }}>
          <Field label="Título de la prueba" style={{ flex: 1 }}><Input value={title} onChange={setTitle} /></Field>
          <Field label="% para aprobar" style={{ width: 120 }}><Input value={passPct} onChange={setPassPct} type="number" min={0} max={100} /></Field>
        </div>
        {questions.map((q, qi) => (
          <Card key={qi} pad={16} style={{ border: '1px solid var(--border-strong)' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', letterSpacing: '.04em' }}>PREGUNTA {qi + 1}</span>
              {questions.length > 1 && <button onClick={() => removeQ(qi)} style={{ border: 'none', background: 'none', color: 'var(--bad)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, cursor: 'pointer' }}><Icon name="trash" size={13} />Eliminar</button>}
            </div>
            <Field label="Enunciado" style={{ marginBottom: 12 }}>
              <Textarea value={q.text} onChange={(v) => setQField(qi, 'text', v)} style={{ minHeight: 72, fontFamily: 'inherit' }} placeholder="Escribe la pregunta…" />
            </Field>
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 8 }}>Opciones (marca la correcta)</div>
              {q.options.map((opt, oi) => (
                <div key={oi} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <button onClick={() => setQField(qi, 'correct', oi)} style={{ width: 22, height: 22, borderRadius: '50%', border: '2px solid ' + (q.correct === oi ? 'var(--accent)' : 'var(--border-strong)'), background: q.correct === oi ? 'var(--accent)' : 'transparent', flex: 'none', cursor: 'pointer' }} />
                  <Input value={opt} onChange={(v) => setOption(qi, oi, v)} placeholder={`Opción ${oi + 1}`} style={{ flex: 1 }} />
                  {q.options.length > 2 && <button onClick={() => removeOption(qi, oi)} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', cursor: 'pointer', display: 'flex' }}><Icon name="x" size={14} /></button>}
                </div>
              ))}
              {q.options.length < 6 && <button onClick={() => addOption(qi)} style={{ border: '1px dashed var(--border-strong)', background: 'transparent', color: 'var(--ink-3)', padding: '6px 12px', borderRadius: 7, fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="plus" size={14} />Añadir opción</button>}
            </div>
            <Field label="Explicación (opcional)">
              <Input value={q.explanation || ''} onChange={(v) => setQField(qi, 'explanation', v)} placeholder="Se mostrará tras responder…" />
            </Field>
          </Card>
        ))}
        <button onClick={addQ} style={{ border: '2px dashed var(--border-strong)', background: 'var(--surface-2)', color: 'var(--ink-3)', padding: '14px', borderRadius: 'var(--r-lg)', fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Icon name="plus" size={16} />Añadir pregunta
        </button>
      </div>
    </div>
  );
}

/* ---------- OpenEditor ---------- */
function OpenEditor({ mod, item }: { mod: Module; item: ModuleItem }) {
  const modId = mod.id;
  const [title, setTitle] = useState(item.title || '');
  const [prompt, setPrompt] = useState(item.open?.prompt || '');
  const [maxScore, setMaxScore] = useState(String(item.open?.maxScore ?? 100));
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try { await LC.updateItem(modId, item.id, { title, open: { prompt, maxScore: parseInt(maxScore) || 100 } }); }
    finally { setSaving(false); }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 18 }}>
        <Button size="sm" onClick={save} disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</Button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="Título"><Input value={title} onChange={setTitle} /></Field>
        <Field label="Pregunta / Enunciado">
          <Textarea value={prompt} onChange={setPrompt} style={{ minHeight: 120, fontFamily: 'inherit' }} placeholder="Describe qué debe responder el estudiante…" />
        </Field>
        <Field label="Puntuación máxima" style={{ width: 150 }}>
          <Input value={maxScore} onChange={setMaxScore} type="number" min={1} />
        </Field>
      </div>
    </div>
  );
}

/* ---------- FileEditor ---------- */
function FileEditor({ mod, item }: { mod: Module; item: ModuleItem }) {
  const modId = mod.id;
  const [title, setTitle] = useState(item.title || '');
  const [instructions, setInstructions] = useState(item.file?.instructions || '');
  const [maxScore, setMaxScore] = useState(String(item.file?.maxScore ?? 100));
  const [accept, setAccept] = useState(item.file?.accept || '');
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try { await LC.updateItem(modId, item.id, { title, file: { instructions, maxScore: parseInt(maxScore) || 100, accept } }); }
    finally { setSaving(false); }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 18 }}>
        <Button size="sm" onClick={save} disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</Button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="Título"><Input value={title} onChange={setTitle} /></Field>
        <Field label="Instrucciones">
          <Textarea value={instructions} onChange={setInstructions} style={{ minHeight: 120, fontFamily: 'inherit' }} placeholder="Explica qué archivo debe entregar el estudiante…" />
        </Field>
        <div style={{ display: 'flex', gap: 14 }}>
          <Field label="Tipos de archivo aceptados" style={{ flex: 1 }}>
            <Input value={accept} onChange={setAccept} placeholder=".pdf,.docx,image/*" />
          </Field>
          <Field label="Puntuación máxima" style={{ width: 150 }}>
            <Input value={maxScore} onChange={setMaxScore} type="number" min={1} />
          </Field>
        </div>
      </div>
    </div>
  );
}

/* ---------- PeopleTab (assign users, with bulk selection) ---------- */
function PeopleTab({ mod, state }: { mod: Module; state: AppState }) {
  const modId = mod.id;
  const learners = state.users.filter((u) => u.role === 'learner');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const enrolled = learners.filter((u) => u.assignedModules?.includes(modId)).length;
  const allSelected = selected.size === learners.length && learners.length > 0;

  function toggleSel(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  }

  async function bulk(action: 'add' | 'remove') {
    if (selected.size === 0 || busy) return;
    setBusy(true);
    try {
      await LC.bulkEnroll(modId, [...selected], action);
      setSelected(new Set());
    } finally { setBusy(false); }
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 14, color: 'var(--ink-3)', flex: 1 }}>
          {enrolled} de {learners.length} estudiantes inscritos
        </div>
        <Button kind="ghost" size="sm" onClick={() => setSelected(allSelected ? new Set() : new Set(learners.map((u) => u.id)))}>
          {allSelected ? 'Deseleccionar todos' : 'Seleccionar todos'}
        </Button>
        {selected.size > 0 && (
          <>
            <Button kind="soft" size="sm" icon="plus" disabled={busy} onClick={() => bulk('add')}>
              Inscribir ({selected.size})
            </Button>
            <Button kind="danger" size="sm" icon="x" disabled={busy} onClick={() => bulk('remove')}>
              Quitar ({selected.size})
            </Button>
          </>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {learners.map((u) => {
          const assigned = u.assignedModules?.includes(modId);
          const isSel = selected.has(u.id);
          return (
            <div key={u.id} onClick={() => toggleSel(u.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', background: isSel ? 'var(--accent-soft)' : 'var(--surface-2)', borderRadius: 10, border: '1px solid ' + (isSel ? 'var(--accent)' : 'var(--border)'), cursor: 'pointer' }}>
              <input type="checkbox" checked={isSel} onChange={() => toggleSel(u.id)} onClick={(e) => e.stopPropagation()} style={{ width: 16, height: 16, accentColor: 'var(--accent)', cursor: 'pointer' }} />
              <div style={{ width: 34, height: 34, borderRadius: '50%', background: u.color || 'var(--accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 14 }}>
                {u.name.slice(0, 1).toUpperCase()}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{u.name}</div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{u.title || u.email || 'Estudiante'}</div>
              </div>
              {assigned && <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--good)', display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="check" size={13} stroke={2.5} />Inscrito</span>}
              <Button kind={assigned ? 'danger' : 'soft'} size="sm" onClick={(e) => { e.stopPropagation(); LC.toggleAssign(u.id, modId); }}>
                {assigned ? 'Quitar' : 'Inscribir'}
              </Button>
            </div>
          );
        })}
        {learners.length === 0 && <EmptyState icon="users" title="No hay estudiantes" />}
      </div>
    </div>
  );
}

/* ---------- Module settings ---------- */
function ModuleSettings({ mod, onDelete, onArchive, onPublish }: { mod: Module; onDelete: () => void; onArchive: () => void; onPublish: () => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', padding: 18 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 700 }}>Visibilidad</h3>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{mod.published ? 'Publicado' : 'Borrador'}</div>
            <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>{mod.published ? 'Visible para los estudiantes' : 'Solo visible por admins'}</div>
          </div>
          <Button kind={mod.published ? 'secondary' : 'primary'} onClick={onPublish}>{mod.published ? 'Despublicar' : 'Publicar'}</Button>
        </div>
      </div>
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', padding: 18 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 700 }}>Zona de peligro</h3>
        <div style={{ display: 'flex', gap: 10 }}>
          <Button kind="secondary" icon="archive" onClick={onArchive}>{mod.archived ? 'Restaurar' : 'Archivar'}</Button>
          <Button kind="danger" icon="trash" onClick={onDelete}>Eliminar módulo</Button>
        </div>
      </div>
    </div>
  );
}

/* ---------- ModuleHeader (title/emoji/color inline edit) ---------- */
function ModuleHeader({ mod }: { mod: Module }) {
  const [editOpen, setEditOpen] = useState(false);
  const [title, setTitle] = useState(mod.title);
  const [color, setColor] = useState(mod.color || COLORS[0]);
  const [emoji, setEmoji] = useState(mod.emoji || '📘');
  const modId = mod.id;

  async function save() {
    await LC.updateModule(modId, { title, color, emoji });
    setEditOpen(false);
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
      <div style={{ width: 32, height: 32, borderRadius: 8, background: mod.color || 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>{mod.emoji || '📘'}</div>
      <span style={{ fontSize: 17, fontWeight: 700 }}>{mod.title}</span>
      <button onClick={() => setEditOpen(true)} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', display: 'flex', cursor: 'pointer', padding: 4 }}><Icon name="edit" size={15} /></button>
      {!mod.published && <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 99, background: 'var(--warn-soft)', color: 'var(--warn)' }}>Borrador</span>}

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Editar módulo"
        footer={<><Button kind="ghost" onClick={() => setEditOpen(false)}>Cancelar</Button><Button onClick={save}>Guardar</Button></>}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Field label="Título"><Input value={title} onChange={setTitle} autoFocus /></Field>
          <Field label="Emoji">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {EMOJIS.map((e) => (
                <button key={e} onClick={() => setEmoji(e)} style={{ width: 38, height: 38, borderRadius: 8, border: '2px solid ' + (emoji === e ? 'var(--accent)' : 'var(--border)'), background: 'var(--surface-2)', fontSize: 20, cursor: 'pointer' }}>{e}</button>
              ))}
            </div>
          </Field>
          <Field label="Color">
            <div style={{ display: 'flex', gap: 8 }}>
              {COLORS.map((c) => (
                <button key={c} onClick={() => setColor(c)} style={{ width: 28, height: 28, borderRadius: '50%', background: c, border: '3px solid ' + (color === c ? 'var(--ink)' : 'transparent'), cursor: 'pointer' }} />
              ))}
            </div>
          </Field>
        </div>
      </Modal>
    </div>
  );
}

/* ---------- AdminModuleEditor ---------- */
type MainTab = 'landing' | 'content' | 'people' | 'settings';
export function AdminModuleEditor({ state, moduleId, onBack, onPreview }: { state: AppState; moduleId: string; onBack: () => void; onPreview?: () => void }) {
  const mod = state.modules.find((m) => m.id === moduleId);
  const [tab, setTab] = useState<MainTab>('content');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(mod?.items[0]?.id || null);

  if (!mod) return <EmptyState icon="modules" title="Módulo no encontrado" action={<Button onClick={onBack}>Volver</Button>} />;

  const selectedItem = mod.items.find((it) => it.id === selectedItemId);
  const modId = mod.id;

  async function handleAddLesson() {
    const id = await LC.addLesson(modId);
    setSelectedItemId(id);
  }
  async function handleAddTest(type: 'mc' | 'open' | 'file') {
    const id = await LC.addTest(modId, type);
    setSelectedItemId(id);
  }

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <button onClick={onBack} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, cursor: 'pointer' }}>
          <Icon name="chevL" size={16} />Módulos
        </button>
        <span style={{ color: 'var(--border-strong)' }}>/</span>
        <ModuleHeader mod={mod} />
        {onPreview && (
          <Button kind="secondary" size="sm" icon="eye" onClick={onPreview}>Vista de estudiante</Button>
        )}
        <Button
          kind={mod.published ? 'secondary' : 'primary'}
          size="sm"
          onClick={() => LC.updateModule(modId, { published: !mod.published })}
        >
          {mod.published ? 'Despublicar' : 'Publicar'}
        </Button>
      </div>

      <TabBar tabs={[['landing', 'Landing', 'image'], ['content', 'Contenido', 'list'], ['people', 'Personas', 'users'], ['settings', 'Ajustes', 'settings']]} active={tab} onChange={(k) => setTab(k as MainTab)} />

      {tab === 'landing' && <LandingEditor mod={mod} />}

      {tab === 'content' && (
        <div style={{ display: 'flex', gap: 20 }}>
          <div style={{ width: 260, flex: 'none' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
              {mod.items.map((it, idx) => {
                const active = it.id === selectedItemId;
                const typeIcon = it.type === 'lesson' ? 'book' : it.type === 'mc' ? 'radio' : it.type === 'open' ? 'text' : 'upload';
                const typeBadge = it.type === 'lesson' ? '' : it.type === 'mc' ? 'MC' : it.type === 'open' ? 'Abierta' : 'Archivo';
                return (
                  <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <div onClick={() => setSelectedItemId(it.id)} style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 9, padding: '10px 12px', borderRadius: 9, cursor: 'pointer', background: active ? 'var(--accent-soft)' : 'var(--surface-2)', border: '1px solid ' + (active ? 'var(--accent-border)' : 'var(--border)'), color: active ? 'var(--accent)' : 'var(--ink)', overflow: 'hidden' }}>
                      <Icon name={typeIcon} size={15} />
                      <span style={{ fontSize: 13.5, fontWeight: 600, flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.title || 'Sin título'}</span>
                      {typeBadge && <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--ink-3)', flex: 'none' }}>{typeBadge}</span>}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 1, marginLeft: 2 }}>
                      <button onClick={() => LC.moveItem(modId, it.id, -1)} disabled={idx === 0} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', padding: '3px 4px', cursor: 'pointer', display: 'flex' }}><Icon name="up" size={12} /></button>
                      <button onClick={() => LC.moveItem(modId, it.id, 1)} disabled={idx === mod.items.length - 1} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', padding: '3px 4px', cursor: 'pointer', display: 'flex' }}><Icon name="down" size={12} /></button>
                    </div>
                    <button onClick={() => { if (confirm('¿Eliminar este elemento?')) { LC.deleteItem(modId, it.id); setSelectedItemId(mod.items.find((x) => x.id !== it.id)?.id || null); } }} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', padding: '3px 6px', cursor: 'pointer', display: 'flex' }}><Icon name="trash" size={13} /></button>
                  </div>
                );
              })}
              {mod.items.length === 0 && <div style={{ fontSize: 13, color: 'var(--ink-3)', textAlign: 'center', padding: '20px 0' }}>Sin elementos</div>}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <Button kind="secondary" icon="plus" size="sm" onClick={handleAddLesson} style={{ width: '100%', justifyContent: 'flex-start' }}>Añadir lección</Button>
              <div style={{ display: 'flex', gap: 5 }}>
                <Button kind="soft" size="sm" onClick={() => handleAddTest('mc')} style={{ flex: 1 }}>MC</Button>
                <Button kind="soft" size="sm" onClick={() => handleAddTest('open')} style={{ flex: 1 }}>Abierta</Button>
                <Button kind="soft" size="sm" onClick={() => handleAddTest('file')} style={{ flex: 1 }}>Archivo</Button>
              </div>
            </div>
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            {selectedItem ? (
              selectedItem.type === 'lesson' ? <LessonEditor mod={mod} item={selectedItem} /> :
              selectedItem.type === 'mc' ? <MCEditor mod={mod} item={selectedItem} /> :
              selectedItem.type === 'open' ? <OpenEditor mod={mod} item={selectedItem} /> :
              <FileEditor mod={mod} item={selectedItem} />
            ) : (
              <EmptyState icon="list" title="Selecciona un elemento" sub="o añade una lección o prueba" />
            )}
          </div>
        </div>
      )}

      {tab === 'people' && <PeopleTab mod={mod} state={state} />}

      {tab === 'settings' && (
        <div style={{ maxWidth: 560 }}>
          <ModuleSettings
            mod={mod}
            onDelete={async () => { if (!confirm(`¿Eliminar el módulo "${mod.title}"?`)) return; await LC.deleteModule(modId); onBack(); }}
            onArchive={() => LC.updateModule(modId, { archived: !mod.archived })}
            onPublish={() => LC.updateModule(modId, { published: !mod.published })}
          />
        </div>
      )}
    </div>
  );
}
