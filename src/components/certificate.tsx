'use client';

import React from 'react';
import { Icon, Button } from './ui';
import type { Module, User } from '@/types';

/**
 * Full-screen completion certificate with a print path.
 * The .certificate-print class pairs with @media print rules in globals.css
 * so printing produces only the certificate.
 */
export function CertificateOverlay({ learner, mod, onClose }: { learner: User; mod: Module; onClose: () => void }) {
  const date = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(18,24,38,.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }} onMouseDown={onClose}>
      <div onMouseDown={(e) => e.stopPropagation()} style={{ width: 720, maxWidth: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="certificate-print" style={{ background: 'var(--surface)', borderRadius: 18, padding: '56px 64px', textAlign: 'center', border: '1px solid var(--border)', boxShadow: 'var(--sh-3)', position: 'relative', overflow: 'hidden' }}>
          {/* Decorative frame */}
          <div style={{ position: 'absolute', inset: 14, border: '2px solid var(--accent)', borderRadius: 12, opacity: 0.25, pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', inset: 20, border: '1px solid var(--accent)', borderRadius: 9, opacity: 0.15, pointerEvents: 'none' }} />

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 9, marginBottom: 28 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 19 }}>🎓</div>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: 14, fontWeight: 800, letterSpacing: '-.02em', lineHeight: 1.1 }}>Northwind</div>
              <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600 }}>Learning Center</div>
            </div>
          </div>

          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', letterSpacing: '.18em', textTransform: 'uppercase', marginBottom: 14 }}>
            Certificado de finalización
          </div>
          <div style={{ fontSize: 15, color: 'var(--ink-3)', marginBottom: 8 }}>Se otorga a</div>
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-.02em', marginBottom: 18 }}>{learner.name}</div>
          <div style={{ fontSize: 15, color: 'var(--ink-3)', marginBottom: 8 }}>por completar con éxito el módulo</div>
          <div style={{ fontSize: 21, fontWeight: 700, color: 'var(--accent)', marginBottom: 28 }}>
            {mod.emoji || '📘'} {mod.title}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 60, fontSize: 13, color: 'var(--ink-2)' }}>
            <div>
              <div style={{ borderTop: '1px solid var(--border-strong)', paddingTop: 8, minWidth: 160, fontWeight: 600 }}>{date}</div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 2 }}>Fecha</div>
            </div>
            <div>
              <div style={{ borderTop: '1px solid var(--border-strong)', paddingTop: 8, minWidth: 160, fontWeight: 600, fontStyle: 'italic' }}>Equipo de Formación</div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 2 }}>Northwind People Ops</div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
          <Button icon="printer" onClick={() => window.print()}>Imprimir / Guardar PDF</Button>
          <Button kind="secondary" onClick={onClose}>Cerrar</Button>
        </div>
      </div>
    </div>
  );
}

/** Small inline button shown on completed modules. */
export function CertificateButton({ learner, mod }: { learner: User; mod: Module }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button kind="soft" icon="award" onClick={(e) => { e.stopPropagation(); setOpen(true); }}>Ver certificado</Button>
      {open && <CertificateOverlay learner={learner} mod={mod} onClose={() => setOpen(false)} />}
    </>
  );
}
