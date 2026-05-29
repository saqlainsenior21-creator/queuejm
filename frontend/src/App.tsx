import { BrowserRouter, Routes, Route, Link, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import Landing from './pages/Landing';
import BookAppointment from './pages/BookAppointment';
import JoinQueue from './pages/JoinQueue';
import MyAppointments from './pages/MyAppointments';
import TrackQueue from './pages/TrackQueue';
import AgentDashboard from './pages/AgentDashboard';
import AdminDashboard from './pages/AdminDashboard';
import RateService from './pages/RateService';
import Login from './pages/Login';
import Register from './pages/Register';

const s: Record<string, React.CSSProperties> = {
  nav: { background: 'var(--jm-green)', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 56, position: 'sticky', top: 0, zIndex: 100 },
  logo: { color: '#fff', fontWeight: 800, fontSize: 20, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 8 },
  links: { display: 'flex', gap: 4, alignItems: 'center' },
  a: { color: 'rgba(255,255,255,0.9)', textDecoration: 'none', padding: '6px 12px', borderRadius: 6, fontSize: 14, fontWeight: 500 },
  btn: { background: 'var(--jm-gold)', color: 'var(--jm-black)', border: 'none', padding: '6px 16px', borderRadius: 6, fontWeight: 700, cursor: 'pointer', fontSize: 14 },
};

function Nav() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <nav style={s.nav}>
      <Link to="/" style={s.logo}>🏛️ QueueJM</Link>
      <div style={s.links}>
        <Link to="/book" style={s.a}>Book Appointment</Link>
        <Link to="/queue" style={s.a}>Join Queue</Link>
        {user && <Link to="/my-appointments" style={s.a}>My Bookings</Link>}
        {user?.role === 'agent' && <Link to="/agent" style={s.a}>Agent</Link>}
        {user?.role === 'admin' && <Link to="/admin" style={s.a}>Admin</Link>}
        {user ? (
          <button style={s.btn} onClick={() => { logout(); nav('/'); }}>Logout</button>
        ) : (
          <>
            <Link to="/login" style={s.a}>Login</Link>
            <Link to="/register"><button style={s.btn}>Register</button></Link>
          </>
        )}
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Nav />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/book" element={<BookAppointment />} />
          <Route path="/queue" element={<JoinQueue />} />
          <Route path="/my-appointments" element={<MyAppointments />} />
          <Route path="/track/:id" element={<TrackQueue />} />
          <Route path="/rate/:id" element={<RateService />} />
          <Route path="/agent" element={<AgentDashboard />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
