'use client';

import React, { useState } from 'react';

export default function LoginPage() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        window.location.href = '/';
      } else {
        const data = await res.json().catch(() => ({}));
        setError((data as { error?: string }).error || 'Error al iniciar sesión');
      }
    } catch {
      setError('Error de conexión. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--surface-2)' }}>
      <div style={{ width: 360, background: 'var(--surface)', borderRadius: 16, border: '1px solid var(--border)', boxShadow: 'var(--sh-2)', padding: 36 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>🎓</div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '-.02em' }}>Northwind</div>
            <div style={{ fontSize: 12, color: 'var(--ink-3)', fontWeight: 600 }}>Learning Center</div>
          </div>
        </div>

        <h1 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800, letterSpacing: '-.02em' }}>Iniciar sesión</h1>
        <p style={{ margin: '0 0 24px', fontSize: 14, color: 'var(--ink-3)' }}>Introduce la contraseña de administrador.</p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>
              Contraseña
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              required
              style={{ width: '100%', padding: '10px 12px', fontSize: 14, border: '1.5px solid var(--border-strong)', borderRadius: 9, background: 'var(--surface)', color: 'var(--ink)', fontFamily: 'inherit', boxSizing: 'border-box', outline: 'none' }}
            />
          </div>

          {error && (
            <div style={{ padding: '10px 14px', background: 'var(--bad-soft)', border: '1px solid var(--bad)', borderRadius: 9, fontSize: 13.5, color: 'var(--bad)' }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            style={{ padding: '11px', fontSize: 15, fontWeight: 700, background: loading || !password ? 'var(--ink-3)' : 'var(--accent)', color: '#fff', border: 'none', borderRadius: 10, cursor: loading || !password ? 'not-allowed' : 'pointer', fontFamily: 'inherit', transition: 'background .15s' }}
          >
            {loading ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  );
}
