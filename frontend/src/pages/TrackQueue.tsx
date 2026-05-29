import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../AuthContext';

interface QEntry {
  id: string; queue_number: number; status: string;
  agency_name: string; service_name: string; date: string;
  position: number; estimated_wait_minutes: number;
  called_at?: string; window_number?: number;
  citizen_name?: string;
}

const STATUS_INFO: Record<string, { label: string; color: string; icon: string; bg: string }> = {
  waiting:   { label: 'Waiting',    color: '#b45309', icon: '⏳', bg: '#fffbeb' },
  called:    { label: 'Called!',    color: '#1d4ed8', icon: '📢', bg: '#eff6ff' },
  serving:   { label: 'Serving',    color: '#166534', icon: '✅', bg: '#f0fdf4' },
  completed: { label: 'Completed',  color: '#374151', icon: '🎉', bg: '#f9fafb' },
  skipped:   { label: 'Skipped',    color: '#dc2626', icon: '⏭️', bg: '#fef2f2' },
};

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', background: 'var(--jm-offwhite)', padding: '32px 16px' },
  wrap: { maxWidth: 500, margin: '0 auto' },
  card: { background: '#fff', borderRadius: 12, padding: 32, boxShadow: '0 2px 12px rgba(0,0,0,0.06)', textAlign: 'center' as const },
  big: { fontSize: 80, fontWeight: 900, color: 'var(--jm-green)', lineHeight: 1, marginBottom: 4 },
  agency: { fontSize: 18, fontWeight: 700, color: 'var(--jm-black)', marginBottom: 4 },
  service: { fontSize: 14, color: '#666', marginBottom: 24 },
  statusBadge: { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 20px', borderRadius: 24, fontWeight: 700, fontSize: 16, marginBottom: 20 },
  stats: { display: 'flex', gap: 20, justifyContent: 'center', marginBottom: 24 },
  stat: { textAlign: 'center' as const },
  statNum: { fontSize: 28, fontWeight: 900, color: 'var(--jm-black)' },
  statLabel: { fontSize: 12, color: '#888' },
  alert: { background: '#eff6ff', border: '1px solid #93c5fd', borderRadius: 10, padding: '16px 20px', marginBottom: 20 },
  btn: { background: 'var(--jm-green)', color: '#fff', border: 'none', padding: '11px 24px', borderRadius: 8, fontWeight: 700, fontSize: 15, cursor: 'pointer' },
  btnGold: { background: 'var(--jm-gold)', color: 'var(--jm-black)', border: 'none', padding: '11px 24px', borderRadius: 8, fontWeight: 700, fontSize: 15, cursor: 'pointer', marginLeft: 10 },
  refresh: { fontSize: 12, color: '#888', marginTop: 16 },
};

export default function TrackQueue() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const [entry, setEntry] = useState<QEntry | null>(null);
  const [err, setErr] = useState('');
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const load = useCallback(() => {
    if (!id) return;
    api(`/queue/status/${id}`)
      .then(d => { setEntry(d); setLastRefresh(new Date()); })
      .catch(e => setErr(e.message));
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000); // refresh every 15s
    return () => clearInterval(t);
  }, [load]);

  if (err) return (
    <div style={s.page}><div style={s.wrap}><div style={s.card}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>❌</div>
      <div style={{ fontWeight: 700, marginBottom: 16 }}>Queue entry not found</div>
      <button style={s.btn} onClick={() => nav('/queue')}>Back to Queue</button>
    </div></div></div>
  );

  if (!entry) return (
    <div style={s.page}><div style={s.wrap}><div style={s.card}>
      <div style={{ color: '#888' }}>Loading...</div>
    </div></div></div>
  );

  const st = STATUS_INFO[entry.status] || STATUS_INFO.waiting;

  return (
    <div style={s.page}>
      <div style={s.wrap}>
        <div style={s.card}>
          <div style={{ fontSize: 13, color: '#888', marginBottom: 8 }}>{entry.date}</div>
          <div style={s.big}>#{entry.queue_number}</div>
          <div style={s.agency}>{entry.agency_name}</div>
          <div style={s.service}>{entry.service_name}</div>
          {entry.citizen_name && <div style={{ fontSize: 14, color: '#555', marginBottom: 16 }}>👤 {entry.citizen_name}</div>}

          <div style={{ ...s.statusBadge, background: st.bg, color: st.color }}>
            <span>{st.icon}</span> {st.label}
          </div>

          {entry.status === 'waiting' && entry.position > 0 && (
            <div style={s.stats}>
              <div style={s.stat}>
                <div style={s.statNum}>{entry.position}</div>
                <div style={s.statLabel}>Ahead of you</div>
              </div>
              <div style={s.stat}>
                <div style={s.statNum}>~{entry.estimated_wait_minutes}m</div>
                <div style={s.statLabel}>Est. wait</div>
              </div>
            </div>
          )}

          {entry.status === 'called' && (
            <div style={s.alert}>
              <div style={{ fontWeight: 700, color: '#1d4ed8', fontSize: 16, marginBottom: 4 }}>
                📢 You've been called!
              </div>
              {entry.window_number && (
                <div style={{ fontSize: 15, color: '#1e40af' }}>
                  Please proceed to <strong>Window {entry.window_number}</strong>
                </div>
              )}
            </div>
          )}

          {entry.status === 'completed' && (
            <div>
              <div style={{ color: '#166534', fontWeight: 600, marginBottom: 20 }}>Service complete! Thank you.</div>
              <button style={s.btn} onClick={() => nav(`/rate/${entry.id}`)}>⭐ Rate This Service</button>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 20, gap: 10 }}>
            <button style={s.btn} onClick={load}>🔄 Refresh</button>
            {entry.status !== 'completed' && <button style={s.btnGold} onClick={() => nav('/')}>Home</button>}
          </div>

          <div style={s.refresh}>
            Auto-refreshes every 15 seconds · Last: {lastRefresh.toLocaleTimeString()}
          </div>
        </div>
      </div>
    </div>
  );
}
