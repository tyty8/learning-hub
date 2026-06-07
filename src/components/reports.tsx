'use client';

import React, { useState } from 'react';
import { Icon, Badge, Card, Segmented, SectionTitle, Avatar, ProgressBar, Ring, EmptyState } from './ui';
import type { AppState, User, Module, TestResult } from '@/types';
import { moduleProgress } from '@/lib/store';

/* ---------- math helpers ---------- */
function scoreOf(state: AppState, userId: string, itemId: string): number | null {
  const r = state.results?.[userId]?.[itemId];
  if (!r) return null;
  if (r.kind === 'mc') return r.scorePct ?? null;
  if (r.grade != null) {
    const mod = state.modules.find((m) => m.items.some((it) => it.id === itemId));
    const item = mod?.items.find((it) => it.id === itemId);
    const max = item?.open?.maxScore || item?.file?.maxScore || 100;
    return Math.round((r.grade / max) * 100);
  }
  return null;
}

function allAttempts(state: AppState, userId: string): Array<{ result: TestResult; itemId: string }> {
  return Object.entries(state.results?.[userId] || {}).map(([itemId, result]) => ({ result, itemId }));
}

function moduleReport(state: AppState, mod: Module) {
  const learners = state.users.filter((u) => u.role === 'learner' && u.assignedModules?.includes(mod.id));
  const pcts = learners.map((u) => moduleProgress(state, u.id, mod.id).pct);
  const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
  const done = pcts.filter((p) => p === 100).length;
  return { learners, avg, done };
}

/* ---------- Chart primitives ---------- */
function Donut({ pct, size = 80, label }: { pct: number; size?: number; label?: string }) {
  return <Ring pct={pct} size={size} stroke={9} label={label !== undefined ? label : pct + '%'} />;
}

interface BarData { label: string; value: number; max?: number; tone?: 'accent' | 'good' | 'warn' | 'bad'; }
function Bars({ data, height = 140, labelKey = 'label' }: { data: BarData[]; height?: number; labelKey?: string }) {
  const max = Math.max(...data.map((d) => d.max ?? d.value), 100);
  const colors = { accent: 'var(--accent)', good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)' };
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', height, paddingBottom: 22, position: 'relative' }}>
      {data.map((d, i) => {
        const pct = (d.value / max) * 100;
        const color = colors[d.tone || 'accent'];
        return (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-2)' }}>{d.value}</div>
            <div style={{ width: '100%', background: color, borderRadius: 5, height: Math.max(pct, 3) + '%', transition: 'height .5s cubic-bezier(.2,.8,.2,1)', minHeight: 4 }} />
            <div style={{ position: 'absolute', bottom: 0, fontSize: 11, color: 'var(--ink-3)', textAlign: 'center', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.label}</div>
          </div>
        );
      })}
    </div>
  );
}

interface ColData { label: string; pct: number; sub?: string; tone?: 'accent' | 'good' | 'warn'; }
function Columns({ data }: { data: ColData[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {data.map((d, i) => {
        const tone = d.tone || (d.pct >= 80 ? 'good' : d.pct >= 50 ? 'accent' : 'warn');
        return (
          <div key={i}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 5 }}>
              <span style={{ fontSize: 13.5, fontWeight: 600 }}>{d.label}</span>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: tone === 'good' ? 'var(--good)' : tone === 'warn' ? 'var(--warn)' : 'var(--accent)' }}>{d.pct}%</span>
                {d.sub && <div style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>{d.sub}</div>}
              </div>
            </div>
            <ProgressBar pct={d.pct} h={8} tone={tone === 'good' ? 'good' : 'accent'} />
          </div>
        );
      })}
    </div>
  );
}

function KpiTile({ label, value, sub, icon }: { label: string; value: React.ReactNode; sub?: string; icon?: string }) {
  return (
    <Card style={{ flex: 1, minWidth: 120 }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-3)', letterSpacing: '.04em', textTransform: 'uppercase', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
        {icon && <Icon name={icon} size={14} />}{label}
      </div>
      <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-.03em' }}>{value}</div>
      {sub && <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 3 }}>{sub}</div>}
    </Card>
  );
}

function Panel({ title, children, style }: { title: string; children?: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <Card style={{ ...style }}>
      <h3 style={{ margin: '0 0 16px', fontSize: 15, fontWeight: 700, letterSpacing: '-.01em' }}>{title}</h3>
      {children}
    </Card>
  );
}

/* ---------- OverviewReport ---------- */
function OverviewReport({ state }: { state: AppState }) {
  const learners = state.users.filter((u) => u.role === 'learner');
  const mods = state.modules.filter((m) => !m.archived);
  const allPcts = learners.flatMap((u) => mods.filter((m) => u.assignedModules?.includes(m.id)).map((m) => moduleProgress(state, u.id, m.id).pct));
  const avgPct = allPcts.length ? Math.round(allPcts.reduce((a, b) => a + b, 0) / allPcts.length) : 0;
  const completedModules = allPcts.filter((p) => p === 100).length;

  const allResults = learners.flatMap((u) => Object.values(state.results?.[u.id] || {}).map((r) => ({ r, u })));
  const pending = allResults.filter(({ r }) => r.grade == null && r.kind !== 'mc' && !r.archived).length;
  const mcResults = allResults.filter(({ r }) => r.kind === 'mc');
  const passRate = mcResults.length ? Math.round((mcResults.filter(({ r }) => r.passed).length / mcResults.length) * 100) : null;

  const modActivity = mods.map((m) => {
    const enrolled = learners.filter((u) => u.assignedModules?.includes(m.id)).length;
    return { label: m.emoji || '📘', value: enrolled };
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <KpiTile label="Estudiantes" value={learners.length} icon="users" />
        <KpiTile label="Módulos" value={mods.length} icon="modules" />
        <KpiTile label="Progreso global" value={avgPct + '%'} sub={completedModules + ' completados'} icon="chart" />
        {passRate != null && <KpiTile label="Tasa de aprobación" value={passRate + '%'} sub="Tests opción múltiple" icon="check" />}
        {pending > 0 && <KpiTile label="Pendientes de revisión" value={pending} icon="grade" />}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <Panel title="Progreso por módulo">
          <Columns data={mods.map((m) => {
            const { avg } = moduleReport(state, m);
            return { label: (m.emoji || '📘') + ' ' + m.title, pct: avg };
          })} />
        </Panel>
        <Panel title="Inscripciones por módulo">
          {modActivity.length > 0 ? <Bars data={modActivity} /> : <EmptyState icon="chart" title="Sin datos" />}
        </Panel>
      </div>
    </div>
  );
}

/* ---------- PeopleReport ---------- */
function PeopleReport({ state }: { state: AppState }) {
  const [search, setSearch] = useState('');
  const learners = state.users.filter((u) => u.role === 'learner' && (!search || u.name.toLowerCase().includes(search.toLowerCase())));

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar estudiante…" style={{ padding: '9px 14px', fontSize: 14, border: '1px solid var(--border-strong)', borderRadius: 9, background: 'var(--surface)', color: 'var(--ink)', width: 240, fontFamily: 'inherit' }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {learners.map((u) => {
          const assigned = state.modules.filter((m) => u.assignedModules?.includes(m.id) && !m.archived);
          const pcts = assigned.map((m) => moduleProgress(state, u.id, m.id).pct);
          const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
          const done = pcts.filter((p) => p === 100).length;
          const attempts = allAttempts(state, u.id);
          const scores = attempts.map(({ result: r, itemId }) => scoreOf(state, u.id, itemId)).filter((s): s is number => s !== null);
          const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

          return (
            <Card key={u.id} pad={16}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <Avatar user={u} size={40} />
                <div style={{ minWidth: 160 }}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{u.name}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{u.title || u.email || 'Estudiante'}</div>
                </div>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <ProgressBar pct={avg} h={8} tone={avg === 100 ? 'good' : 'accent'} />
                  <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>{done}/{assigned.length} módulos completados · {avg}%</div>
                </div>
                {avgScore != null && (
                  <Badge tone={avgScore >= 80 ? 'good' : avgScore >= 60 ? 'warn' : 'bad'}>{avgScore}% media</Badge>
                )}
              </div>

              {assigned.length > 0 && (
                <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {assigned.map((m) => {
                    const mp = moduleProgress(state, u.id, m.id);
                    return (
                      <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12.5 }}>
                        <span>{m.emoji || '📘'}</span>
                        <span style={{ fontWeight: 600 }}>{mp.pct}%</span>
                        {mp.pct === 100 && <Icon name="check" size={12} stroke={2.5} style={{ color: 'var(--good)' }} />}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
        {learners.length === 0 && <EmptyState icon="users" title="Sin resultados" />}
      </div>
    </div>
  );
}

/* ---------- ModulesReport ---------- */
function ModulesReport({ state }: { state: AppState }) {
  const mods = state.modules.filter((m) => !m.archived);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {mods.map((mod) => {
        const { learners, avg, done } = moduleReport(state, mod);
        const items = mod.items;
        const itemCompletionRates = items.map((it) => {
          const doneCount = learners.filter((u) => state.progress[u.id]?.[mod.id]?.completed?.includes(it.id)).length;
          return { label: it.title.slice(0, 18) || 'Sin título', value: learners.length ? Math.round((doneCount / learners.length) * 100) : 0 };
        });

        return (
          <Card key={mod.id} pad={18}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
              <div style={{ width: 42, height: 42, borderRadius: 10, background: mod.color || 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flex: 'none' }}>{mod.emoji || '📘'}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 16 }}>{mod.title}</div>
                <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>{learners.length} inscritos · {items.length} elementos</div>
              </div>
              <Donut pct={avg} size={64} />
            </div>

            <div style={{ display: 'flex', gap: 14, marginBottom: 16, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 100, padding: '10px 14px', background: 'var(--surface-2)', borderRadius: 10, textAlign: 'center' }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--good)' }}>{done}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Completados</div>
              </div>
              <div style={{ flex: 1, minWidth: 100, padding: '10px 14px', background: 'var(--surface-2)', borderRadius: 10, textAlign: 'center' }}>
                <div style={{ fontSize: 22, fontWeight: 800 }}>{learners.length - done}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>En progreso</div>
              </div>
              <div style={{ flex: 1, minWidth: 100, padding: '10px 14px', background: 'var(--surface-2)', borderRadius: 10, textAlign: 'center' }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--accent)' }}>{avg}%</div>
                <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Progreso medio</div>
              </div>
            </div>

            {itemCompletionRates.length > 0 && (
              <>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-2)', marginBottom: 10 }}>Tasa de finalización por elemento</div>
                <Bars data={itemCompletionRates.map((d) => ({ ...d, tone: d.value >= 80 ? 'good' : d.value >= 50 ? 'accent' : 'warn' } as BarData))} height={110} />
              </>
            )}
          </Card>
        );
      })}
      {mods.length === 0 && <EmptyState icon="chart" title="Sin módulos" sub="Crea módulos para ver los informes" />}
    </div>
  );
}

/* ---------- ReportsPage ---------- */
type ReportTab = 'overview' | 'people' | 'modules';
export function ReportsPage({ state }: { state: AppState }) {
  const [tab, setTab] = useState<ReportTab>('overview');
  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <SectionTitle kicker="Análisis" title="Informes">
        <Segmented value={tab} onChange={(v) => setTab(v as ReportTab)} options={[
          { value: 'overview', label: 'Resumen', icon: 'chart' },
          { value: 'people', label: 'Personas', icon: 'users' },
          { value: 'modules', label: 'Módulos', icon: 'modules' },
        ]} />
      </SectionTitle>
      {tab === 'overview' && <OverviewReport state={state} />}
      {tab === 'people' && <PeopleReport state={state} />}
      {tab === 'modules' && <ModulesReport state={state} />}
    </div>
  );
}
