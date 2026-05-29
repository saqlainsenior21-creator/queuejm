const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { auth, requireRole } = require('../middleware/auth');
const { notifyAppointmentConfirmed, notifyRatingRequest } = require('../sms');

// GET /api/appointments/slots?agency_id=&service_id=&date=
router.get('/slots', (req, res) => {
  const { agency_id, date } = req.query;
  if (!agency_id || !date) return res.status(400).json({ error: 'agency_id and date required' });

  const agency = db.prepare("SELECT * FROM agencies WHERE id=?").get(agency_id);
  if (!agency) return res.status(404).json({ error: 'Agency not found' });

  // Generate time slots between open_time and close_time
  const [openH, openM] = agency.open_time.split(':').map(Number);
  const [closeH, closeM] = agency.close_time.split(':').map(Number);
  const slotDur = agency.slot_duration || 20;
  const slots = [];
  let cur = openH * 60 + openM;
  const end = closeH * 60 + closeM;
  while (cur + slotDur <= end) {
    const h = String(Math.floor(cur / 60)).padStart(2, '0');
    const m = String(cur % 60).padStart(2, '0');
    slots.push(`${h}:${m}`);
    cur += slotDur;
  }

  // Count booked slots
  const booked = db.prepare("SELECT time_slot, COUNT(*) as count FROM appointments WHERE agency_id=? AND date=? AND status NOT IN ('cancelled','no_show') GROUP BY time_slot").all(agency_id, date);
  const bookedMap = {};
  booked.forEach(b => bookedMap[b.time_slot] = b.count);

  const MAX_PER_SLOT = 3;
  const result = slots.map(slot => ({
    time: slot,
    available: (bookedMap[slot] || 0) < MAX_PER_SLOT,
    booked: bookedMap[slot] || 0,
  }));

  res.json({ slots: result, date, agency_id });
});

// POST /api/appointments — book appointment
router.post('/', auth, (req, res) => {
  const { agency_id, service_id, date, time_slot, notes } = req.body;
  if (!agency_id || !service_id || !date || !time_slot) return res.status(400).json({ error: 'agency_id, service_id, date, time_slot required' });

  // Check slot still available
  const count = db.prepare("SELECT COUNT(*) as c FROM appointments WHERE agency_id=? AND date=? AND time_slot=? AND status NOT IN ('cancelled','no_show')").get(agency_id, date, time_slot).c;
  if (count >= 3) return res.status(409).json({ error: 'Time slot is fully booked' });

  // Generate queue number (daily counter per agency)
  const dayCount = db.prepare("SELECT COUNT(*) as c FROM appointments WHERE agency_id=? AND date=?").get(agency_id, date).c;
  const agency = db.prepare("SELECT short_name FROM agencies WHERE id=?").get(agency_id);
  const queue_number = `${agency.short_name}-${String(dayCount + 1).padStart(3, '0')}`;

  const id = uuidv4();
  db.prepare(`INSERT INTO appointments (id,citizen_id,agency_id,service_id,date,time_slot,queue_number,notes)
    VALUES (?,?,?,?,?,?,?,?)`)
    .run(id, req.user.id, agency_id, service_id, date, time_slot, queue_number, notes || null);

  // SMS confirmation
  const citizen = db.prepare("SELECT phone FROM users WHERE id=?").get(req.user.id);
  const svc = db.prepare("SELECT name FROM services WHERE id=?").get(service_id);
  const apptData = { id, citizen_phone: citizen?.phone, agency_name: agency.short_name, service_name: svc?.name, date, time_slot, queue_number };
  notifyAppointmentConfirmed(apptData).catch(() => {});

  res.status(201).json({ id, queue_number });
});

// GET /api/appointments/my — citizen's appointments
router.get('/my', auth, (req, res) => {
  const appts = db.prepare(`
    SELECT a.*, ag.name as agency_name, ag.short_name, ag.address, s.name as service_name
    FROM appointments a
    JOIN agencies ag ON a.agency_id=ag.id
    JOIN services s ON a.service_id=s.id
    WHERE a.citizen_id=?
    ORDER BY a.date DESC, a.time_slot DESC
  `).all(req.user.id);
  res.json(appts);
});

// GET /api/appointments/:id — appointment detail (public via token)
router.get('/:id', (req, res) => {
  const appt = db.prepare(`
    SELECT a.*, ag.name as agency_name, ag.short_name, ag.address, ag.phone as agency_phone, s.name as service_name
    FROM appointments a
    JOIN agencies ag ON a.agency_id=ag.id
    JOIN services s ON a.service_id=s.id
    WHERE a.id=?
  `).get(req.params.id);
  if (!appt) return res.status(404).json({ error: 'Appointment not found' });
  // Strip sensitive info for public access
  const { citizen_id, ...safe } = appt;
  res.json(safe);
});

// PATCH /api/appointments/:id/cancel
router.patch('/:id/cancel', auth, (req, res) => {
  const appt = db.prepare("SELECT * FROM appointments WHERE id=?").get(req.params.id);
  if (!appt) return res.status(404).json({ error: 'Not found' });
  if (appt.citizen_id !== req.user.id && req.user.role === 'citizen') return res.status(403).json({ error: 'Forbidden' });
  db.prepare("UPDATE appointments SET status='cancelled', updated_at=datetime('now') WHERE id=?").run(req.params.id);
  res.json({ success: true });
});

// PATCH /api/appointments/:id/status — agent/admin update
router.patch('/:id/status', auth, requireRole('agent', 'admin'), (req, res) => {
  const { status, window_number } = req.body;
  const valid = ['confirmed','in_progress','completed','cancelled','no_show'];
  if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  const appt = db.prepare("SELECT * FROM appointments WHERE id=?").get(req.params.id);
  if (!appt) return res.status(404).json({ error: 'Not found' });

  db.prepare("UPDATE appointments SET status=?, agent_id=?, window_number=?, updated_at=datetime('now') WHERE id=?")
    .run(status, req.user.id, window_number || appt.window_number, req.params.id);

  // Send rating request on completion
  if (status === 'completed') {
    const citizen = db.prepare("SELECT phone FROM users WHERE id=?").get(appt.citizen_id);
    const ag = db.prepare("SELECT short_name FROM agencies WHERE id=?").get(appt.agency_id);
    notifyRatingRequest({ citizen_phone: citizen?.phone, id: appt.id, agency_name: ag?.short_name }).catch(() => {});
  }

  res.json({ success: true });
});

// POST /api/appointments/:id/rate
router.post('/:id/rate', auth, (req, res) => {
  const { rating, comment } = req.body;
  if (!rating || rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be 1-5' });
  const appt = db.prepare("SELECT * FROM appointments WHERE id=?").get(req.params.id);
  if (!appt) return res.status(404).json({ error: 'Not found' });
  if (appt.citizen_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  if (appt.rating) return res.status(409).json({ error: 'Already rated' });
  db.prepare("UPDATE appointments SET rating=?, rating_comment=?, rated_at=datetime('now') WHERE id=?")
    .run(rating, comment || null, req.params.id);
  res.json({ success: true });
});

module.exports = router;
