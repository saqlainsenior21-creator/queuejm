import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth, api } from '../AuthContext';

interface Agency { id: string; name: string; short_name: string; address: string; parish: string; }
interface Service { id: string; name: string; description: string; duration_minutes: number; }
interface Slot { time: string; available: boolean; booked: number; capacity: number; }

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', background: 'var(--jm-offwhite)', padding: '32px 16px' },
  wrap: { maxWidth: 680, margin: '0 auto' },
  card: { background: '#fff', borderRadius: 12, padding: 32, boxShadow: '0 2px 12px rgba(0,0,0,0.06)', marginBottom: 24 },
  h2: { fontSize: 22, fontWeight: 800, color: 'var(--jm-black)', marginBottom: 4 },
  sub: { color: '#666', fontSize: 14, marginBottom: 24 },
  label: { display: 'block', fontSize: 13, fontWeight: 600, color: '#333', marginBottom: 6 },
  select: { width: '100%', padding: '10px 14px', border: '1.5px solid #ddd', borderRadius: 8, fontSize: 15, background: '#fff', boxSizing: 'border-box' as const },
  input: { width: '100%', padding: '10px 14px', border: '1.5px solid #ddd', borderRadius: 8, fontSize: 15, boxSizing: 'border-box' as const },
  slotsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 10, marginTop: 8 },
  slot: { padding: '10px 8px', borderRadius: 8, border: '1.5px solid #ddd', textAlign: 'center' as const, cursor: 'pointer', fontSize: 14, fontWeight: 600, background: '#fff' },
  slotSel: { background: 'var(--jm-green)', color: '#fff', border: '1.5px solid var(--jm-green)' },
  slotFull: { background: '#f3f4f6', color: '#aaa', border: '1.5px solid #e5e7eb', cursor: 'not-allowed' as const },
  btn: { background: 'var(--jm-green)', color: '#fff', border: 'none', padding: '13px 0', borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: 'pointer', width: '100%' },
  err: { background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8, padding: '10px 14px', fontSize: 14, color: '#dc2626', marginBottom: 16 },
  success: { background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 12, padding: 28, textAlign: 'center' as const },
  successIcon: { fontSize: 48, marginBottom: 12 },
  successTitle: { fontSize: 20, fontWeight: 800, color: '#166534', marginBottom: 8 },
  successNum: { fontSize: 36, fontWeight: 900, color: 'var(--jm-green)', marginBottom: 4 },
  mb: { marginBottom: 20 },
};

function todayStr() { return new Date().toISOString().split('T')[0]; }

export default function BookAppointment() {
  const [params] = useSearchParams();
  const { user, token } = useAuth();
  const nav = useNavigate();

  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);

  const [agencyId, setAgencyId] = useState(params.get('agency') || '');
  const [serviceId, setServiceId] = useState('');
  const [date, setDate] = useState(todayStr());
  const [timeSlot, setTimeSlot] = useState('');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [booked, setBooked] = useState<any>(null);

  useEffect(() => { api('/agencies').then(setAgencies).catch(() => {}); }, []);

  useEffect(() => {
    if (!agencyId) return;
    setServiceId(''); setSlots([]);
    api(`/agencies/${agencyId}`).then(d => setServices(d.services || [])).catch(() => {});
  }, [agencyId]);

  useEffect(() => {
    if (!agencyId || !date) return;
    api(`/appointments/slots?agency_id=${agencyId}&date=${date}`).then(d => setSlots(d.slots || [])).catch(() => {});
  }, [agencyId, date]);

  const minDate = todayStr();
  const maxDate = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) { nav('/login'); return; }
    if (!timeSlot) { setErr('Please select a time slot'); return; }
    setErr(''); setLoading(true);
    try {
      const data = await api('/appointments', {
        method: 'POST',
        body: JSON.stringify({ agency_id: agencyId, service_id: serviceId, date, time_slot: timeSlot, notes }),
      }, token);
      setBooked(data);
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  }

  if (booked) {
    return (
      <div style={s.page}>
        <div style={s.wrap}>
          <div style={{ ...s.card, ...s.success }}>
            <div style={s.successIcon}>✅</div>
            <div style={s.successTitle}>Appointment Confirmed!</div>
            <div style={{ color: '#666', marginBottom: 20, fontSize: 14 }}>Your booking reference number is:</div>
            <div style={s.successNum}>{booked.confirmation_number}</div>
            <div style={{ color: '#555', marginBottom: 20, fontSize: 15 }}>
              {booked.agency_name} · {booked.service_name}<br />
              📅 {booked.date} at {booked.time_slot}
            </div>
            {user?.phone && <div style={{ fontSize: 13, color: '#888', marginBottom: 24 }}>📱 SMS reminder will be sent to your phone</div>}
            <button style={{ ...s.btn, maxWidth: 240, margin: '0 auto', display: 'block' }} onClick={() => nav('/my-appointments')}>
              View My Bookings
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={s.page}>
      <div style={s.wrap}>
        <div style={s.card}>
          <div style={s.h2}>📅 Book an Appointment</div>
          <div style={s.sub}>Schedule your visit at a convenient time</div>

          {!user && (
            <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 8, padding: '10px 14px', fontSize: 14, color: '#92400e', marginBottom: 20 }}>
              ⚠️ You must <a href="/login" style={{ color: 'var(--jm-green)', fontWeight: 600 }}>sign in</a> to book an appointment.
            </div>
          )}

          {err && <div style={s.err}>{err}</div>}

          <form onSubmit={submit}>
            <div style={s.mb}>
              <label style={s.label}>Government Agency</label>
              <select style={s.select} value={agencyId} required onChange={e => { setAgencyId(e.target.value); setTimeSlot(''); }}>
                <option value="">— Select an agency —</option>
                {agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>

            {services.length > 0 && (
              <div style={s.mb}>
                <label style={s.label}>Service Required</label>
                <select style={s.select} value={serviceId} required onChange={e => setServiceId(e.target.value)}>
                  <option value="">— Select a service —</option>
                  {services.map(sv => <option key={sv.id} value={sv.id}>{sv.name} ({sv.duration_minutes} min)</option>)}
                </select>
              </div>
            )}

            {agencyId && (
              <div style={s.mb}>
                <label style={s.label}>Preferred Date</label>
                <input style={s.input} type="date" value={date} min={minDate} max={maxDate}
                  onChange={e => { setDate(e.target.value); setTimeSlot(''); }} />
              </div>
            )}

            {slots.length > 0 && (
              <div style={s.mb}>
                <label style={s.label}>Select a Time Slot</label>
                <div style={s.slotsGrid}>
                  {slots.map(sl => (
                    <div key={sl.time}
                      style={!sl.available ? s.slotFull : timeSlot === sl.time ? { ...s.slot, ...s.slotSel } : s.slot}
                      onClick={() => sl.available && setTimeSlot(sl.time)}>
                      {sl.time}
                      {!sl.available && <div style={{ fontSize: 10, fontWeight: 400, marginTop: 2 }}>Full</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {agencyId && serviceId && timeSlot && (
              <div style={s.mb}>
                <label style={s.label}>Notes <span style={{ fontWeight: 400, color: '#888' }}>(optional)</span></label>
                <input style={s.input} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Anything the agent should know..." />
              </div>
            )}

            <button style={{ ...s.btn, opacity: (!user || !agencyId || !serviceId || !timeSlot) ? 0.6 : 1 }}
              disabled={loading || !user || !agencyId || !serviceId || !timeSlot}>
              {loading ? 'Booking...' : 'Confirm Appointment'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
