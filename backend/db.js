const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '../data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'queuejm.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('citizen','agent','admin')),
    phone TEXT,
    trn TEXT,
    agency_id TEXT,
    active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS agencies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    address TEXT,
    parish TEXT,
    phone TEXT,
    email TEXT,
    open_time TEXT DEFAULT '08:00',
    close_time TEXT DEFAULT '16:00',
    slot_duration INTEGER DEFAULT 20,
    active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS services (
    id TEXT PRIMARY KEY,
    agency_id TEXT NOT NULL REFERENCES agencies(id),
    name TEXT NOT NULL,
    description TEXT,
    duration_minutes INTEGER DEFAULT 20,
    requires_appointment INTEGER DEFAULT 1,
    walk_in_enabled INTEGER DEFAULT 1,
    active INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    citizen_id TEXT NOT NULL REFERENCES users(id),
    agency_id TEXT NOT NULL REFERENCES agencies(id),
    service_id TEXT NOT NULL REFERENCES services(id),
    date TEXT NOT NULL,
    time_slot TEXT NOT NULL,
    queue_number TEXT,
    status TEXT DEFAULT 'scheduled' CHECK(status IN ('scheduled','confirmed','in_progress','completed','cancelled','no_show')),
    notes TEXT,
    agent_id TEXT REFERENCES users(id),
    window_number TEXT,
    rating INTEGER CHECK(rating BETWEEN 1 AND 5),
    rating_comment TEXT,
    rated_at TEXT,
    reminder_sent INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS queue_entries (
    id TEXT PRIMARY KEY,
    agency_id TEXT NOT NULL REFERENCES agencies(id),
    service_id TEXT NOT NULL REFERENCES services(id),
    citizen_id TEXT REFERENCES users(id),
    citizen_name TEXT,
    citizen_phone TEXT,
    queue_number INTEGER NOT NULL,
    status TEXT DEFAULT 'waiting' CHECK(status IN ('waiting','called','serving','completed','skipped','cancelled')),
    window_number TEXT,
    called_at TEXT,
    served_at TEXT,
    completed_at TEXT,
    date TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(date, agency_id);
  CREATE INDEX IF NOT EXISTS idx_queue_date ON queue_entries(date, agency_id, status);
`);

function seed() {
  const existing = db.prepare("SELECT id FROM users WHERE role='admin'").get();
  if (existing) return;

  // Admin
  const adminHash = bcrypt.hashSync(process.env.SEED_ADMIN_PASSWORD || 'Admin2026!', 10);
  db.prepare("INSERT INTO users (id,name,email,password,role) VALUES (?,?,?,?,?)")
    .run(uuidv4(), 'QueueJM Admin', process.env.SEED_ADMIN_EMAIL || 'admin@queuejm.com', adminHash, 'admin');

  // Agencies
  const agencies = [
    { id: uuidv4(), name: 'Tax Administration Jamaica', short_name: 'TAJ', address: '56-60 Constant Spring Road, Kingston 10', parish: 'Kingston', phone: '8764542110', email: 'taj@taj.gov.jm', slot_duration: 20 },
    { id: uuidv4(), name: 'Passport, Immigration and Citizenship Agency', short_name: 'PICA', address: '25 Constant Spring Road, Kingston 10', parish: 'Kingston', phone: '8769069116', email: 'info@pica.gov.jm', slot_duration: 30 },
    { id: uuidv4(), name: 'National Insurance Scheme', short_name: 'NIS', address: '6 North Street, Kingston', parish: 'Kingston', phone: '8763222500', email: 'info@nlaj.gov.jm', slot_duration: 15 },
    { id: uuidv4(), name: 'Registrar General\'s Department', short_name: 'RGD', address: 'Twickenham Park, Spanish Town, St. Catherine', parish: 'St. Catherine', phone: '8768845700', email: 'rgd@rgd.gov.jm', slot_duration: 20 },
    { id: uuidv4(), name: 'Kingston & St. Andrew Municipal Corporation', short_name: 'KSAC', address: '79 King Street, Kingston', parish: 'Kingston', phone: '8769673708', email: 'info@ksamc.gov.jm', slot_duration: 15 },
  ];

  const insertAgency = db.prepare("INSERT INTO agencies (id,name,short_name,address,parish,phone,email,slot_duration) VALUES (?,?,?,?,?,?,?,?)");
  agencies.forEach(a => insertAgency.run(a.id, a.name, a.short_name, a.address, a.parish, a.phone, a.email, a.slot_duration));

  // Services per agency
  const insertService = db.prepare("INSERT INTO services (id,agency_id,name,description,duration_minutes,requires_appointment,walk_in_enabled) VALUES (?,?,?,?,?,?,?)");

  const taj = agencies[0];
  const pica = agencies[1];
  const nis = agencies[2];
  const rgd = agencies[3];
  const ksac = agencies[4];

  [
    [uuidv4(), taj.id, 'TRN Application', 'Apply for a Taxpayer Registration Number', 20, 1, 1],
    [uuidv4(), taj.id, 'Tax Clearance Certificate', 'Request a tax clearance certificate for business', 20, 1, 1],
    [uuidv4(), taj.id, 'Income Tax Filing', 'File annual income tax return', 30, 1, 1],
    [uuidv4(), taj.id, 'Business Registration', 'Register a new business for taxation', 30, 1, 0],
    [uuidv4(), pica.id, 'Passport Application', 'Apply for a new Jamaican passport', 30, 1, 0],
    [uuidv4(), pica.id, 'Passport Renewal', 'Renew an existing Jamaican passport', 25, 1, 1],
    [uuidv4(), pica.id, 'Citizenship Application', 'Apply for Jamaican citizenship', 45, 1, 0],
    [uuidv4(), pica.id, 'Immigration Services', 'Visa, work permits, and immigration enquiries', 30, 1, 1],
    [uuidv4(), nis.id, 'NIS Registration', 'Register for National Insurance Scheme', 15, 0, 1],
    [uuidv4(), nis.id, 'NIS Contribution Enquiry', 'Check NIS contribution history', 15, 0, 1],
    [uuidv4(), nis.id, 'Benefit Application', 'Apply for NIS sickness, maternity, or retirement benefits', 20, 1, 1],
    [uuidv4(), rgd.id, 'Birth Certificate', 'Apply for a birth certificate', 20, 0, 1],
    [uuidv4(), rgd.id, 'Death Certificate', 'Apply for a death certificate', 20, 0, 1],
    [uuidv4(), rgd.id, 'Marriage Certificate', 'Apply for a marriage certificate', 20, 0, 1],
    [uuidv4(), ksac.id, 'Business Licence', 'Apply or renew a business licence', 20, 1, 1],
    [uuidv4(), ksac.id, 'Property Tax Payment', 'Pay property tax or get assessment', 15, 0, 1],
    [uuidv4(), ksac.id, 'Trade Licence', 'Apply for a trade licence', 20, 1, 0],
  ].forEach(s => insertService.run(...s));

  // Agent users per agency
  const agentHash = bcrypt.hashSync('Agent2026!', 10);
  [
    { name: 'TAJ Agent', email: 'agent@taj.gov.jm', agency_id: taj.id },
    { name: 'PICA Agent', email: 'agent@pica.gov.jm', agency_id: pica.id },
    { name: 'NIS Agent', email: 'agent@nis.gov.jm', agency_id: nis.id },
    { name: 'RGD Agent', email: 'agent@rgd.gov.jm', agency_id: rgd.id },
    { name: 'KSAC Agent', email: 'agent@ksac.gov.jm', agency_id: ksac.id },
  ].forEach(u => {
    db.prepare("INSERT INTO users (id,name,email,password,role,agency_id) VALUES (?,?,?,?,?,?)")
      .run(uuidv4(), u.name, u.email, agentHash, 'agent', u.agency_id);
  });

  console.log('✅ QueueJM seeded: 5 agencies, 17 services, 5 agents');
}

seed();
module.exports = db;
