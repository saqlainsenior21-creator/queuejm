require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const pinoHttp = require('pino-http');
const pino = require('pino');
const path = require('path');
const { auth, requireRole } = require('./middleware/auth');

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? [process.env.FRONTEND_URL || 'https://queuejm.com', 'https://www.queuejm.com', /\.railway\.app$/]
    : ['http://localhost:5173', 'http://localhost:4173'],
  credentials: true,
}));
app.use(pinoHttp({ logger, autoLogging: { ignore: r => r.url === '/api/health' } }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/auth/login', rateLimit({ windowMs: 15*60*1000, max: 20, message: { error: 'Too many attempts' } }));
app.use('/api/', rateLimit({ windowMs: 60*1000, max: 300, message: { error: 'Too many requests' } }));

// Routes
app.use('/api/auth',         require('./routes/auth'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api/queue',        require('./routes/queue'));

// Public: agencies + services
app.get('/api/agencies', (req, res) => {
  const db = require('./db');
  const agencies = db.prepare("SELECT id,name,short_name,address,parish,phone,email,open_time,close_time FROM agencies WHERE active=1 ORDER BY name").all();
  res.json(agencies);
});

app.get('/api/agencies/:id', (req, res) => {
  const db = require('./db');
  const agency = db.prepare("SELECT id,name,short_name,address,parish,phone,email,open_time,close_time FROM agencies WHERE id=? AND active=1").get(req.params.id);
  if (!agency) return res.status(404).json({ error: 'Agency not found' });
  const services = db.prepare("SELECT * FROM services WHERE agency_id=? AND active=1 ORDER BY name").all(req.params.id);
  const ratings = db.prepare("SELECT AVG(rating) as avg, COUNT(*) as count FROM appointments WHERE agency_id=? AND rating IS NOT NULL").get(req.params.id);
  res.json({ ...agency, services, avg_rating: ratings.avg ? Math.round(ratings.avg * 10) / 10 : null, rating_count: ratings.count });
});

// Agent dashboard
app.get('/api/agent/dashboard', auth, requireRole('agent', 'admin'), (req, res) => {
  const db = require('./db');
  const agency_id = req.user.agency_id;
  const date = new Date().toISOString().split('T')[0];

  const queue = db.prepare(`
    SELECT q.*, s.name as service_name FROM queue_entries q
    JOIN services s ON q.service_id=s.id
    WHERE q.agency_id=? AND q.date=? AND q.status IN ('waiting','called','serving')
    ORDER BY q.queue_number ASC
  `).all(agency_id, date);

  const appointments = db.prepare(`
    SELECT a.*, u.name as citizen_name, u.phone as citizen_phone, s.name as service_name
    FROM appointments a JOIN users u ON a.citizen_id=u.id JOIN services s ON a.service_id=s.id
    WHERE a.agency_id=? AND a.date=? AND a.status NOT IN ('cancelled','no_show','completed')
    ORDER BY a.time_slot ASC
  `).all(agency_id, date);

  const stats = {
    waiting: queue.filter(q => q.status === 'waiting').length,
    serving: queue.filter(q => q.status === 'serving').length,
    appointments_today: appointments.length,
    completed_today: db.prepare("SELECT COUNT(*) as c FROM queue_entries WHERE agency_id=? AND date=? AND status='completed'").get(agency_id, date).c,
  };

  res.json({ stats, queue, appointments, date });
});

// Admin: full stats + ratings
app.get('/api/admin/stats', auth, requireRole('admin'), (req, res) => {
  const db = require('./db');
  const total_appointments = db.prepare("SELECT COUNT(*) as c FROM appointments").get().c;
  const total_queue = db.prepare("SELECT COUNT(*) as c FROM queue_entries").get().c;
  const avg_rating = db.prepare("SELECT AVG(rating) as r FROM appointments WHERE rating IS NOT NULL").get().r;
  const by_agency = db.prepare(`
    SELECT ag.short_name, COUNT(a.id) as appts, AVG(a.rating) as avg_rating
    FROM agencies ag LEFT JOIN appointments a ON ag.id=a.agency_id
    GROUP BY ag.id ORDER BY appts DESC
  `).all();
  const today = new Date().toISOString().split('T')[0];
  const today_queue = db.prepare("SELECT COUNT(*) as c FROM queue_entries WHERE date=?").get(today).c;
  const citizens = db.prepare("SELECT COUNT(*) as c FROM users WHERE role='citizen'").get().c;
  res.json({ total_appointments, total_queue, avg_rating, by_agency, today_queue, citizens });
});

app.get('/api/admin/users', auth, requireRole('admin'), (req, res) => {
  const db = require('./db');
  res.json(db.prepare("SELECT id,name,email,role,phone,agency_id,active,created_at FROM users ORDER BY role,name").all());
});

// Health
app.get('/api/health', (req, res) => {
  const db = require('./db');
  const appts = db.prepare("SELECT COUNT(*) as c FROM appointments").get().c;
  const today = new Date().toISOString().split('T')[0];
  const today_queue = db.prepare("SELECT COUNT(*) as c FROM queue_entries WHERE date=?").get(today).c;
  res.json({ status: 'ok', total_appointments: appts, today_queue, version: '1.0.0', ts: new Date().toISOString() });
});

// Serve frontend
if (process.env.NODE_ENV === 'production') {
  const dist = path.join(__dirname, '../frontend/dist');
  app.use(express.static(dist, { maxAge: '1d' }));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const PORT = process.env.PORT || 4003;
app.listen(PORT, () => logger.info(`🏛️ QueueJM running on port ${PORT}`));
