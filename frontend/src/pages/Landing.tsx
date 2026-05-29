import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../AuthContext';

interface Agency { id: string; name: string; short_name: string; address: string; parish: string; phone: string; avg_rating?: number; }

const s: Record<string, React.CSSProperties> = {
  hero: { background: 'linear-gradient(135deg, var(--jm-green) 0%, #1a5c2e 100%)', color: '#fff', padding: '72px 24px', textAlign: 'center' },
  heroTitle: { fontSize: 'clamp(28px, 5vw, 52px)', fontWeight: 900, margin: '0 0 16px', lineHeight: 1.1 },
  heroSub: { fontSize: 'clamp(15px, 2vw, 20px)', opacity: 0.9, maxWidth: 600, margin: '0 auto 36px' },
  heroBtns: { display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' as const },
  btnGold: { background: 'var(--jm-gold)', color: 'var(--jm-black)', padding: '14px 28px', borderRadius: 8, fontWeight: 700, fontSize: 16, textDecoration: 'none', border: 'none', cursor: 'pointer' },
  btnOutline: { background: 'transparent', color: '#fff', padding: '14px 28px', borderRadius: 8, fontWeight: 700, fontSize: 16, textDecoration: 'none', border: '2px solid rgba(255,255,255,0.7)' },
  features: { background: '#fff', padding: '56px 24px' },
  featuresGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 24, maxWidth: 1000, margin: '0 auto' },
  featCard: { background: 'var(--jm-offwhite)', borderRadius: 12, padding: 28, textAlign: 'center' as const },
  featIcon: { fontSize: 40, marginBottom: 12 },
  featTitle: { fontWeight: 700, fontSize: 17, marginBottom: 8, color: 'var(--jm-black)' },
  featDesc: { fontSize: 14, color: '#555', lineHeight: 1.6 },
  section: { padding: '56px 24px', maxWidth: 1100, margin: '0 auto' },
  sectionTitle: { fontSize: 'clamp(20px, 3vw, 30px)', fontWeight: 800, color: 'var(--jm-black)', marginBottom: 8 },
  sectionSub: { color: '#666', fontSize: 15, marginBottom: 32 },
  agencyGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 },
  agencyCard: { background: '#fff', border: '1.5px solid #e8e8e8', borderRadius: 12, padding: 24, transition: 'box-shadow 0.2s' },
  agencyName: { fontWeight: 700, fontSize: 17, color: 'var(--jm-black)', marginBottom: 4 },
  agencyAddr: { fontSize: 13, color: '#666', marginBottom: 12 },
  agencyActions: { display: 'flex', gap: 8 },
  btnSmGreen: { background: 'var(--jm-green)', color: '#fff', padding: '7px 14px', borderRadius: 6, fontWeight: 600, fontSize: 13, textDecoration: 'none', flex: 1, textAlign: 'center' as const },
  btnSmGold: { background: 'var(--jm-gold)', color: 'var(--jm-black)', padding: '7px 14px', borderRadius: 6, fontWeight: 600, fontSize: 13, textDecoration: 'none', flex: 1, textAlign: 'center' as const },
  badge: { display: 'inline-flex', alignItems: 'center', gap: 4, background: '#fff8e1', color: '#b45309', padding: '3px 8px', borderRadius: 20, fontSize: 12, fontWeight: 600, marginBottom: 10 },
  footer: { background: 'var(--jm-black)', color: 'rgba(255,255,255,0.6)', padding: '32px 24px', textAlign: 'center', fontSize: 13 },
};

const FEATURES = [
  { icon: '📅', title: 'Book Appointments', desc: 'Schedule visits to government offices at a time that suits you — no more guessing.' },
  { icon: '🔢', title: 'Virtual Queue', desc: 'Get a digital queue number. Track your position in real time from your phone.' },
  { icon: '📱', title: 'SMS Reminders', desc: 'Receive text alerts when your turn is near — step out, relax, and we will call you.' },
  { icon: '⭐', title: 'Rate the Service', desc: 'Help improve government services by leaving a quick rating after each visit.' },
];

export default function Landing() {
  const [agencies, setAgencies] = useState<Agency[]>([]);

  useEffect(() => {
    api('/agencies').then(setAgencies).catch(() => {});
  }, []);

  return (
    <div>
      {/* Hero */}
      <div style={s.hero}>
        <div style={s.heroTitle}>Skip the Line.<br />Serve Jamaica Better.</div>
        <div style={s.heroSub}>Book appointments and join virtual queues at TAJ, PICA, NIS, RGD, KSAC — from your phone.</div>
        <div style={s.heroBtns}>
          <Link to="/book" style={s.btnGold}>📅 Book Appointment</Link>
          <Link to="/queue" style={s.btnOutline}>🔢 Join Queue Now</Link>
        </div>
      </div>

      {/* Features */}
      <div style={s.features}>
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--jm-black)' }}>Everything You Need</div>
          <div style={{ color: '#666', marginTop: 8 }}>Modern tools to make dealing with government offices easier</div>
        </div>
        <div style={s.featuresGrid}>
          {FEATURES.map(f => (
            <div key={f.title} style={s.featCard}>
              <div style={s.featIcon}>{f.icon}</div>
              <div style={s.featTitle}>{f.title}</div>
              <div style={s.featDesc}>{f.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Agencies */}
      <div style={{ background: 'var(--jm-offwhite)', padding: '56px 24px' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <div style={s.sectionTitle}>Participating Agencies</div>
          <div style={s.sectionSub}>Select an agency to book an appointment or join their virtual queue</div>
          {agencies.length === 0 ? (
            <div style={{ color: '#888', fontSize: 15 }}>Loading agencies...</div>
          ) : (
            <div style={s.agencyGrid}>
              {agencies.map(a => (
                <div key={a.id} style={s.agencyCard}>
                  {a.avg_rating && (
                    <div style={s.badge}>⭐ {a.avg_rating} / 5</div>
                  )}
                  <div style={s.agencyName}>{a.name}</div>
                  <div style={s.agencyAddr}>📍 {a.address}, {a.parish}</div>
                  <div style={s.agencyActions}>
                    <Link to={`/book?agency=${a.id}`} style={s.btnSmGreen}>Book Appt</Link>
                    <Link to={`/queue?agency=${a.id}`} style={s.btnSmGold}>Join Queue</Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* How it works */}
      <div style={{ padding: '56px 24px', maxWidth: 900, margin: '0 auto', textAlign: 'center' }}>
        <div style={s.sectionTitle}>How It Works</div>
        <div style={s.sectionSub}>Three simple steps to better government service</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 32, marginTop: 32 }}>
          {[
            { n: '1', title: 'Choose Your Service', desc: 'Select the agency and service you need.' },
            { n: '2', title: 'Book or Queue', desc: 'Schedule an appointment or get a virtual number.' },
            { n: '3', title: 'Show Up Ready', desc: 'Arrive on time or when called. No waiting around.' },
          ].map(step => (
            <div key={step.n}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--jm-green)', color: '#fff', fontSize: 24, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>{step.n}</div>
              <div style={{ fontWeight: 700, fontSize: 17, marginBottom: 8 }}>{step.title}</div>
              <div style={{ color: '#666', fontSize: 14 }}>{step.desc}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={s.footer}>
        <div style={{ marginBottom: 8 }}>🏛️ QueueJM — Digital Government Queue & Appointment System</div>
        <div>Serving Jamaica · Built for Citizens</div>
      </div>
    </div>
  );
}
