const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { auth, requireRole } = require('../middleware/auth');
const { notifyYourTurn, notifyAlmostYourTurn, notifyRatingRequest } = require('../sms');

function today() { return new Date().toISOString().split('T')[0]; }

// GET /api/queue/live?agency_id= — live queue status
router.get('/live', (req, res) => {
  const { agency_id } = req.query;
  if (!agency_id) return res.status(400).json({ error: 'agency_id required' });
  const date = today();
  const waiting = db.prepare("SELECT COUNT(*) as c FROM queue_entries WHERE agency_id=? AND date=? AND status='waiting'").get(agency_id, date).c;
  const serving = db.prepare("SELECT * FROM queue_entries WHERE agency_id=? AND date=? AND status='serving' ORDER BY called_at DESC LIMIT 1").get(agency_id, date);
  const called  = db.prepare("SELECT * FROM queue_entries WHERE agency_id=? AND date=? AND status='called' ORDER BY queue_number ASC").all(agency_id, date);
  const recent  = db.prepare("SELECT * FROM queue_entries WHERE agency_id=? AND date=? AND status='completed' ORDER BY completed_at DESC LIMIT 5").all(agency_id, date);
  const agency  = db.prepare("SELECT id, name, short_name FROM agencies WHERE id=?").get(agency_id);
  res.json({ agency, date, waiting, serving, called, recently_completed: recent });
});

// POST /api/queue/join — join walk-in queue
router.post('/join', (req, res) => {
  const { agency_id, service_id, citizen_name, citizen_phone } = req.body;
  if (!agency_id || !service_id) return res.status(400).json({ error: 'agency_id and service_id required' });
  if (!citizen_name && !citizen_phone) return res.status(400).json({ error: 'Name or phone required' });

  const date = today();
  const lastNum = db.prepare("SELECT MAX(queue_number) as m FROM queue_entries WHERE agency_id=? AND date=?").get(agency_id, date).m || 0;
  const queue_number = lastNum + 1;

  const citizen_id = req.user?.id || null;
  const id = uuidv4();
  db.prepare(`INSERT INTO queue_entries (id,agency_id,service_id,citizen_id,citizen_name,citizen_phone,queue_number,date)
    VALUES (?,?,?,?,?,?,?,?)`)
    .run(id, agency_id, service_id, citizen_id, citizen_name || null, citizen_phone || null, queue_number, date);

  const waiting = db.prepare("SELECT COUNT(*) as c FROM queue_entries WHERE agency_id=? AND date=? AND status='waiting'").get(agency_id, date).c;

  res.status(201).json({ id, queue_number, position: waiting, estimated_wait_minutes: waiting * 15 });
});

// GET /api/queue/status/:id — check queue position
router.get('/status/:id', (req, res) => {
  const entry = db.prepare(`
    SELECT q.*, ag.name as agency_name, ag.short_name, s.name as service_name
    FROM queue_entries q
    JOIN agencies ag ON q.agency_id=ag.id
    JOIN services s ON q.service_id=s.id
    WHERE q.id=?
  `).get(req.params.id);
  if (!entry) return res.status(404).json({ error: 'Queue entry not found' });

  // Position in queue
  const position = entry.status === 'waiting'
    ? db.prepare("SELECT COUNT(*) as c FROM queue_entries WHERE agency_id=? AND date=? AND status='waiting' AND queue_number < ?").get(entry.agency_id, entry.date, entry.queue_number).c + 1
    : 0;

  res.json({ ...entry, position, estimated_wait_minutes: position * 15 });
});

// PATCH /api/queue/:id/call — agent calls a queue number
router.patch('/:id/call', auth, requireRole('agent', 'admin'), (req, res) => {
  const { window_number } = req.body;
  const entry = db.prepare(`
    SELECT q.*, ag.name as agency_name, ag.short_name, s.name as service_name
    FROM queue_entries q
    JOIN agencies ag ON q.agency_id=ag.id
    JOIN services s ON q.service_id=s.id
    WHERE q.id=?
  `).get(req.params.id);
  if (!entry) return res.status(404).json({ error: 'Not found' });

  db.prepare("UPDATE queue_entries SET status='called', window_number=?, called_at=datetime('now') WHERE id=?")
    .run(window_number || null, req.params.id);

  // SMS "it's your turn"
  notifyYourTurn({ ...entry, citizen_phone: entry.citizen_phone }, window_number).catch(() => {});

  // Notify the next 3 people they're almost up
  const nextOnes = db.prepare("SELECT * FROM queue_entries WHERE agency_id=? AND date=? AND status='waiting' AND queue_number > ? ORDER BY queue_number ASC LIMIT 3")
    .all(entry.agency_id, entry.date, entry.queue_number);
  nextOnes.forEach((n, i) => {
    if (n.citizen_phone) {
      notifyAlmostYourTurn({ ...n, agency_name: entry.agency_name, service_name: entry.service_name, citizen_phone: n.citizen_phone }, i + 1).catch(() => {});
    }
  });

  res.json({ success: true });
});

// PATCH /api/queue/:id/serve — mark as serving (citizen at window)
router.patch('/:id/serve', auth, requireRole('agent', 'admin'), (req, res) => {
  db.prepare("UPDATE queue_entries SET status='serving', served_at=datetime('now') WHERE id=?").run(req.params.id);
  res.json({ success: true });
});

// PATCH /api/queue/:id/complete — mark service complete
router.patch('/:id/complete', auth, requireRole('agent', 'admin'), (req, res) => {
  const entry = db.prepare(`
    SELECT q.*, ag.short_name as agency_name, s.name as service_name
    FROM queue_entries q JOIN agencies ag ON q.agency_id=ag.id JOIN services s ON q.service_id=s.id
    WHERE q.id=?
  `).get(req.params.id);
  if (!entry) return res.status(404).json({ error: 'Not found' });

  db.prepare("UPDATE queue_entries SET status='completed', completed_at=datetime('now') WHERE id=?").run(req.params.id);

  // Send rating request
  notifyRatingRequest({ citizen_phone: entry.citizen_phone, id: entry.id, agency_name: entry.agency_name }).catch(() => {});

  res.json({ success: true });
});

// PATCH /api/queue/:id/skip — mark as skipped
router.patch('/:id/skip', auth, requireRole('agent', 'admin'), (req, res) => {
  db.prepare("UPDATE queue_entries SET status='skipped' WHERE id=?").run(req.params.id);
  res.json({ success: true });
});

// GET /api/queue/next?agency_id= — get next waiting entry
router.get('/next', auth, requireRole('agent', 'admin'), (req, res) => {
  const { agency_id } = req.query;
  const agId = agency_id || req.user.agency_id;
  const date = today();
  const next = db.prepare(`
    SELECT q.*, s.name as service_name
    FROM queue_entries q JOIN services s ON q.service_id=s.id
    WHERE q.agency_id=? AND q.date=? AND q.status='waiting'
    ORDER BY q.queue_number ASC LIMIT 1
  `).get(agId, date);
  res.json({ next: next || null });
});

// POST /api/queue/:id/rate
router.post('/:id/rate', (req, res) => {
  const { rating, comment } = req.body;
  if (!rating || rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be 1-5' });
  const result = db.prepare("UPDATE queue_entries SET rating=?, rating_comment=? WHERE id=? AND status='completed'")
    .run(rating, comment || null, req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Entry not found or not completed' });
  res.json({ success: true });
});

module.exports = router;
