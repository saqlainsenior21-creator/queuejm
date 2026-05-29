const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { SECRET } = require('../middleware/auth');

function makeToken(user) {
  return jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name, agency_id: user.agency_id }, SECRET, { expiresIn: '7d' });
}

// POST /api/auth/register
router.post('/register', (req, res) => {
  const { name, email, password, phone, trn } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'name, email, password required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  try {
    const id = uuidv4();
    const hash = bcrypt.hashSync(password, 10);
    db.prepare("INSERT INTO users (id,name,email,password,role,phone,trn) VALUES (?,?,?,?,?,?,?)")
      .run(id, name, email, hash, 'citizen', phone || null, trn || null);
    const user = db.prepare("SELECT * FROM users WHERE id=?").get(id);
    res.status(201).json({ token: makeToken(user), user: { id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone } });
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Email already registered' });
    res.status(500).json({ error: 'Registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'email and password required' });
  const user = db.prepare("SELECT * FROM users WHERE email=? AND active=1").get(email);
  if (!user || !bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: 'Invalid credentials' });
  res.json({ token: makeToken(user), user: { id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone, agency_id: user.agency_id } });
});

// GET /api/auth/me
router.get('/me', require('../middleware/auth').auth, (req, res) => {
  const user = db.prepare("SELECT id,name,email,role,phone,trn,agency_id FROM users WHERE id=?").get(req.user.id);
  res.json(user);
});

module.exports = router;
