const { DatabaseSync } = require('node:sqlite');
const { mkdirSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const catalog = require('./catalog.json');

const demo = process.env.NODE_ENV !== 'production' && (process.argv.includes('--demo') || process.env.AN_LOCAL_DEMO === '1');
const defaultFile = demo ? 'an-hotel-demo.sqlite' : 'an-hotel-v2.sqlite';
const path = resolve(process.env.AN_DB_PATH || resolve(__dirname, '..', '.local', defaultFile));
mkdirSync(dirname(path), { recursive: true });
const db = new DatabaseSync(path);
db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('customer','receptionist','housekeeping','manager')),
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
  CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK (type IN ('standard','deluxe','suite')),
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    price INTEGER NOT NULL CHECK (price >= 0),
    details TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
    housekeeping TEXT NOT NULL DEFAULT 'CLEAN' CHECK (housekeeping IN ('CLEAN','DIRTY','CLEANING'))
  );
  CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    customer_id TEXT REFERENCES users(id),
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('ONLINE','COUNTER')),
    status TEXT NOT NULL CHECK (status IN ('PENDING_PAYMENT','CONFIRMED','IN_PROGRESS','COMPLETED','CANCELLED','NO_SHOW','EXPIRED')),
    check_in TEXT NOT NULL,
    check_out TEXT NOT NULL CHECK (check_out > check_in),
    guests INTEGER NOT NULL CHECK (guests > 0),
    room_total INTEGER NOT NULL CHECK (room_total >= 0),
    created_at INTEGER NOT NULL,
    hold_until INTEGER NOT NULL,
    arrival_deadline INTEGER NOT NULL,
    refund_amount INTEGER CHECK (refund_amount >= 0)
  );
  CREATE INDEX IF NOT EXISTS bookings_customer ON bookings(customer_id, created_at);
  CREATE INDEX IF NOT EXISTS bookings_status ON bookings(status, hold_until);
  CREATE TABLE IF NOT EXISTS booking_rooms (
    id TEXT PRIMARY KEY,
    booking_id TEXT NOT NULL REFERENCES bookings(id),
    room_id TEXT NOT NULL REFERENCES rooms(id),
    rate INTEGER NOT NULL CHECK (rate >= 0),
    status TEXT NOT NULL CHECK (status IN ('HELD','CONFIRMED','CHECKED_IN','RELEASED','CLOSED')),
    checked_in_at INTEGER,
    released_at INTEGER,
    inspected_at INTEGER,
    handover_conflict INTEGER NOT NULL DEFAULT 0 CHECK (handover_conflict IN (0,1)),
    UNIQUE (booking_id, room_id)
  );
  CREATE INDEX IF NOT EXISTS room_reservations ON booking_rooms(room_id, status);
  CREATE UNIQUE INDEX IF NOT EXISTS one_occupied_room ON booking_rooms(room_id) WHERE status='CHECKED_IN';
  CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    booking_id TEXT NOT NULL REFERENCES bookings(id),
    kind TEXT NOT NULL CHECK (kind IN ('ONLINE_SANDBOX','COUNTER','SETTLEMENT')),
    status TEXT NOT NULL CHECK (status IN ('PROCESSING','PAID','EXPIRED')),
    amount INTEGER NOT NULL CHECK (amount >= 0),
    reference TEXT UNIQUE,
    started_at INTEGER NOT NULL,
    paid_at INTEGER
  );
  CREATE UNIQUE INDEX IF NOT EXISTS one_initial_payment ON payments(booking_id) WHERE kind != 'SETTLEMENT';
  CREATE UNIQUE INDEX IF NOT EXISTS one_balance_payment ON payments(booking_id) WHERE kind = 'SETTLEMENT';
  CREATE TABLE IF NOT EXISTS booking_rejections (
    booking_id TEXT PRIMARY KEY REFERENCES bookings(id),
    payment_id TEXT NOT NULL UNIQUE REFERENCES payments(id),
    actor_id TEXT NOT NULL REFERENCES users(id),
    reason TEXT NOT NULL,
    amount INTEGER NOT NULL CHECK (amount >= 0),
    reference TEXT NOT NULL UNIQUE,
    processed_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS customer_booking_notices (
    id INTEGER PRIMARY KEY,
    booking_id TEXT NOT NULL REFERENCES bookings(id),
    kind TEXT NOT NULL CHECK (kind IN ('BOOKING_APPROVED', 'BOOKING_REJECTED')),
    created_at INTEGER NOT NULL,
    read_at INTEGER,
    UNIQUE (booking_id, kind)
  );
  CREATE TABLE IF NOT EXISTS charges (
    id TEXT PRIMARY KEY,
    booking_room_id TEXT NOT NULL REFERENCES booking_rooms(id),
    kind TEXT NOT NULL CHECK (kind IN ('SERVICE','LATE')),
    name TEXT NOT NULL,
    amount INTEGER NOT NULL CHECK (amount > 0),
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS charges_assignment ON charges(booking_room_id);
  CREATE UNIQUE INDEX IF NOT EXISTS one_late_charge ON charges(booking_room_id) WHERE kind = 'LATE';
  CREATE TABLE IF NOT EXISTS service_requests (
    id TEXT PRIMARY KEY,
    booking_room_id TEXT NOT NULL REFERENCES booking_rooms(id),
    service_code TEXT NOT NULL,
    name TEXT NOT NULL,
    amount INTEGER NOT NULL CHECK (amount > 0),
    status TEXT NOT NULL CHECK (status IN ('PENDING','ACCEPTED','DECLINED','CANCELLED','VOIDED')),
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS service_requests_assignment ON service_requests(booking_room_id);
  CREATE UNIQUE INDEX IF NOT EXISTS one_pending_service ON service_requests(booking_room_id,service_code) WHERE status='PENDING';
  CREATE TABLE IF NOT EXISTS invoices (
    booking_id TEXT PRIMARY KEY REFERENCES bookings(id),
    number TEXT NOT NULL UNIQUE,
    total INTEGER NOT NULL CHECK (total >= 0),
    snapshot TEXT NOT NULL,
    finalized_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS audit (
    id INTEGER PRIMARY KEY,
    actor_id TEXT REFERENCES users(id),
    action TEXT NOT NULL,
    record_id TEXT NOT NULL,
    detail TEXT,
    created_at INTEGER NOT NULL
  );
`);

function transaction(work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (cause) {
    db.exec('ROLLBACK');
    throw cause;
  }
}

const audit = (actorId, action, recordId, detail = null, now = Date.now()) => db
  .prepare('INSERT INTO audit(actor_id,action,record_id,detail,created_at) VALUES(?,?,?,?,?)')
  .run(actorId ?? null, action, recordId, detail === null ? null : JSON.stringify(detail), now);

transaction(() => {
  if (!db.prepare("PRAGMA table_info(rooms)").all().some(column => column.name === 'maintenance')) {
    db.exec("ALTER TABLE rooms ADD COLUMN maintenance INTEGER NOT NULL DEFAULT 0 CHECK (maintenance IN (0,1))");
  }
  if (!db.prepare("PRAGMA table_info(rooms)").all().some(column => column.name === 'model_id')) {
    db.exec('ALTER TABLE rooms ADD COLUMN model_id TEXT');
  }
  if (!db.prepare("PRAGMA table_info(bookings)").all().some(column => column.name === 'approval_pending')) {
    db.exec("ALTER TABLE bookings ADD COLUMN approval_pending INTEGER NOT NULL DEFAULT 0 CHECK (approval_pending IN (0,1))");
  }
  if (!db.prepare("PRAGMA table_info(bookings)").all().some(column => column.name === 'guest_note')) {
    db.exec("ALTER TABLE bookings ADD COLUMN guest_note TEXT NOT NULL DEFAULT ''");
  }
  db.exec("UPDATE users SET active=0 WHERE role='housekeeping' AND active=1");
  if (!db.prepare("PRAGMA table_info(charges)").all().some(column => column.name === 'voided_at')) {
    db.exec('ALTER TABLE charges ADD COLUMN voided_at INTEGER');
  }
  db.exec("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE role='housekeeping')");
  const put = db.prepare('INSERT OR IGNORE INTO rooms(id,code,type,capacity,price,details,model_id) VALUES(?,?,?,?,?,?,?)');
  for (const { id, code, type, capacity, price, demoRoomCodes = [], ...details } of catalog) {
    const description = JSON.stringify(details);
    put.run(id, code, type, capacity, price, description, id);
    if (demo) {
      for (const extraCode of demoRoomCodes) {
        put.run(`${id}-${extraCode}`, extraCode, type, capacity, price, description, id);
      }
    }
  }
});

module.exports = { db, path, transaction, audit };
