import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, api } from '../AuthContext';

interface Appt {
  id: string; confirmation_number: string;
  agency_name: string; service_name: string;
  date: string; time_slot: string; status: string;
  notes?: string; rating?: number;
}

const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  scheduled:   { bg: '#fffbeb', color: '#b45309' },
  confirmed:   { bg: '#eff6ff', color: '#1d4ed8' },
  in_progress: { bg: '#f0fdf4', color: '#166534' },
  completed:   { bg: '#f3f4f6', color: '#374151' },
  cancelled:   { bg: '#fef2f2', color: '#dc2626' },
  no_show:     { bg: '#fff1f2', color: '#9f1239' },
};

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', background: 'var(--jm-offwhite)', padding: '32px 16px' },
  wrap: { maxWidth: 800, margin: '0 auto' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  h2: { fontSize: 24, fontWeight: 800, color: 'var(--jm-black)' },
  btn: { background: 'var(--jm-green)', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: 8, fontWeight: 700, fontSize: 14, cursor: 'pointer' },
  card: { background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 8px rgba(0,0,0,0.06)', marginBottom: 16 },
  badge: { display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 700, marginBottom: 12 },
  confNum: { fontSize: 13, color: '#888', fontFamily: 'monospace', marginBottom: 8 },
  title: { fontSize: 17, fontWeight: 700, color: 'var(--jm-black)', marginBottom: 4 },
  meta: { fontSize: 14, color: '#555', marginBottom: 12 },
  actions: { display: 'flex', gap: 10, flexWrap: 'wrap' as const },
  actBtn: { padding: '7px 14px', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer', border: 'none' },
  empty: { textAlign: 'center' as const, padding: '48px 24px', color: '#888' },
};

export default function MyAppointments() {
  const { user, token } = useAuth();
  const nav = useNavigate();
  const [appts, setAppts] = useState<Appt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { nav('/login'); return; }
    api('/appointments/my', {}, token).then(d => { setAppts(d); setLoading(false); }).catch(() => setLoading(false));
  }, [user, token]);

  async function cancel(id: string) {
    if (!confirm('Cancel this appointment?')) return;
    await api(`/appointments/${id}/cancel`, { method: 'PATCH' }, token);
    setAppts(a => a.map(x => x.id === id ? { ...x, status: 'cancelled' } : x));
  }

  const upcoming = appts.filter(a => !['completed', 'cancelled', 'no_show'].includes(a.status));
  const past = appts.filter(a => ['completed', 'cancelled', 'no_show'].includes(a.status));

  function ApptCard({ a }: { a: Appt }) {
    const sc = STATUS_COLORS[a.status] || STATUS_COLORS.scheduled;
    const canCancel = ['scheduled', 'confirmed'].includes(a.status);
    const canRate = a.status === 'completed' && !a.rating;
    return (
      <div style={s.card}>
        <div style={{ ...s.badge, ...sc }}>{a.status.replace('_', ' ').toUpperCase()}</div>
        <div style={s.confNum}>Ref: {a.confirmation_number}</div>
        <div style={s.title}>{a.agency_name}</div>
        <div style={s.meta}>
          🔧 {a.service_name}<br />
          📅 {a.date} · ⏰ {a.time_slot}
          {a.notes && <><br />📝 {a.notes}</>}
          {a.rating && <><br />⭐ You rated: {a.rating}/5</>}
        </div>
        {(canCancel || canRate) && (
          <div style={s.actions}>
            {canCancel && (
              <button style={{ ...s.actBtn, background: '#fef2f2', color: '#dc2626' }} onClick={() => cancel(a.id)}>
                Cancel
              </button>
            )}
            {canRate && (
              <button style={{ ...s.actBtn, background: 'var(--jm-gold)', color: 'var(--jm-black)' }} onClick={() => nav(`/rate/${a.id}?type=appt`)}>
                ⭐ Rate Service
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  if (loading) return <div style={s.page}><div style={s.wrap}><div style={{ color: '#888', textAlign: 'center', paddingTop: 48 }}>Loading...</div></div></div>;

  return (
    <div style={s.page}>
      <div style={s.wrap}>
        <div style={s.header}>
          <div style={s.h2}>My Bookings</div>
          <button style={s.btn} onClick={() => nav('/book')}>+ New Appointment</button>
        </div>

        {appts.length === 0 ? (
          <div style={s.empty}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>📅</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>No appointments yet</div>
            <div style={{ marginBottom: 24 }}>Book your first appointment with a government agency</div>
            <button style={s.btn} onClick={() => nav('/book')}>Book Appointment</button>
          </div>
        ) : (
          <>
            {upcoming.length > 0 && (
              <>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#555', marginBottom: 12 }}>UPCOMING ({upcoming.length})</div>
                {upcoming.map(a => <ApptCard key={a.id} a={a} />)}
              </>
            )}
            {past.length > 0 && (
              <>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#555', margin: '24px 0 12px' }}>PAST ({past.length})</div>
                {past.map(a => <ApptCard key={a.id} a={a} />)}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
