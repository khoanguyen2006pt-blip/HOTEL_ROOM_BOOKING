const { db } = require('./db');
const { requireRule } = require('./rules');

function notifyCustomer(bookingId, kind, now) {
  db.prepare('INSERT INTO customer_booking_notices(booking_id,kind,created_at) VALUES (?,?,?)')
    .run(bookingId, kind, now);
}

function list(user) {
  const customer = user.role === 'customer';
  const rows = customer
    ? db.prepare(`SELECT n.id,n.kind,n.created_at,n.read_at,b.id AS booking_id,b.code FROM customer_booking_notices n
      JOIN bookings b ON b.id=n.booking_id WHERE b.customer_id=? ORDER BY n.read_at IS NOT NULL,n.id DESC LIMIT 50`).all(user.id)
    : db.prepare(`SELECT b.id,b.id AS booking_id,b.code,'BOOKING_REVIEW' AS kind,p.paid_at AS created_at,NULL AS read_at,NULL AS service_name
      FROM bookings b JOIN payments p ON p.booking_id=b.id AND p.kind='ONLINE_SANDBOX' AND p.status='PAID'
      WHERE b.status='CONFIRMED' AND b.approval_pending=1
      UNION ALL
      SELECT s.id,b.id,b.code,'SERVICE_REQUEST',s.created_at,NULL,s.name
      FROM service_requests s JOIN booking_rooms br ON br.id=s.booking_room_id JOIN bookings b ON b.id=br.booking_id
      WHERE s.status='PENDING' ORDER BY created_at ASC LIMIT 50`).all();
  const unread = customer
    ? db.prepare(`SELECT COUNT(*) AS total FROM customer_booking_notices n JOIN bookings b ON b.id=n.booking_id
      WHERE b.customer_id=? AND n.read_at IS NULL`).get(user.id).total
    : db.prepare(`SELECT (SELECT COUNT(*) FROM bookings WHERE status='CONFIRMED' AND approval_pending=1)
      +(SELECT COUNT(*) FROM service_requests WHERE status='PENDING') AS total`).get().total;
  return { unread, items: rows.map(row => ({
    id: String(row.id), kind: row.kind, bookingId: row.booking_id, bookingCode: row.code,
    serviceName: row.service_name ?? null,
    createdAt: new Date(row.created_at).toISOString(), read: row.read_at !== null,
  })) };
}

function markRead(user, id) {
  const updated = db.prepare(`UPDATE customer_booking_notices SET read_at=COALESCE(read_at, ?)
    WHERE id=? AND booking_id IN (SELECT id FROM bookings WHERE customer_id=?)`).run(Date.now(), id, user.id);
  requireRule(updated.changes === 1, 404, 'Không tìm thấy thông báo.');
}

module.exports = { list, markRead, notifyCustomer };
