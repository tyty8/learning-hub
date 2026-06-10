'use client';

import React, { useState } from 'react';
import { Button, Segmented } from './ui';
import type { Module, User } from '@/types';

/** Deterministic certificate ID from learner + module, e.g. NW-3F8A-K2P1. */
function certId(learner: User, mod: Module): string {
  const src = learner.id + '::' + mod.id;
  let h = 5381;
  for (let i = 0; i < src.length; i++) h = ((h << 5) + h + src.charCodeAt(i)) >>> 0;
  const code = h.toString(36).toUpperCase().padStart(8, '0').slice(0, 8);
  return `NW-${code.slice(0, 4)}-${code.slice(4)}`;
}

type CertStyle = 'classic' | 'vivid';

/** Renders the certificate to a canvas and triggers a PNG download. */
function downloadPng(learner: User, mod: Module, style: CertStyle, dateLabel: string) {
  const W = 1440, H = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const accent = style === 'vivid' ? (mod.color || '#1f6feb') : '#1f6feb';

  // Background
  if (style === 'vivid') {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, accent + '22');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = '#ffffff';
  }
  ctx.fillRect(0, 0, W, H);

  // Decorative frame
  ctx.strokeStyle = accent + '55';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, W - 56, H - 56);
  ctx.strokeStyle = accent + '2e';
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, W - 80, H - 80);

  ctx.textAlign = 'center';

  // Brand
  ctx.fillStyle = accent;
  ctx.font = '700 30px Manrope, sans-serif';
  ctx.fillText('🎓 Northwind Learning Center', W / 2, 150);

  // Kicker
  ctx.fillStyle = accent;
  ctx.font = '700 26px Manrope, sans-serif';
  ctx.fillText('C E R T I F I C A D O   D E   F I N A L I Z A C I Ó N', W / 2, 270);

  ctx.fillStyle = '#6b7280';
  ctx.font = '500 28px Manrope, sans-serif';
  ctx.fillText('Se otorga a', W / 2, 360);

  ctx.fillStyle = '#1f2937';
  ctx.font = '800 72px Manrope, sans-serif';
  ctx.fillText(learner.name, W / 2, 450);

  ctx.fillStyle = '#6b7280';
  ctx.font = '500 28px Manrope, sans-serif';
  ctx.fillText('por completar con éxito el módulo', W / 2, 530);

  ctx.fillStyle = accent;
  ctx.font = '700 44px Manrope, sans-serif';
  ctx.fillText(`${mod.emoji || '📘'} ${mod.title}`, W / 2, 610);

  // Footer columns
  ctx.strokeStyle = '#d1d5db';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2 - 420, 780); ctx.lineTo(W / 2 - 120, 780); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W / 2 + 120, 780); ctx.lineTo(W / 2 + 420, 780); ctx.stroke();

  ctx.fillStyle = '#374151';
  ctx.font = '600 26px Manrope, sans-serif';
  ctx.fillText(dateLabel, W / 2 - 270, 825);
  ctx.font = 'italic 600 26px Manrope, sans-serif';
  ctx.fillText('Equipo de Formación', W / 2 + 270, 825);

  ctx.fillStyle = '#9ca3af';
  ctx.font = '500 20px Manrope, sans-serif';
  ctx.fillText('Fecha', W / 2 - 270, 860);
  ctx.fillText('Northwind People Ops', W / 2 + 270, 860);

  // Certificate ID
  ctx.fillStyle = '#9ca3af';
  ctx.font = '500 19px "JetBrains Mono", monospace';
  ctx.fillText(`ID del certificado: ${certId(learner, mod)}`, W / 2, 950);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `certificado-${mod.id}-${learner.name.toLowerCase().replace(/\s+/g, '-')}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
}

/**
 * Full-screen completion certificate with print and PNG download paths.
 * The .certificate-print class pairs with @media print rules in globals.css
 * so printing produces only the certificate.
 */
export function CertificateOverlay({ learner, mod, onClose }: { learner: User; mod: Module; onClose: () => void }) {
  const [style, setStyle] = useState<CertStyle>('classic');
  const date = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const accent = style === 'vivid' ? (mod.color || 'var(--accent)') : 'var(--accent)';

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(18,24,38,.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }} onMouseDown={onClose}>
      <div onMouseDown={(e) => e.stopPropagation()} style={{ width: 720, maxWidth: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="certificate-print" style={{ background: style === 'vivid' ? `linear-gradient(135deg, var(--surface), color-mix(in srgb, ${accent} 14%, var(--surface)))` : 'var(--surface)', borderRadius: 18, padding: '56px 64px', textAlign: 'center', border: '1px solid var(--border)', boxShadow: 'var(--sh-3)', position: 'relative', overflow: 'hidden' }}>
          {/* Decorative frame */}
          <div style={{ position: 'absolute', inset: 14, border: `2px solid ${accent}`, borderRadius: 12, opacity: 0.25, pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', inset: 20, border: `1px solid ${accent}`, borderRadius: 9, opacity: 0.15, pointerEvents: 'none' }} />

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 9, marginBottom: 28 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: accent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 19 }}>🎓</div>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: 14, fontWeight: 800, letterSpacing: '-.02em', lineHeight: 1.1 }}>Northwind</div>
              <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600 }}>Learning Center</div>
            </div>
          </div>

          <div style={{ fontSize: 12, fontWeight: 700, color: accent, letterSpacing: '.18em', textTransform: 'uppercase', marginBottom: 14 }}>
            Certificado de finalización
          </div>
          <div style={{ fontSize: 15, color: 'var(--ink-3)', marginBottom: 8 }}>Se otorga a</div>
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-.02em', marginBottom: 18 }}>{learner.name}</div>
          <div style={{ fontSize: 15, color: 'var(--ink-3)', marginBottom: 8 }}>por completar con éxito el módulo</div>
          <div style={{ fontSize: 21, fontWeight: 700, color: accent, marginBottom: 28 }}>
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

          <div style={{ marginTop: 26, fontSize: 11, color: 'var(--ink-faint)', fontFamily: 'var(--mono)', letterSpacing: '.04em' }}>
            ID del certificado: {certId(learner, mod)} · Emitido el {date}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <Segmented value={style} onChange={(v) => setStyle(v as CertStyle)} size="sm" options={[
            { value: 'classic', label: 'Clásico' },
            { value: 'vivid', label: 'Colorido' },
          ]} />
          <Button icon="download" onClick={() => downloadPng(learner, mod, style, date)}>Descargar PNG</Button>
          <Button kind="secondary" icon="printer" onClick={() => window.print()}>Imprimir / PDF</Button>
          <Button kind="ghost" onClick={onClose}>Cerrar</Button>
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
