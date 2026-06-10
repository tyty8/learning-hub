'use client';

import React, { useState, useEffect, useRef, CSSProperties } from 'react';

/* ---------- Icon ---------- */
const ICONS: Record<string, string> = {
  dashboard: 'M3 3h7v8H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 15h7v6H3z',
  modules: 'M4 5h16M4 12h16M4 19h16',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  users: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM22 19v-1a4 4 0 0 0-3-3.87M16 4.13A4 4 0 0 1 16 11.5',
  grade: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z',
  play: 'M8 5v14l11-7z',
  check: 'M20 6L9 17l-5-5',
  checkCircle: 'M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4L12 14.01l-3-3',
  chevR: 'M9 18l6-6-6-6',
  chevL: 'M15 18l-6-6 6-6',
  chevD: 'M6 9l6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  x: 'M18 6L6 18M6 6l12 12',
  edit: 'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z',
  trash: 'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
  up: 'M18 15l-6-6-6 6',
  down: 'M6 9l6 6 6-6',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  text: 'M4 7V5h16v2M9 19h6M12 5v14',
  radio: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  award: 'M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM8.21 13.89L7 23l5-3 5 3-1.21-9.12',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-2.82 1.17V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 8 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15H4.5a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 6 9.4l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 11 5.6V4.5a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 2.82 1.17l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 11h.1a2 2 0 0 1 0 4z',
  refresh: 'M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15',
  image: 'M3 3h18v18H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  arrowR: 'M5 12h14M12 5l7 7-7 7',
  arrowL: 'M19 12H5M12 19l-7-7 7-7',
  sparkle: 'M12 3l1.9 5.5L19 10l-5.1 1.5L12 17l-1.9-5.5L5 10l5.1-1.5z',
  archive: 'M3 4h18v4H3zM5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M9 12h6',
  restore: 'M3 4v6h6M3.5 9a9 9 1 1-1.5 5',
  chart: 'M3 3v18h18M8 17V10M13 17V5M18 17v-9',
  filter: 'M3 5h18M6 12h12M10 19h4',
  bell: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0',
  printer: 'M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z',
  calendar: 'M3 5h18v16H3zM16 3v4M8 3v4M3 11h18',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42',
  moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z',
  copy: 'M20 9h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6',
  more: 'M12 5h.01M12 12h.01M12 19h.01',
  grip: 'M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01',
  flame: 'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3 1.07-2.14.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z',
  alert: 'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01',
  command: 'M18 3a3 3 0 0 0-3 3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3',
};

interface IconProps { name: string; size?: number; stroke?: number; style?: CSSProperties; className?: string; }
export function Icon({ name, size = 18, stroke = 1.8, style, className }: IconProps) {
  const d = ICONS[name] || '';
  const filled = name === 'play';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'}
      stroke={filled ? 'none' : 'currentColor'} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round"
      style={{ flex: 'none', ...style }} className={className}>
      <path d={d} />
    </svg>
  );
}

/* ---------- Button ---------- */
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  kind?: 'primary' | 'secondary' | 'ghost' | 'soft' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: string; iconR?: string;
}
export function Button({ kind = 'primary', size = 'md', icon, iconR, children, style, ...rest }: ButtonProps) {
  const sizes = { sm: { padding: '6px 11px', fontSize: 13, gap: 6 }, md: { padding: '9px 15px', fontSize: 14, gap: 7 }, lg: { padding: '12px 22px', fontSize: 15.5, gap: 8 } }[size];
  const kinds: Record<string, CSSProperties> = {
    primary: { background: 'var(--accent)', color: 'var(--accent-ink)', border: '1px solid transparent', boxShadow: 'var(--sh-1)' },
    secondary: { background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--border-strong)', boxShadow: 'var(--sh-1)' },
    ghost: { background: 'transparent', color: 'var(--ink-2)', border: '1px solid transparent' },
    soft: { background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid transparent' },
    danger: { background: 'var(--bad-soft)', color: 'var(--bad)', border: '1px solid transparent' },
  };
  const [hover, setHover] = useState(false);
  return (
    <button onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: sizes.gap,
        padding: sizes.padding, fontSize: sizes.fontSize, fontWeight: 600, borderRadius: 'var(--r-sm)',
        letterSpacing: '-.01em', transition: 'filter .15s, transform .08s',
        filter: hover && kind !== 'ghost' && kind !== 'soft' ? 'brightness(1.04)' : 'none',
        background: hover && kind === 'ghost' ? 'var(--surface-2)' : hover && kind === 'soft' ? 'var(--accent-soft-hover)' : kinds[kind].background,
        ...kinds[kind], whiteSpace: 'nowrap', ...style,
      }}
      onMouseDown={(e) => { (e.currentTarget as HTMLElement).style.transform = 'scale(.97)'; }}
      onMouseUp={(e) => { (e.currentTarget as HTMLElement).style.transform = 'scale(1)'; }}
      {...rest}>
      {icon && <Icon name={icon} size={size === 'lg' ? 19 : 16} />}
      {children}
      {iconR && <Icon name={iconR} size={size === 'lg' ? 19 : 16} />}
    </button>
  );
}

/* ---------- Card ---------- */
interface CardProps extends React.HTMLAttributes<HTMLDivElement> { pad?: number; hover?: boolean; }
export function Card({ children, style, pad = 22, hover, onClick, ...rest }: CardProps) {
  const [h, setH] = useState(false);
  return (
    <div onClick={onClick} onMouseEnter={() => setH(true)} onMouseLeave={() => setH(false)}
      style={{
        background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)',
        padding: pad, boxShadow: hover && h ? 'var(--sh-2)' : 'var(--sh-1)',
        transform: hover && h ? 'translateY(-2px)' : 'none', transition: 'box-shadow .18s, transform .18s',
        cursor: onClick ? 'pointer' : 'default', ...style,
      }} {...rest}>
      {children}
    </div>
  );
}

/* ---------- Badge ---------- */
interface BadgeProps { tone?: 'neutral' | 'accent' | 'good' | 'warn' | 'bad'; icon?: string; style?: CSSProperties; children?: React.ReactNode; }
export function Badge({ tone = 'neutral', children, icon, style }: BadgeProps) {
  const tones: Record<string, { bg: string; fg: string; bd: string }> = {
    neutral: { bg: 'var(--surface-2)', fg: 'var(--ink-2)', bd: 'var(--border)' },
    accent: { bg: 'var(--accent-soft)', fg: 'var(--accent)', bd: 'transparent' },
    good: { bg: 'var(--good-soft)', fg: 'var(--good)', bd: 'transparent' },
    warn: { bg: 'var(--warn-soft)', fg: 'var(--warn)', bd: 'transparent' },
    bad: { bg: 'var(--bad-soft)', fg: 'var(--bad)', bd: 'transparent' },
  };
  const t = tones[tone];
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 9px', borderRadius: 99, fontSize: 12, fontWeight: 600, background: t.bg, color: t.fg, border: '1px solid ' + t.bd, letterSpacing: '.01em', ...style }}>
      {icon && <Icon name={icon} size={12} stroke={2.2} />}
      {children}
    </span>
  );
}

/* ---------- Avatar ---------- */
interface AvatarProps { user: { name: string; color?: string }; size?: number; ring?: boolean; }
export function Avatar({ user, size = 36, ring }: AvatarProps) {
  const initials = (user.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', flex: 'none', background: user.color || 'var(--accent)', color: '#fff', fontWeight: 700, fontSize: size * 0.4, display: 'flex', alignItems: 'center', justifyContent: 'center', letterSpacing: '.02em', boxShadow: ring ? '0 0 0 3px var(--surface), 0 0 0 4.5px ' + (user.color || 'var(--accent)') : 'none' }}>
      {initials}
    </div>
  );
}

/* ---------- ProgressBar / Ring ---------- */
export function ProgressBar({ pct, h = 8, tone = 'accent' }: { pct: number; h?: number; tone?: 'accent' | 'good' }) {
  const color = tone === 'good' ? 'var(--good)' : 'var(--accent)';
  return (
    <div style={{ background: 'var(--surface-2)', borderRadius: 99, height: h, overflow: 'hidden', width: '100%' }}>
      <div style={{ width: pct + '%', height: '100%', background: color, borderRadius: 99, transition: 'width .5s cubic-bezier(.2,.8,.2,1)' }} />
    </div>
  );
}

export function Ring({ pct, size = 52, stroke = 5, label }: { pct: number; size?: number; stroke?: number; label?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const done = pct >= 100;
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={done ? 'var(--good)' : 'var(--accent)'} strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={c - (c * pct) / 100} strokeLinecap="round" style={{ transition: 'stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.26, fontWeight: 700, color: done ? 'var(--good)' : 'var(--ink)' }}>
        {label != null ? label : pct + '%'}
      </div>
    </div>
  );
}

/* ---------- Form fields ---------- */
function fieldBase(focus: boolean): CSSProperties {
  return { width: '100%', padding: '10px 13px', fontSize: 14.5, color: 'var(--ink)', background: 'var(--surface)', border: '1px solid ' + (focus ? 'var(--accent)' : 'var(--border-strong)'), borderRadius: 'var(--r-sm)', outline: 'none', transition: 'border-color .15s, box-shadow .15s', boxShadow: focus ? '0 0 0 3px var(--accent-soft)' : 'none' };
}

interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> { onChange?: (v: string) => void; }
export function Input({ value, onChange, style, ...rest }: InputProps) {
  const [f, setF] = useState(false);
  return <input value={value} onChange={(e) => onChange?.(e.target.value)} onFocus={() => setF(true)} onBlur={() => setF(false)} style={{ ...fieldBase(f), ...style }} {...rest} />;
}

interface TextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> { onChange?: (v: string) => void; }
export function Textarea({ value, onChange, style, ...rest }: TextareaProps) {
  const [f, setF] = useState(false);
  return <textarea value={value} onChange={(e) => onChange?.(e.target.value)} onFocus={() => setF(true)} onBlur={() => setF(false)} style={{ ...fieldBase(f), resize: 'vertical', lineHeight: 1.6, fontFamily: 'inherit', ...style }} {...rest} />;
}

export function Field({ label, hint, children, style }: { label?: string; hint?: string; children?: React.ReactNode; style?: CSSProperties }) {
  return (
    <label style={{ display: 'block', ...style }}>
      {label && <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6, letterSpacing: '-.01em' }}>{label}</div>}
      {children}
      {hint && <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 5 }}>{hint}</div>}
    </label>
  );
}

/* ---------- Modal ---------- */
interface ModalProps { open: boolean; onClose: () => void; title?: string; children?: React.ReactNode; width?: number; footer?: React.ReactNode; }
export function Modal({ open, onClose, title, children, width = 540, footer }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div onMouseDown={onClose} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(18,24,38,.42)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div onMouseDown={(e) => e.stopPropagation()} style={{ background: 'var(--surface)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--sh-3)', width, maxWidth: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column', animation: 'pop .2s ease' }}>
        {title && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 22px', borderBottom: '1px solid var(--border)' }}>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, letterSpacing: '-.02em' }}>{title}</h3>
            <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--ink-3)', padding: 4, display: 'flex', borderRadius: 6 }}><Icon name="x" size={20} /></button>
          </div>
        )}
        <div style={{ padding: 22, overflow: 'auto' }}>{children}</div>
        {footer && <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, padding: '16px 22px', borderTop: '1px solid var(--border)' }}>{footer}</div>}
      </div>
    </div>
  );
}

/* ---------- SearchInput ---------- */
export function SearchInput({ value, onChange, placeholder = 'Buscar…', width = 280, style }: { value: string; onChange: (v: string) => void; placeholder?: string; width?: number; style?: CSSProperties }) {
  const [f, setF] = useState(false);
  return (
    <div style={{ position: 'relative', width, maxWidth: '100%', ...style }}>
      <Icon name="search" size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: f ? 'var(--accent)' : 'var(--ink-faint)', pointerEvents: 'none' }} />
      <input value={value} onChange={(e) => onChange(e.target.value)} onFocus={() => setF(true)} onBlur={() => setF(false)} placeholder={placeholder}
        style={{ ...fieldBase(f), padding: '9px 34px 9px 36px', fontSize: 14 }} />
      {value && (
        <button onClick={() => onChange('')} style={{ position: 'absolute', right: 7, top: '50%', transform: 'translateY(-50%)', background: 'var(--surface-2)', border: 'none', borderRadius: '50%', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-3)', cursor: 'pointer' }}>
          <Icon name="x" size={13} stroke={2.4} />
        </button>
      )}
    </div>
  );
}

/* ---------- Segmented ---------- */
interface SegOption { value: string; label: string; icon?: string; count?: number; }
export function Segmented({ value, onChange, options, size = 'md' }: { value: string; onChange: (v: string) => void; options: SegOption[]; size?: 'sm' | 'md' }) {
  const pad = size === 'sm' ? '6px 11px' : '7px 14px';
  const fs = size === 'sm' ? 12.5 : 13.5;
  return (
    <div style={{ display: 'inline-flex', gap: 3, padding: 3, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 'var(--r)', flexWrap: 'nowrap', maxWidth: '100%', overflowX: 'auto' }}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button key={o.value} onClick={() => onChange(o.value)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: pad, borderRadius: 'var(--r-sm)', border: 'none', fontSize: fs, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', flex: 'none', background: active ? 'var(--surface)' : 'transparent', color: active ? 'var(--ink)' : 'var(--ink-3)', boxShadow: active ? 'var(--sh-1)' : 'none', transition: 'color .12s' }}>
            {o.icon && <Icon name={o.icon} size={14} />} {o.label}
            {o.count != null && <Badge tone={active ? 'accent' : 'neutral'}>{o.count}</Badge>}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Misc ---------- */
export function SectionTitle({ kicker, title, children }: { kicker?: string; title: string; children?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 18, flexWrap: 'wrap' }}>
      <div>
        {kicker && <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', letterSpacing: '.06em', textTransform: 'uppercase', marginBottom: 4 }}>{kicker}</div>}
        <h1 style={{ margin: 0, fontSize: 25, fontWeight: 800, letterSpacing: '-.025em' }}>{title}</h1>
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>{children}</div>
    </div>
  );
}

export function EmptyState({ icon, title, sub, action }: { icon?: string; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--ink-3)' }}>
      <div style={{ width: 54, height: 54, borderRadius: 14, background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-3)', marginBottom: 14 }}>
        <Icon name={icon || 'sparkle'} size={24} />
      </div>
      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink)', marginBottom: 5 }}>{title}</div>
      {sub && <div style={{ fontSize: 14, maxWidth: 360, margin: '0 auto 16px' }}>{sub}</div>}
      {action}
    </div>
  );
}

export function ImagePlaceholder({ label, src, height = 220, radius = 'var(--r-lg)', style }: { label?: string; src?: string; height?: number; radius?: string; style?: CSSProperties }) {
  if (src) {
    return (
      <div style={{ height, borderRadius: radius, position: 'relative', overflow: 'hidden', border: '1px solid var(--border)', ...style }}>
        <img src={src} alt={label || ''} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </div>
    );
  }
  return (
    <div style={{ height, borderRadius: radius, position: 'relative', overflow: 'hidden', background: 'repeating-linear-gradient(135deg, var(--surface-2), var(--surface-2) 11px, var(--surface-3) 11px, var(--surface-3) 22px)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', ...style }}>
      <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--ink-3)', background: 'var(--surface)', padding: '5px 12px', borderRadius: 99, border: '1px solid var(--border)', display: 'inline-flex', gap: 7, alignItems: 'center' }}>
        <Icon name="image" size={13} /> {label}
      </span>
    </div>
  );
}

export function relTime(ts?: number | null): string {
  if (!ts) return '';
  const d = Date.now() - ts;
  const m = Math.round(d / 60000), h = Math.round(d / 3600000), day = Math.round(d / 86400000);
  if (m < 1) return 'ahora mismo';
  if (m < 60) return 'hace ' + m + ' min';
  if (h < 24) return 'hace ' + h + ' h';
  if (day < 30) return 'hace ' + day + ' d';
  return new Date(ts).toLocaleDateString('es-ES');
}

export function fmtBytes(b?: number): string {
  if (!b) return '';
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(0) + ' KB';
  return (b / 1048576).toFixed(1) + ' MB';
}

export function TabBar({ tabs, active, onChange }: { tabs: [string, string, string][]; active: string; onChange: (k: string) => void }) {
  return (
    <div style={{ display: 'flex', gap: 2, borderBottom: '1px solid var(--border)', marginBottom: 22 }}>
      {tabs.map(([k, label, icon]) => (
        <button key={k} onClick={() => onChange(k)} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '11px 16px', border: 'none', background: 'none', fontSize: 14, fontWeight: 600, color: active === k ? 'var(--accent)' : 'var(--ink-3)', position: 'relative', marginBottom: -1 }}>
          <Icon name={icon} size={16} /> {label}
          {active === k && <div style={{ position: 'absolute', left: 8, right: 8, bottom: 0, height: 2.5, background: 'var(--accent)', borderRadius: 3 }} />}
        </button>
      ))}
    </div>
  );
}

/* ---------- Skeleton ---------- */
export function Skeleton({ w = '100%', h = 14, r = 7, style }: { w?: number | string; h?: number; r?: number; style?: CSSProperties }) {
  return <div className="skeleton" style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

/** Full-page placeholder shown while the app state loads for the first time. */
export function AppSkeleton() {
  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <div style={{ width: 220, flex: 'none', borderRight: '1px solid var(--border)', background: 'var(--surface)', padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Skeleton w={140} h={32} r={9} />
        {[...Array(6)].map((_, i) => <Skeleton key={i} h={34} r={9} />)}
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ height: 56, borderBottom: '1px solid var(--border)', background: 'var(--surface)', display: 'flex', alignItems: 'center', paddingInline: 24 }}>
          <Skeleton w={180} h={20} />
        </div>
        <div style={{ flex: 1, padding: 24, display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 1000, width: '100%', margin: '0 auto' }}>
          <div style={{ display: 'flex', gap: 14 }}>
            {[...Array(4)].map((_, i) => <Skeleton key={i} h={110} r={14} style={{ flex: 1 }} />)}
          </div>
          <Skeleton h={220} r={14} />
          <div style={{ display: 'flex', gap: 20 }}>
            <Skeleton h={240} r={14} style={{ flex: 1 }} />
            <Skeleton h={240} r={14} style={{ flex: 1 }} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Dropdown ---------- */
export function useClickOutside(ref: React.RefObject<HTMLElement | null>, cb: () => void) {
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) cb(); };
    window.addEventListener('mousedown', h);
    return () => window.removeEventListener('mousedown', h);
  }, [ref, cb]);
}

/* ---------- Tooltip ---------- */
export function Tooltip({ label, children, side = 'top' }: { label: React.ReactNode; children: React.ReactNode; side?: 'top' | 'bottom' | 'right' }) {
  const [show, setShow] = useState(false);
  const pos: CSSProperties =
    side === 'bottom' ? { top: 'calc(100% + 7px)', left: '50%', transform: 'translateX(-50%)' } :
    side === 'right' ? { left: 'calc(100% + 7px)', top: '50%', transform: 'translateY(-50%)' } :
    { bottom: 'calc(100% + 7px)', left: '50%', transform: 'translateX(-50%)' };
  return (
    <span style={{ position: 'relative', display: 'inline-flex' }} onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)} onFocus={() => setShow(true)} onBlur={() => setShow(false)}>
      {children}
      {show && label != null && (
        <span role="tooltip" style={{ position: 'absolute', ...pos, zIndex: 500, whiteSpace: 'nowrap', background: 'var(--ink)', color: 'var(--surface)', fontSize: 12, fontWeight: 600, padding: '5px 10px', borderRadius: 7, boxShadow: 'var(--sh-2)', pointerEvents: 'none', animation: 'pop .12s ease' }}>
          {label}
        </span>
      )}
    </span>
  );
}

/* ---------- Kbd ---------- */
export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 22, height: 22, padding: '0 6px', fontSize: 11.5, fontWeight: 700, fontFamily: 'var(--mono)', background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderBottomWidth: 2, borderRadius: 6, color: 'var(--ink-2)' }}>
      {children}
    </kbd>
  );
}

/* ---------- Menu (kebab dropdown) ---------- */
export interface MenuItem { label: string; icon?: string; danger?: boolean; onClick: () => void; }
export function Menu({ items, icon = 'more', title }: { items: MenuItem[]; icon?: string; title?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));
  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-flex' }} onClick={(e) => e.stopPropagation()}>
      <button onClick={() => setOpen(!open)} title={title || 'Más acciones'} style={{ border: 'none', background: open ? 'var(--surface-2)' : 'none', color: 'var(--ink-3)', display: 'flex', padding: 6, borderRadius: 7, cursor: 'pointer' }}>
        <Icon name={icon} size={16} stroke={2.4} />
      </button>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', right: 0, zIndex: 300, minWidth: 180, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 11, boxShadow: 'var(--sh-3)', padding: 5, animation: 'pop .12s ease' }}>
          {items.map((it, i) => (
            <button key={i} onClick={() => { setOpen(false); it.onClick(); }}
              style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', textAlign: 'left', padding: '8px 11px', border: 'none', background: 'none', borderRadius: 7, fontSize: 13.5, fontWeight: 600, color: it.danger ? 'var(--bad)' : 'var(--ink)', cursor: 'pointer' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = it.danger ? 'var(--bad-soft)' : 'var(--surface-2)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}>
              {it.icon && <Icon name={it.icon} size={15} />}
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Select (styled native select for filters) ---------- */
export function Select({ value, onChange, options, width, style }: { value: string; onChange: (v: string) => void; options: Array<{ value: string; label: string }>; width?: number; style?: CSSProperties }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}
      style={{ padding: '7px 10px', fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', background: 'var(--surface)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-sm)', cursor: 'pointer', maxWidth: '100%', width, ...style }}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

/* ---------- Sparkline ---------- */
export function Sparkline({ values, width = 90, height = 28, tone = 'accent' }: { values: number[]; width?: number; height?: number; tone?: 'accent' | 'good' }) {
  if (values.length < 2) return null;
  const min = Math.min(...values), max = Math.max(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * (width - 4) + 2;
    const y = height - 3 - ((v - min) / range) * (height - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const color = tone === 'good' ? 'var(--good)' : 'var(--accent)';
  return (
    <svg width={width} height={height} style={{ display: 'block' }}>
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={Number(pts[pts.length - 1].split(',')[0])} cy={Number(pts[pts.length - 1].split(',')[1])} r={2.5} fill={color} />
    </svg>
  );
}
