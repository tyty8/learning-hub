'use client';

import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Button } from './ui';
import { isTourDone, setTourDone } from '@/lib/prefs';

export interface TourStep {
  /** Matches an element with the corresponding data-tour attribute. */
  target: string;
  title: string;
  body: string;
}

const ADMIN_STEPS: TourStep[] = [
  { target: 'nav', title: 'Tu centro de control', body: 'Desde aquí gestionas estudiantes, módulos, calificaciones e informes.' },
  { target: 'grade-nav', title: 'Cola de calificación', body: 'El número rojo indica entregas esperando revisión. Entra y usa "Calificar en serie" para revisarlas una a una.' },
  { target: 'role-toggle', title: 'Cambia de perspectiva', body: 'Alterna entre la vista de administrador y la de estudiante en cualquier momento.' },
  { target: 'reset-demo', title: 'Reinicia la demo', body: 'Un clic restaura todos los datos de ejemplo. Ideal entre demostraciones.' },
];

const LEARNER_STEPS: TourStep[] = [
  { target: 'learner-home', title: 'Tus módulos', body: 'Aquí ves tu formación asignada, el progreso y las fechas límite de cada módulo.' },
  { target: 'notifications', title: 'Notificaciones', body: 'Te avisamos cuando el instructor califica tus entregas o deja comentarios.' },
  { target: 'learner-picker', title: 'Cambia de estudiante', body: 'En esta demo puedes ver la experiencia de cualquier estudiante.' },
];

interface Rect { top: number; left: number; width: number; height: number; }

function findRect(target: string): Rect | null {
  const el = document.querySelector(`[data-tour="${target}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { top: r.top - 6, left: r.left - 6, width: r.width + 12, height: r.height + 12 };
}

export function GuidedTour({ role, onDone }: { role: 'admin' | 'learner'; onDone: () => void }) {
  const steps = role === 'admin' ? ADMIN_STEPS : LEARNER_STEPS;
  const [idx, setIdx] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);

  const step = steps[idx];

  useLayoutEffect(() => {
    setRect(findRect(step.target));
  }, [step]);

  useEffect(() => {
    const onResize = () => setRect(findRect(step.target));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [step]);

  function finish() {
    setTourDone(role, true);
    onDone();
  }
  function next() {
    if (idx >= steps.length - 1) finish();
    else setIdx(idx + 1);
  }

  // If the target isn't on screen, skip to the next step (or end)
  useEffect(() => {
    if (!rect) {
      const t = setTimeout(() => {
        if (!findRect(step.target)) {
          if (idx >= steps.length - 1) finish();
          else setIdx((i) => i + 1);
        } else {
          setRect(findRect(step.target));
        }
      }, 150);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rect, step, idx]);

  if (!rect) return null;

  // Place the tooltip below the target when possible, otherwise above
  const below = rect.top + rect.height + 180 < window.innerHeight;
  const tipTop = below ? rect.top + rect.height + 12 : Math.max(12, rect.top - 170);
  const tipLeft = Math.min(Math.max(12, rect.left), window.innerWidth - 312);

  return (
    <div className="tour-backdrop" onClick={finish}>
      <div className="tour-spot" style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }} />
      <div className="tour-tip" style={{ top: tipTop, left: tipLeft }} onClick={(e) => e.stopPropagation()}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)', letterSpacing: '.06em', textTransform: 'uppercase', marginBottom: 6 }}>
          Paso {idx + 1} de {steps.length}
        </div>
        <div style={{ fontWeight: 700, fontSize: 15.5, marginBottom: 6 }}>{step.title}</div>
        <div style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55, marginBottom: 14 }}>{step.body}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button onClick={finish} style={{ border: 'none', background: 'none', color: 'var(--ink-3)', fontSize: 13, cursor: 'pointer', padding: 0 }}>Saltar</button>
          <Button size="sm" onClick={next}>{idx >= steps.length - 1 ? 'Entendido' : 'Siguiente'}</Button>
        </div>
      </div>
    </div>
  );
}

/** Shows the tour automatically the first time a role is used in this browser. */
export function useFirstRunTour(role: 'admin' | 'learner') {
  const [show, setShow] = useState(false);
  useEffect(() => {
    // Small delay so the target elements are mounted and laid out
    const t = setTimeout(() => setShow(!isTourDone(role)), 600);
    return () => clearTimeout(t);
  }, [role]);
  return { show, hide: () => setShow(false), restart: () => { setTourDone(role, false); setShow(true); } };
}
