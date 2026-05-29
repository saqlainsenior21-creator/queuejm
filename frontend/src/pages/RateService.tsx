import { useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../AuthContext';

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', background: 'var(--jm-offwhite)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { background: '#fff', borderRadius: 12, padding: 40, width: '100%', maxWidth: 460, boxShadow: '0 4px 24px rgba(0,0,0,0.08)', textAlign: 'center' as const },
  icon: { fontSize: 52, marginBottom: 12 },
  h2: { fontSize: 22, fontWeight: 800, color: 'var(--jm-black)', marginBottom: 8 },
  sub: { color: '#666', fontSize: 14, marginBottom: 32 },
  stars: { display: 'flex', gap: 12, justifyContent: 'center', marginBottom: 28 },
  star: { fontSize: 44, cursor: 'pointer', transition: 'transform 0.1s', lineHeight: 1 },
  label: { display: 'block', fontSize: 13, fontWeight: 600, color: '#333', marginBottom: 8, textAlign: 'left' as const },
  textarea: { width: '100%', padding: '10px 14px', border: '1.5px solid #ddd', borderRadius: 8, fontSize: 15, resize: 'vertical' as const, minHeight: 80, boxSizing: 'border-box' as const, fontFamily: 'inherit', marginBottom: 20 },
  btn: { background: 'var(--jm-green)', color: '#fff', border: 'none', padding: '13px 0', borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: 'pointer', width: '100%' },
  err: { background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8, padding: '10px 14px', fontSize: 14, color: '#dc2626', marginBottom: 16 },
  success: { textAlign: 'center' as const },
};

const LABELS = ['', 'Very Poor', 'Poor', 'Okay', 'Good', 'Excellent'];
const COLORS = ['', '#dc2626', '#f97316', '#eab308', '#22c55e', '#16a34a'];

export default function RateService() {
  const { id } = useParams<{ id: string }>();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const isAppt = sp.get('type') === 'appt';

  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    if (!rating) { setErr('Please select a rating'); return; }
    setErr(''); setLoading(true);
    try {
      const path = isAppt ? `/appointments/${id}/rate` : `/queue/${id}/rate`;
      await api(path, { method: 'POST', body: JSON.stringify({ rating, comment }) });
      setDone(true);
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  }

  const active = hovered || rating;

  if (done) return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={{ fontSize: 64, marginBottom: 16 }}>🙏</div>
        <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--jm-black)', marginBottom: 8 }}>Thank You!</div>
        <div style={{ color: '#666', marginBottom: 28 }}>Your feedback helps improve government services for all Jamaicans.</div>
        <div style={{ marginBottom: 12 }}>
          {[1, 2, 3, 4, 5].map(n => <span key={n} style={{ fontSize: 32 }}>{n <= rating ? '⭐' : '☆'}</span>)}
        </div>
        <div style={{ fontSize: 16, fontWeight: 700, color: COLORS[rating], marginBottom: 28 }}>{LABELS[rating]}</div>
        <button style={s.btn} onClick={() => nav('/')}>Back to Home</button>
      </div>
    </div>
  );

  return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={s.icon}>⭐</div>
        <div style={s.h2}>Rate Your Experience</div>
        <div style={s.sub}>How was the service you received today?</div>

        {err && <div style={s.err}>{err}</div>}

        <div style={s.stars}>
          {[1, 2, 3, 4, 5].map(n => (
            <span key={n} style={{ ...s.star, transform: active >= n ? 'scale(1.15)' : 'scale(1)', filter: active >= n ? 'none' : 'grayscale(1) opacity(0.4)' }}
              onMouseEnter={() => setHovered(n)} onMouseLeave={() => setHovered(0)}
              onClick={() => setRating(n)}>
              ⭐
            </span>
          ))}
        </div>

        {active > 0 && (
          <div style={{ fontSize: 16, fontWeight: 700, color: COLORS[active], marginBottom: 20, height: 24 }}>
            {LABELS[active]}
          </div>
        )}

        <div>
          <label style={s.label}>Comments <span style={{ fontWeight: 400, color: '#888' }}>(optional)</span></label>
          <textarea style={s.textarea} value={comment} onChange={e => setComment(e.target.value)}
            placeholder="What went well? What could be improved?" />
        </div>

        <button style={{ ...s.btn, opacity: !rating ? 0.6 : 1 }} disabled={loading || !rating} onClick={submit}>
          {loading ? 'Submitting...' : 'Submit Rating'}
        </button>
      </div>
    </div>
  );
}
