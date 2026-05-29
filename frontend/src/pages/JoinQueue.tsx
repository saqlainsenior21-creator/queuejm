import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth, api } from '../AuthContext';

interface Agency { id: string; name: string; short_name: string; address: string; parish: string; }
interface Service { id: string; name: string; duration_minutes: number; }
interface LiveQ { waiting: number; serving?: { queue_number: number; service_name: string }; }

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', background: 'var(--jm-offwhite)', padding: '32px 16px' },
  wrap: { maxWidth: 600, margin: '0 auto' },
  card: { background: '#fff', borderRadius: 12, padding: 32, boxShadow: '0 2px 12px rgba(0,0,0,0.06)', marginBottom: 24 },
  h2: { fontSize: 22, fontWeight: 800, color: 'var(--jm-black)', marginBottom: 4 },
  sub: { color: '#666', fontSize: 14, marginBottom: 24 },
  label: { display: 'block', fontSize: 13, fontWeight: 600, color: '#333', marginBottom: 6 },
  select: { width: '100%', padding: '10px 14px', border: '1.5px solid #ddd', borderRadius: 8, fontSize: 15, background: '#fff', boxSizing: 'border-box' as const },
  input: { width: '100%', padding: '10px 14px', border: '1.5px solid #ddd', borderRadius: 8, fontSize: 15, boxSizing: 'border-box' as const },
  btn: { background: 'var(--jm-green)', color: '#fff', border: 'none', padding: '13px 0', borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: 'pointer', width: '100%' },
  err: { background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8, padding: '10px 14px', fontSize: 14, color: '#dc2626', marginBottom: 16 },
  liveBar: { background: 'var(--jm-offwhite)', borderRadius: 10, padding: '14px 18px', marginBottom: 20, display: 'flex', gap: 20, flexWrap: 'wrap' as const },
  liveStat: { textAlign: 'center' as const },
  liveNum: { fontSize: 28, fontWeight: 900, color: 'var(--jm-green)', lineHeight: 1 },
  liveLabel: { fontSize: 12, color: '#666', marginTop: 4 },
  success: { background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 12, padding: 32, textAlign: 'center' as const },
  mb: { marginBottom: 20 },
};

export default function JoinQueue() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const nav = useNavigate();

  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [live, setLive] = useState<LiveQ | null>(null);

  const [agencyId, setAgencyId] = useState(params.get('agency') || '');
  const [serviceId, setServiceId] = useState('');
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [joined, setJoined] = useState<any>(null);

  useEffect(() => { api('/agencies').then(setAgencies).catch(() => {}); }, []);

  useEffect(() => {
    if (!agencyId) return;
    setServiceId('');
    api(`/agencies/${agencyId}`).then(d => setServices(d.services || [])).catch(() => {});
    api(`/queue/live?agency_id=${agencyId}`).then(setLive).catch(() => {});
  }, [agencyId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setErr('Please enter your name'); return; }
    setErr(''); setLoading(true);
    try {
      const data = await api('/queue/join', {
        method: 'POST',
        body: JSON.stringify({ agency_id: agencyId, service_id: serviceId, citizen_name: name, citizen_phone: phone }),
      });
      setJoined(data);
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  }

  if (joined) {
    const agency = agencies.find(a => a.id === agencyId);
    return (
      <div style={s.page}>
        <div style={s.wrap}>
          <div style={{ ...s.card, ...s.success }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🔢</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#166534', marginBottom: 8 }}>You're in the Queue!</div>
            <div style={{ fontSize: 56, fontWeight: 900, color: 'var(--jm-green)', marginBottom: 4 }}>#{joined.queue_number}</div>
            <div style={{ fontSize: 15, color: '#555', marginBottom: 8 }}>{agency?.name}</div>
            <div style={{ background: '#fff', borderRadius: 10, padding: '16px 24px', margin: '20px 0', display: 'inline-block' }}>
              <div style={{ fontSize: 14, color: '#666' }}>Your position</div>
              <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--jm-black)' }}>{joined.position}</div>
              <div style={{ fontSize: 13, color: '#888' }}>~{joined.estimated_wait_minutes} min wait</div>
            </div>
            {phone && <div style={{ fontSize: 13, color: '#888', marginBottom: 20 }}>📱 We'll SMS you when you're almost up</div>}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' as const }}>
              <button style={{ ...s.btn, maxWidth: 180 }} onClick={() => nav(`/track/${joined.id}`)}>Track Position</button>
              <button style={{ ...s.btn, maxWidth: 180, background: 'var(--jm-gold)', color: 'var(--jm-black)' }} onClick={() => { setJoined(null); setName(user?.name || ''); setPhone(user?.phone || ''); }}>
                Join Another
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={s.page}>
      <div style={s.wrap}>
        <div style={s.card}>
          <div style={s.h2}>🔢 Join the Virtual Queue</div>
          <div style={s.sub}>Walk in? Get a digital number — no standing needed</div>

          {live && (
            <div style={s.liveBar}>
              <div style={s.liveStat}>
                <div style={s.liveNum}>{live.waiting}</div>
                <div style={s.liveLabel}>Waiting</div>
              </div>
              {live.serving && (
                <div style={s.liveStat}>
                  <div style={s.liveNum}>#{live.serving.queue_number}</div>
                  <div style={s.liveLabel}>Now Serving</div>
                </div>
              )}
              <div style={s.liveStat}>
                <div style={s.liveNum}>~{(live.waiting || 0) * 15}m</div>
                <div style={s.liveLabel}>Est. Wait</div>
              </div>
            </div>
          )}

          {err && <div style={s.err}>{err}</div>}

          <form onSubmit={submit}>
            <div style={s.mb}>
              <label style={s.label}>Agency</label>
              <select style={s.select} value={agencyId} required onChange={e => setAgencyId(e.target.value)}>
                <option value="">— Select agency —</option>
                {agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>

            {services.length > 0 && (
              <div style={s.mb}>
                <label style={s.label}>Service</label>
                <select style={s.select} value={serviceId} required onChange={e => setServiceId(e.target.value)}>
                  <option value="">— Select service —</option>
                  {services.map(sv => <option key={sv.id} value={sv.id}>{sv.name}</option>)}
                </select>
              </div>
            )}

            <div style={s.mb}>
              <label style={s.label}>Your Name</label>
              <input style={s.input} required value={name} onChange={e => setName(e.target.value)} placeholder="John Smith" />
            </div>

            <div style={s.mb}>
              <label style={s.label}>Phone <span style={{ fontWeight: 400, color: '#888' }}>(for SMS alerts)</span></label>
              <input style={s.input} type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+1 876 xxx xxxx" />
            </div>

            <button style={{ ...s.btn, opacity: (!agencyId || !serviceId) ? 0.6 : 1 }}
              disabled={loading || !agencyId || !serviceId}>
              {loading ? 'Joining...' : 'Get My Queue Number'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
