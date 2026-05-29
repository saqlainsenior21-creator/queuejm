import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, api } from '../AuthContext';

interface Stats {
  total_appointments: number; total_queue: number; avg_rating: number | null;
  by_agency: { short_name: string; appts: number; avg_rating: number | null }[];
  today_queue: number; citizens: number;
}
interface User { id: string; name: string; email: string; role: string; phone?: string; agency_id?: string; active: number; created_at: string; }

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', background: 'var(--jm-offwhite)', padding: '24px 16px' },
  wrap: { maxWidth: 1100, margin: '0 auto' },
  h2: { fontSize: 22, fontWeight: 800, color: 'var(--jm-black)', marginBottom: 24 },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, marginBottom: 28 },
  statCard: { background: '#fff', borderRadius: 10, padding: '18px 20px', textAlign: 'center' as const, boxShadow: '0 1px 6px rgba(0,0,0,0.06)' },
  statNum: { fontSize: 32, fontWeight: 900, color: 'var(--jm-green)' },
  statLabel: { fontSize: 13, color: '#666', marginTop: 4 },
  card: { background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 8px rgba(0,0,0,0.06)', marginBottom: 24 },
  panelTitle: { fontSize: 16, fontWeight: 700, color: 'var(--jm-black)', marginBottom: 16 },
  table: { width: '100%', borderCollapse: 'collapse' as const, fontSize: 14 },
  th: { textAlign: 'left' as const, padding: '8px 12px', background: 'var(--jm-offwhite)', fontWeight: 700, fontSize: 12, color: '#555', borderBottom: '2px solid #e5e7eb' },
  td: { padding: '10px 12px', borderBottom: '1px solid #f3f4f6', verticalAlign: 'middle' as const },
  badge: { display: 'inline-block', padding: '2px 8px', borderRadius: 12, fontSize: 11, fontWeight: 700 },
  tabs: { display: 'flex', gap: 4, marginBottom: 20, background: 'var(--jm-offwhite)', padding: 4, borderRadius: 8, width: 'fit-content' },
  tab: { padding: '7px 16px', borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: 'pointer', border: 'none', background: 'transparent', color: '#555' },
  tabAct: { background: '#fff', color: 'var(--jm-green)', boxShadow: '0 1px 4px rgba(0,0,0,0.1)' },
};

const ROLE_COLORS: Record<string, React.CSSProperties> = {
  admin:   { background: '#fdf2fb', color: '#86198f' },
  agent:   { background: '#eff6ff', color: '#1d4ed8' },
  citizen: { background: '#f0fdf4', color: '#166534' },
};

export default function AdminDashboard() {
  const { user, token } = useAuth();
  const nav = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [tab, setTab] = useState<'overview' | 'users'>('overview');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || user.role !== 'admin') { nav('/'); return; }
    Promise.all([
      api('/admin/stats', {}, token),
      api('/admin/users', {}, token),
    ]).then(([s, u]) => { setStats(s); setUsers(u); setLoading(false); }).catch(() => setLoading(false));
  }, [user, token]);

  if (loading) return <div style={s.page}><div style={{ textAlign: 'center', paddingTop: 60, color: '#888' }}>Loading...</div></div>;

  return (
    <div style={s.page}>
      <div style={s.wrap}>
        <div style={s.h2}>⚙️ Admin Dashboard</div>

        {/* Stats */}
        {stats && (
          <div style={s.statsRow}>
            {[
              { n: stats.total_appointments, l: 'Total Appointments' },
              { n: stats.total_queue, l: 'Total Queue Entries' },
              { n: stats.today_queue, l: "Today's Queue" },
              { n: stats.citizens, l: 'Registered Citizens' },
              { n: stats.avg_rating ? `${Math.round(stats.avg_rating * 10) / 10} ⭐` : 'N/A', l: 'Avg Rating' },
            ].map(st => (
              <div key={st.l} style={s.statCard}>
                <div style={s.statNum}>{st.n}</div>
                <div style={s.statLabel}>{st.l}</div>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div style={s.tabs}>
          {(['overview', 'users'] as const).map(t => (
            <button key={t} style={{ ...s.tab, ...(tab === t ? s.tabAct : {}) }} onClick={() => setTab(t)}>
              {t === 'overview' ? '📊 By Agency' : '👤 Users'}
            </button>
          ))}
        </div>

        {tab === 'overview' && stats && (
          <div style={s.card}>
            <div style={s.panelTitle}>Appointments by Agency</div>
            <table style={s.table}>
              <thead>
                <tr>
                  <th style={s.th}>Agency</th>
                  <th style={s.th}>Appointments</th>
                  <th style={s.th}>Avg Rating</th>
                </tr>
              </thead>
              <tbody>
                {stats.by_agency.map(ag => (
                  <tr key={ag.short_name}>
                    <td style={{ ...s.td, fontWeight: 600 }}>{ag.short_name}</td>
                    <td style={s.td}>{ag.appts}</td>
                    <td style={s.td}>{ag.avg_rating ? `${Math.round(ag.avg_rating * 10) / 10} ⭐` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'users' && (
          <div style={s.card}>
            <div style={s.panelTitle}>System Users ({users.length})</div>
            <div style={{ overflowX: 'auto' as const }}>
              <table style={s.table}>
                <thead>
                  <tr>
                    <th style={s.th}>Name</th>
                    <th style={s.th}>Email</th>
                    <th style={s.th}>Role</th>
                    <th style={s.th}>Phone</th>
                    <th style={s.th}>Status</th>
                    <th style={s.th}>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id}>
                      <td style={{ ...s.td, fontWeight: 600 }}>{u.name}</td>
                      <td style={s.td}>{u.email}</td>
                      <td style={s.td}><span style={{ ...s.badge, ...ROLE_COLORS[u.role] }}>{u.role}</span></td>
                      <td style={{ ...s.td, fontSize: 12, color: '#888' }}>{u.phone || '—'}</td>
                      <td style={s.td}>
                        <span style={{ ...s.badge, background: u.active ? '#f0fdf4' : '#fef2f2', color: u.active ? '#166534' : '#dc2626' }}>
                          {u.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td style={{ ...s.td, fontSize: 12, color: '#888' }}>{u.created_at?.split('T')[0] || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
