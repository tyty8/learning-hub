'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, Badge, Card, Segmented, SectionTitle, Avatar, ProgressBar, Ring, EmptyState, Button, Select, Sparkline, SearchInput } from './ui';
import type { AppState, Module, TestResult } from '@/types';
import { moduleProgress } from '@/lib/store';
import { pendingAgingDays } from '@/lib/analytics';
import { downloadCsv } from '@/lib/csv';
import { getReportSnapshots, recordReportSnapshot } from '@/lib/prefs';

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

interface BarData { label: string; value: number; max?: number; tone?: 'accent' | 'good' | 'warn' | 'bad'; tip?: string; onClick?: () => void; }
function Bars({ data, height = 140 }: { data: BarData[]; height?: number }) {
  const max = Math.max(...data.map((d) => d.max ?? d.value), 100);
  const colors = { accent: 'var(--accent)', good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)' };
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', height, paddingBottom: 22, position: 'relative' }}>
      {data.map((d, i) => {
        const pct = (d.value / max) * 100;
        const color = colors[d.tone || 'accent'];
        return (
          <div key={i} title={d.tip || `${d.label}: ${d.value}`} onClick={d.onClick}
            style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end', cursor: d.onClick ? 'pointer' : 'default' }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-2)' }}>{d.value}</div>
            <div style={{ width: '100%', background: color, borderRadius: 5, height: Math.max(pct, 3) + '%', transition: 'height .5s cubic-bezier(.2,.8,.2,1)', minHeight: 4, opacity: 0.92 }} />
            <div style={{ position: 'absolute', bottom: 0, fontSize: 11, color: 'var(--ink-3)', textAlign: 'center', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.label}</div>
          </div>
        );
      })}
    </div>
  );
}

interface ColData { label: string; pct: number; sub?: string; tone?: 'accent' | 'good' | 'warn'; onClick?: () => void; }
function Columns({ data }: { data: ColData[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {data.map((d, i) => {
        const tone = d.tone || (d.pct >= 80 ? 'good' : d.pct >= 50 ? 'accent' : 'warn');
        return (
          <div key={i} onClick={d.onClick} title={d.onClick ? 'Ver informe del módulo' : undefined} style={{ cursor: d.onClick ? 'pointer' : 'default', borderRadius: 8, padding: d.onClick ? '4px 6px' : 0, margin: d.onClick ? '-4px -6px' : 0 }}
            onMouseEnter={(e) => { if (d.onClick) e.currentTarget.style.background = 'var(--surface-2)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = ''; }}>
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

function KpiTile({ label, value, sub, icon, extra }: { label: string; value: React.ReactNode; sub?: string; icon?: string; extra?: React.ReactNode }) {
  return (
    <Card style={{ flex: 1, minWidth: 120 }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-3)', letterSpacing: '.04em', textTransform: 'uppercase', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
        {icon && <Icon name={icon} size={14} />}{label}
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-.03em' }}>{value}</div>
        {extra}
      </div>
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

/* ---------- date range ---------- */
type Range = 'all' | '7' | '30' | '90';
function inRange(ts: number | undefined, range: Range): boolean {
  if (range === 'all') return true;
  if (!ts) return false;
  return ts >= Date.now() - Number(range) * 86400000;
}

/* ---------- OverviewReport ---------- */
function OverviewReport({ state, range, onOpenModule }: { state: AppState; range: Range; onOpenModule: (modId: string) => void }) {
  const learners = state.users.filter((u) => u.role === 'learner');
  const mods = state.modules.filter((m) => !m.archived);
  const allPcts = learners.flatMap((u) => mods.filter((m) => u.assignedModules?.includes(m.id)).map((m) => moduleProgress(state, u.id, m.id).pct));
  const avgPct = allPcts.length ? Math.round(allPcts.reduce((a, b) => a + b, 0) / allPcts.length) : 0;
  const completedModules = allPcts.filter((p) => p === 100).length;

  const allResults = learners.flatMap((u) => Object.values(state.results?.[u.id] || {}).map((r) => ({ r, u })));
  const ranged = allResults.filter(({ r }) => inRange(r.submittedAt, range));
  const pending = allResults.filter(({ r }) => r.grade == null && r.kind !== 'mc' && !r.archived && !r.returned).length;
  const mcResults = ranged.filter(({ r }) => r.kind === 'mc');
  const passRate = mcResults.length ? Math.round((mcResults.filter(({ r }) => r.passed).length / mcResults.length) * 100) : null;
  const aging = pendingAgingDays(state);

  // Daily snapshots accumulate locally so the trend line grows over time
  const [snaps, setSnaps] = useState<number[]>([]);
  useEffect(() => {
    recordReportSnapshot(avgPct);
    setSnaps(getReportSnapshots().map((s) => s.pct));
  }, [avgPct]);

  const modActivity = mods.map((m) => {
    const enrolled = learners.filter((u) => u.assignedModules?.includes(m.id)).length;
    return { label: m.emoji || '📘', value: enrolled, tip: `${m.title}: ${enrolled} inscritos`, onClick: () => onOpenModule(m.id) };
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <KpiTile label="Estudiantes" value={learners.length} icon="users" />
        <KpiTile label="Módulos" value={mods.length} icon="modules" />
        <KpiTile label="Progreso global" value={avgPct + '%'} sub={completedModules + ' completados'} icon="chart"
          extra={snaps.length >= 2 ? <Sparkline values={snaps.slice(-14)} /> : undefined} />
        {passRate != null && <KpiTile label="Tasa de aprobación" value={passRate + '%'} sub={range === 'all' ? 'Tests opción múltiple' : `Últimos ${range} días`} icon="check" />}
        {pending > 0 && <KpiTile label="Pendientes de revisión" value={pending} sub={aging != null ? `Espera media: ${aging} d` : undefined} icon="grade" />}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <Panel title="Progreso por módulo">
          <Columns data={mods.map((m) => {
            const { avg } = moduleReport(state, m);
            return { label: (m.emoji || '📘') + ' ' + m.title, pct: avg, onClick: () => onOpenModule(m.id) };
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
type PeopleSort = 'name' | 'progress' | 'score';
function PeopleReport({ state }: { state: AppState }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<PeopleSort>('name');
  const [riskOnly, setRiskOnly] = useState(false);

  const rows = useMemo(() => {
    const learners = state.users.filter((u) => u.role === 'learner' && (!search || u.name.toLowerCase().includes(search.toLowerCase())));
    const computed = learners.map((u) => {
      const assigned = state.modules.filter((m) => u.assignedModules?.includes(m.id) && !m.archived);
      const pcts = assigned.map((m) => moduleProgress(state, u.id, m.id).pct);
      const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
      const done = pcts.filter((p) => p === 100).length;
      const attempts = allAttempts(state, u.id);
      const scores = attempts.map(({ itemId }) => scoreOf(state, u.id, itemId)).filter((s): s is number => s !== null);
      const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
      return { u, assigned, avg, done, avgScore };
    }).filter((r) => !riskOnly || r.avg < 50);
    if (sort === 'name') computed.sort((a, b) => a.u.name.localeCompare(b.u.name, 'es'));
    if (sort === 'progress') computed.sort((a, b) => b.avg - a.avg);
    if (sort === 'score') computed.sort((a, b) => (b.avgScore ?? -1) - (a.avgScore ?? -1));
    return computed;
  }, [state, search, sort, riskOnly]);

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <SearchInput value={search} onChange={setSearch} width={230} placeholder="Buscar estudiante…" />
        <Select value={sort} onChange={(v) => setSort(v as PeopleSort)} options={[
          { value: 'name', label: 'Por nombre' },
          { value: 'progress', label: 'Por progreso' },
          { value: 'score', label: 'Por puntuación' },
        ]} />
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', cursor: 'pointer' }}>
          <input type="checkbox" checked={riskOnly} onChange={(e) => setRiskOnly(e.target.checked)} style={{ accentColor: 'var(--accent)' }} />
          Solo bajo 50%
        </label>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {rows.map(({ u, assigned, avg, done, avgScore }) => (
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
                    <div key={m.id} title={`${m.title}: ${mp.done}/${mp.total} elementos`} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12.5 }}>
                      <span>{m.emoji || '📘'}</span>
                      <span style={{ fontWeight: 600 }}>{mp.pct}%</span>
                      {mp.pct === 100 && <Icon name="check" size={12} stroke={2.5} style={{ color: 'var(--good)' }} />}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        ))}
        {rows.length === 0 && <EmptyState icon="users" title="Sin resultados" />}
      </div>
    </div>
  );
}

/* ---------- ModulesReport ---------- */
function ModulesReport({ state, focusModId }: { state: AppState; focusModId?: string | null }) {
  const [sort, setSort] = useState<'default' | 'completion'>('default');
  const refs = useRef<Record<string, HTMLDivElement | null>>({});
  const mods = useMemo(() => {
    const list = state.modules.filter((m) => !m.archived);
    if (sort === 'completion') return [...list].sort((a, b) => moduleReport(state, b).avg - moduleReport(state, a).avg);
    return list;
  }, [state, sort]);

  useEffect(() => {
    if (focusModId && refs.current[focusModId]) {
      refs.current[focusModId]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [focusModId]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <Select value={sort} onChange={(v) => setSort(v as 'default' | 'completion')} options={[
          { value: 'default', label: 'Orden por defecto' },
          { value: 'completion', label: 'Por tasa de finalización' },
        ]} />
      </div>
      {mods.map((mod) => {
        const { learners, avg, done } = moduleReport(state, mod);
        const items = mod.items;
        const rates = items.map((it) => {
          const doneCount = learners.filter((u) => state.progress[u.id]?.[mod.id]?.completed?.includes(it.id)).length;
          return { item: it, pct: learners.length ? Math.round((doneCount / learners.length) * 100) : 0 };
        });
        // The drop-off point: the step with the biggest decline from the previous item
        let dropIdx = -1, maxDrop = 0;
        rates.forEach((r, i) => {
          if (i === 0) return;
          const drop = rates[i - 1].pct - r.pct;
          if (drop > maxDrop && drop >= 20) { maxDrop = drop; dropIdx = i; }
        });

        return (
          <Card key={mod.id} pad={18}>
            <div ref={(el) => { refs.current[mod.id] = el; }} style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18, scrollMarginTop: 20, outline: focusModId === mod.id ? '2px solid var(--accent)' : 'none', outlineOffset: 8, borderRadius: 8 }}>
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

            {rates.length > 0 && (
              <>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-2)', marginBottom: 10 }}>Tasa de finalización por elemento</div>
                <Bars data={rates.map((r, i) => ({
                  label: (r.item.title || 'Sin título').slice(0, 18),
                  value: r.pct,
                  tip: `${r.item.title || 'Sin título'}: ${r.pct}% lo completaron${i === dropIdx ? ' — aquí abandonan los estudiantes' : ''}`,
                  tone: i === dropIdx ? 'bad' : r.pct >= 80 ? 'good' : r.pct >= 50 ? 'accent' : 'warn',
                } as BarData))} height={110} />
                {dropIdx >= 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 4, fontSize: 12.5, color: 'var(--bad)', fontWeight: 600 }}>
                    <Icon name="alert" size={14} />Mayor abandono en «{rates[dropIdx].item.title}» (−{maxDrop} pts respecto al elemento anterior)
                  </div>
                )}
              </>
            )}
          </Card>
        );
      })}
      {mods.length === 0 && <EmptyState icon="chart" title="Sin módulos" sub="Crea módulos para ver los informes" />}
    </div>
  );
}

/* ---------- CSV exports ---------- */
function exportCsv(state: AppState, tab: 'overview' | 'people' | 'modules') {
  const learners = state.users.filter((u) => u.role === 'learner');
  const mods = state.modules.filter((m) => !m.archived);
  if (tab === 'overview' || tab === 'modules') {
    const rows = mods.flatMap((mod) => {
      const { learners: enrolled, avg, done } = moduleReport(state, mod);
      return mod.items.map((it) => {
        const doneCount = enrolled.filter((u) => state.progress[u.id]?.[mod.id]?.completed?.includes(it.id)).length;
        const pct = enrolled.length ? Math.round((doneCount / enrolled.length) * 100) : 0;
        return [mod.title, avg + '%', done, enrolled.length, it.title || 'Sin título', pct + '%'];
      });
    });
    downloadCsv('informe-modulos.csv', ['Módulo', 'Progreso medio', 'Completados', 'Inscritos', 'Elemento', 'Finalización del elemento'], rows);
    return;
  }
  const rows = learners.map((u) => {
    const assigned = mods.filter((m) => u.assignedModules?.includes(m.id));
    const pcts = assigned.map((m) => moduleProgress(state, u.id, m.id).pct);
    const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
    const done = pcts.filter((p) => p === 100).length;
    const scores = allAttempts(state, u.id).map(({ itemId }) => scoreOf(state, u.id, itemId)).filter((s): s is number => s !== null);
    const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) + '%' : '';
    return [u.name, u.email || '', u.title || '', assigned.length, done, avg + '%', avgScore];
  });
  downloadCsv('informe-personas.csv', ['Nombre', 'Email', 'Cargo', 'Módulos asignados', 'Completados', 'Progreso medio', 'Puntuación media'], rows);
}

/* ---------- ReportsPage ---------- */
type ReportTab = 'overview' | 'people' | 'modules';
export function ReportsPage({ state }: { state: AppState }) {
  const [tab, setTab] = useState<ReportTab>('overview');
  const [range, setRange] = useState<Range>('all');
  const [focusModId, setFocusModId] = useState<string | null>(null);

  function openModule(modId: string) {
    setFocusModId(modId);
    setTab('modules');
  }

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <SectionTitle kicker="Análisis" title="Informes">
        {tab === 'overview' && (
          <Select value={range} onChange={(v) => setRange(v as Range)} options={[
            { value: 'all', label: 'Todo el periodo' },
            { value: '7', label: 'Últimos 7 días' },
            { value: '30', label: 'Últimos 30 días' },
            { value: '90', label: 'Últimos 90 días' },
          ]} />
        )}
        <Button kind="secondary" size="sm" icon="download" onClick={() => exportCsv(state, tab)}>Exportar CSV</Button>
        <Segmented value={tab} onChange={(v) => setTab(v as ReportTab)} options={[
          { value: 'overview', label: 'Resumen', icon: 'chart' },
          { value: 'people', label: 'Personas', icon: 'users' },
          { value: 'modules', label: 'Módulos', icon: 'modules' },
        ]} />
      </SectionTitle>
      {tab === 'overview' && <OverviewReport state={state} range={range} onOpenModule={openModule} />}
      {tab === 'people' && <PeopleReport state={state} />}
      {tab === 'modules' && <ModulesReport state={state} focusModId={focusModId} />}
    </div>
  );
}
