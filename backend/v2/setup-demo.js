const { randomBytes, randomUUID } = require('node:crypto');
const { resolve, dirname } = require('node:path');
const { writeFileSync, existsSync } = require('node:fs');
require('dotenv').config({ path: resolve(__dirname, '..', '.env'), quiet: true });
if (process.env.NODE_ENV === 'production') throw new Error('Không tạo tài khoản demo trong production.');
process.env.AN_LOCAL_DEMO = '1';
const { db, path, transaction, audit } = require('./db');
const { createStaff } = require('./auth');
const { hotelDate, addDays, HOUR, initialArrivalDeadline } = require('./rules');

async function setup() {
  const credentialsFile = resolve(dirname(path), 'demo-accounts.txt');
  const roster = [
    ['receptionist', 'letan@example.test', 'Lễ tân AN'],
    ['manager', 'quanly@example.test', 'Quản lý AN'],
  ];
  const lines = [];
  for (const [role, email, fullName] of roster) {
    const password = randomBytes(16).toString('base64url');
    if (await createStaff({ role, email, fullName, password, onlyIfMissing: true })) lines.push(`${role}: ${email}  ${password}`);
  }
  if (lines.length) writeFileSync(credentialsFile, `${lines.join('\n')}\n`, { flag: 'a', mode: 0o600 });

  transaction(() => {
    const seedCode = 'AN-DEMO-LUU-TRU';
    if (db.prepare('SELECT 1 FROM bookings WHERE code=?').get(seedCode)) return;
    const now = Date.now();
    const checkIn = addDays(hotelDate(now), -1);
    const checkOut = addDays(hotelDate(now), 1);
    const room = db.prepare("SELECT * FROM rooms WHERE id='room-02'").get();
    const reserved = db.prepare(`SELECT 1 FROM booking_rooms br JOIN bookings b ON b.id=br.booking_id
      WHERE br.room_id=? AND b.status IN ('PENDING_PAYMENT','CONFIRMED','IN_PROGRESS') AND b.check_in<? AND b.check_out>?`)
      .get(room.id, checkOut, checkIn);
    if (reserved) return;
    const id = randomUUID();
    const total = room.price * 2;
    db.prepare(`INSERT INTO bookings(id,code,customer_name,customer_email,customer_phone,channel,status,check_in,check_out,guests,
      room_total,created_at,hold_until,arrival_deadline) VALUES(?,?,?,'khach-demo@example.test','','COUNTER','IN_PROGRESS',?,?,2,?,?,?,?)`)
      .run(id, seedCode, 'Khách minh họa', checkIn, checkOut, total, now - 18 * HOUR, now - 18 * HOUR,
        initialArrivalDeadline(checkIn, checkOut));
    db.prepare("INSERT INTO booking_rooms(id,booking_id,room_id,rate,status,checked_in_at) VALUES(?,?,?,?,'CHECKED_IN',?)")
      .run(randomUUID(), id, room.id, room.price, now - 17 * HOUR);
    db.prepare("INSERT INTO payments(id,booking_id,kind,status,amount,started_at,paid_at) VALUES(?,?,'COUNTER','PAID',?,?,?)")
      .run(randomUUID(), id, total, now - 18 * HOUR, now - 18 * HOUR);
    audit(null, 'demo.seeded', id);
  });
  if (existsSync(credentialsFile)) console.log(`Tài khoản demo lưu tại ${credentialsFile}`);
  else console.log('Tài khoản đã tồn tại. Dùng staff:create nếu cần cấp lại mật khẩu.');
}

setup().catch(error => { console.error(error.message); process.exitCode = 1; });
