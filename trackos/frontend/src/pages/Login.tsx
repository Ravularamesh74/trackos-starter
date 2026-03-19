import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { setCredentials, setAuthError } from '../store';
import { authApi } from '../services/api.service';

export default function Login() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await authApi.login(form.email, form.password);
      dispatch(setCredentials(data));
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: '#08090c',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: "'Barlow Condensed', sans-serif",
    }}>
      {/* Crosshair grid background */}
      <div style={{
        position: 'fixed', inset: 0, opacity: 0.04,
        backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
        backgroundSize: '60px 60px',
      }} />

      <div style={{ position: 'relative', width: 420, padding: '0 24px' }}>
        {/* Logo */}
        <div style={{ marginBottom: 48, textAlign: 'center' }}>
          <div style={{
            fontSize: 11, letterSpacing: '0.3em', color: '#00e5a0',
            fontFamily: "'IBM Plex Mono', monospace", marginBottom: 12,
            textTransform: 'uppercase',
          }}>
            ▸ SYSTEM ACCESS
          </div>
          <div style={{ fontSize: 64, fontWeight: 900, color: '#fff', lineHeight: 1, letterSpacing: '-2px' }}>
            TRACK<span style={{ color: '#00e5a0' }}>OS</span>
          </div>
          <div style={{ fontSize: 13, color: '#4a5568', marginTop: 8, fontFamily: "'IBM Plex Mono', monospace" }}>
            Real-time location intelligence platform
          </div>
        </div>

        {/* Form card */}
        <div style={{
          background: '#111318',
          border: '1px solid #2a3045',
          borderRadius: 12,
          padding: 36,
        }}>
          {error && (
            <div style={{
              background: '#1a0808', border: '1px solid #5a1010',
              borderRadius: 6, padding: '10px 14px', marginBottom: 20,
              fontSize: 13, color: '#f05050', fontFamily: "'IBM Plex Mono', monospace",
            }}>
              ✕ {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 10, letterSpacing: '0.15em', color: '#4a5568', display: 'block', marginBottom: 8, textTransform: 'uppercase', fontFamily: "'IBM Plex Mono', monospace" }}>
                Email address
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                style={{
                  width: '100%', background: '#0d0f14', border: '1px solid #2a3045',
                  borderRadius: 6, padding: '12px 14px', fontSize: 14, color: '#e2e8f0',
                  outline: 'none', fontFamily: "'IBM Plex Mono', monospace",
                  boxSizing: 'border-box',
                }}
                placeholder="operator@trackos.io"
              />
            </div>

            <div style={{ marginBottom: 28 }}>
              <label style={{ fontSize: 10, letterSpacing: '0.15em', color: '#4a5568', display: 'block', marginBottom: 8, textTransform: 'uppercase', fontFamily: "'IBM Plex Mono', monospace" }}>
                Password
              </label>
              <input
                type="password"
                required
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                style={{
                  width: '100%', background: '#0d0f14', border: '1px solid #2a3045',
                  borderRadius: 6, padding: '12px 14px', fontSize: 14, color: '#e2e8f0',
                  outline: 'none', fontFamily: "'IBM Plex Mono', monospace",
                  boxSizing: 'border-box',
                }}
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%', background: loading ? '#111' : '#00e5a0',
                border: 'none', borderRadius: 6, padding: '14px',
                fontSize: 13, fontWeight: 700, letterSpacing: '0.1em',
                color: loading ? '#4a5568' : '#000', cursor: loading ? 'not-allowed' : 'pointer',
                fontFamily: "'IBM Plex Mono', monospace", textTransform: 'uppercase',
                transition: 'all 0.15s',
              }}
            >
              {loading ? 'AUTHENTICATING...' : '▸ ACCESS SYSTEM'}
            </button>
          </form>
        </div>

        <div style={{ textAlign: 'center', marginTop: 20, fontSize: 11, color: '#2a3045', fontFamily: "'IBM Plex Mono', monospace" }}>
          TRACKOS v1.0.0 · SECURED · AES-256
        </div>
      </div>
    </div>
  );
}
