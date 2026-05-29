import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth, api } from '../AuthContext';

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', background: 'var(--jm-offwhite)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { background: '#fff', borderRadius: 12, padding: 40, width: '100%', maxWidth: 420, boxShadow: '0 4px 24px rgba(0,0,0,0.08)' },
  logo: { textAlign: 'center', marginBottom: 24 },
  logoText: { fontSize: 28, fontWeight: 800, color: 'var(--jm-green)' },
  sub: { fontSize: 14, color: '#666', marginTop: 4 },
  label: { display: 'block', fontSize: 13, fontWeight: 600, color: '#333', marginBottom: 6 },
  input: { width: '100%', padding: '10px 14px', border: '1.5px solid #ddd', borderRadius: 8, fontSize: 15, outline: 'none', boxSizing: 'border-box' },
  btn: { width: '100%', background: 'var(--jm-green)', color: '#fff', border: 'none', padding: '12px 0', borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: 'pointer', marginTop: 8 },
  err: { background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8, padding: '10px 14px', fontSize: 14, color: '#dc2626', marginBottom: 16 },
  footer: { textAlign: 'center', marginTop: 20, fontSize: 14, color: '#666' },
};

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(''); setLoading(true);
    try {
      const data = await api('/auth/login', { method: 'POST', body: JSON.stringify(form) });
      login(data.token, data.user);
      nav(data.user.role === 'admin' ? '/admin' : data.user.role === 'agent' ? '/agent' : '/');
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={s.logo}>
          <div style={s.logoText}>🏛️ QueueJM</div>
          <div style={s.sub}>Sign in to your account</div>
        </div>
        {err && <div style={s.err}>{err}</div>}
        <form onSubmit={submit}>
          <div style={{ marginBottom: 16 }}>
            <label style={s.label}>Email Address</label>
            <input style={s.input} type="email" required value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="you@example.com" />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={s.label}>Password</label>
            <input style={s.input} type="password" required value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="••••••••" />
          </div>
          <button style={s.btn} disabled={loading}>{loading ? 'Signing in...' : 'Sign In'}</button>
        </form>
        <div style={s.footer}>
          Don't have an account? <Link to="/register" style={{ color: 'var(--jm-green)', fontWeight: 600 }}>Register</Link>
        </div>
      </div>
    </div>
  );
}
