import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, api } from '../AuthContext';

interface QEntry { id: string; queue_number: number; status: string; service_name: string; citizen_name?: string; citizen_phone?: string; called_at?: string; window_number?: number; }
interface Appt { id: string; confirmation_number: string; citizen_name: string; citizen_phone: string; service_name: string; time_slot: string; status: string; }
interface Stats { waiting: number; serving: number; appointments_today: number; completed_today: number; }

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', background: 'var(--jm-offwhite)', padding: '24px 16px' },
  wrap: { maxWidth: 1100, margin: '0 auto' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap' as const, gap: 12 },
  h2: { fontSize: 22, fontWeight: 800, color: 'var(--jm-black)' },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 16, marginBottom: 28 },
  statCard: { background: '#fff', borderRadius: 10, padding: '18px 20px', textAlign: 'center' as const, boxShadow: '0 1px 6px rgba(0,0,0,0.06)' },
  statNum: { fontSize: 32, fontWeight: 900, color: 'var(--jm-green)' },
  statLabel: { fontSize: 13, color: '#666', marginTop: 4 },
  cols: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: 20 },
  panel: { background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 8px rgba(0,0,0,0.06)' },
  panelTitle: { fontSize: 16, fontWeight: 700, color: 'var(--jm-black)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 },
  qRow: { display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid #f3f4f6' },
  qNum: { fontSize: 22, fontWeight: 900, color: 'var(--jm-green)', minWidth: 48, textAlign: 'center' as const },
  qInfo: { flex: 1 },
  qName: { fontWeight: 600, fontSize: 14, color: 'var(--jm-black)' },
  qService: { fontSize: 12, color: '#888' },
  qActions: { display: 'flex', gap: 6, flexWrap: 'wrap' as const },
  btn: { padding: '6px 12px', borderRadius: 6, fontWeight: 600, fontSize: 12, cursor: 'pointer', border: 'none' },
  btnGreen: { background: 'var(--jm-green)', color: '#fff' },
  btnGold: { background: 'var(--jm-gold)', color: 'var(--jm-black)' },
  btnGray: { background: '#f3f4f6', color: '#374151' },
  btnRed: { background: '#fef2f2', color: '#dc2626' },
  badge: { display: 'inline-block', padding: '2px 8px', borderRadius: 12, fontSize: 11, fontWeight: 700 },
  input: { padding: '6px 10px', border: '1.5px solid #ddd', borderRadius: 6, fontSize: 13, width: 60, textAlign: 'center' as const },
  empty: { color: '#aaa', fontSize: 14, textAlign: 'center' as const, padding: '20px 0' },
};

const STATUS_STYLE: Record<string, React.CSSProperties> = {
  waiting:  { background: '#fffbeb', color: '#b45309' },
  called:   { background: '#eff6ff', color: '#1d4ed8' },
  serving:  { background: '#f0fdf4', color: '#166534' },
};

export default function AgentDashboard() {
  const { user, token } = useAuth();
  const nav = useNavigate();
  const [data, setData] = useState<{ stats: Stats; queue: QEntry[]; appointments: Appt[]; date: string } | null>(null);
  const [windowNums, setWindowNums] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    api('/agent/dashboard', {}, token)
      .then(d => { setData(d); setLoading(false); })
      .catch(() => { setLoading(false); });
  }, [token]);

  useEffect(() => {
    if (!user || (user.role !== 'agent' && user.role !== 'admin')) { nav('/'); return; }
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [user]);

  async function callNext(id: string) {
    const w = windowNums[id] || '';
    await api(`/queue/${id}/call`, { method: 'PATCH', body: JSON.stringify({ window_number: w || null }) }, token);
    load();
  }

  async function qAction(id: string, action: 'serve' | 'complete' | 'skip') {
    await api(`/queue/${id}/${action}`, { method: 'PATCH', body: JSON.stringify({}) }, token);
    load();
  }

  async function apptAction(id: string, status: string) {
    await api(`/appointments/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }, token);
    load();
  }

  if (loading) return <div style={s.page}><div style={{ textAlign: 'center', paddingTop: 60, color: '#888' }}>Loading dashboard...</div></div>;

  const { stats, queue, appointments, date } = data!;

  return (
    <div style={s.page}>
      <div style={s.wrap}>
        <div style={s.header}>
          <div>
            <div style={s.h2}>🖥️ Agent Dashboard</div>
            <div style={{ fontSize: 13, color: '#888' }}>Today: {date} · Auto-refreshes every 20s</div>
          </div>
          <button style={{ ...s.btn, ...s.btnGreen, padding: '8px 16px', fontSize: 13 }} onClick={load}>🔄 Refresh</button>
        </div>

        {/* Stats */}
        <div style={s.statsRow}>
          {[
            { n: stats.waiting, l: 'Waiting' },
            { n: stats.serving, l: 'Serving' },
            { n: stats.appointments_today, l: "Today's Appts" },
            { n: stats.completed_today, l: 'Completed Today' },
          ].map(st => (
            <div key={st.l} style={s.statCard}>
              <div style={s.statNum}>{st.n}</div>
              <div style={s.statLabel}>{st.l}</div>
            </div>
          ))}
        </div>

        <div style={s.cols}>
          {/* Queue Panel */}
          <div style={s.panel}>
            <div style={s.panelTitle}>🔢 Queue ({queue.length})</div>
            {queue.length === 0 ? <div style={s.empty}>Queue is empty</div> : queue.map(q => (
              <div key={q.id} style={s.qRow}>
                <div style={s.qNum}>#{q.queue_number}</div>
                <div style={s.qInfo}>
                  <div style={s.qName}>{q.citizen_name || 'Walk-in'}</div>
                  <div style={s.qService}>{q.service_name} · <span style={{ ...s.badge, ...STATUS_STYLE[q.status] }}>{q.status}</span></div>
                  {q.window_number && <div style={{ fontSize: 11, color: '#888' }}>Window {q.window_number}</div>}
                </div>
                <div style={s.qActions}>
                  {q.status === 'waiting' && (
                    <>
                      <input style={s.input} placeholder="Win#" value={windowNums[q.id] || ''} onChange={e => setWindowNums(w => ({ ...w, [q.id]: e.target.value }))} />
                      <button style={{ ...s.btn, ...s.btnGreen }} onClick={() => callNext(q.id)}>Call</button>
                      <button style={{ ...s.btn, ...s.btnRed }} onClick={() => qAction(q.id, 'skip')}>Skip</button>
                    </>
                  )}
                  {q.status === 'called' && (
                    <>
                      <button style={{ ...s.btn, ...s.btnGold }} onClick={() => qAction(q.id, 'serve')}>Serving</button>
                      <button style={{ ...s.btn, ...s.btnRed }} onClick={() => qAction(q.id, 'skip')}>Skip</button>
                    </>
                  )}
                  {q.status === 'serving' && (
                    <button style={{ ...s.btn, ...s.btnGreen }} onClick={() => qAction(q.id, 'complete')}>Complete</button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Appointments Panel */}
          <div style={s.panel}>
            <div style={s.panelTitle}>📅 Today's Appointments ({appointments.length})</div>
            {appointments.length === 0 ? <div style={s.empty}>No appointments today</div> : appointments.map(a => (
              <div key={a.id} style={s.qRow}>
                <div style={s.qInfo}>
                  <div style={s.qName}>{a.citizen_name}</div>
                  <div style={s.qService}>{a.service_name} · ⏰ {a.time_slot}</div>
                  <div style={{ fontSize: 12, color: '#888' }}>📱 {a.citizen_phone || 'No phone'} · Ref: {a.confirmation_number}</div>
                </div>
                <div style={s.qActions}>
                  {a.status === 'scheduled' && (
                    <button style={{ ...s.btn, ...s.btnGold }} onClick={() => apptAction(a.id, 'confirmed')}>Confirm</button>
                  )}
                  {['scheduled', 'confirmed'].includes(a.status) && (
                    <button style={{ ...s.btn, ...s.btnGreen }} onClick={() => apptAction(a.id, 'in_progress')}>Start</button>
                  )}
                  {a.status === 'in_progress' && (
                    <button style={{ ...s.btn, ...s.btnGreen }} onClick={() => apptAction(a.id, 'completed')}>Done</button>
                  )}
                  {['scheduled', 'confirmed'].includes(a.status) && (
                    <button style={{ ...s.btn, ...s.btnRed }} onClick={() => apptAction(a.id, 'no_show')}>No Show</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
