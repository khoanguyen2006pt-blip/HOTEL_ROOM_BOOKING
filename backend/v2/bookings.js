const { randomUUID, randomBytes } = require('node:crypto');
const { db, transaction, audit } = require('./db');
const { requireRule, stay, contact, hotelDate, hotelTime, HOUR, MINUTE, ROOM_PREPARATION_MS, initialArrivalDeadline } = require('./rules');

const getBooking = id => db.prepare('SELECT * FROM bookings WHERE id=?').get(id);
const toIso = timestamp => timestamp == null ? null : new Date(timestamp).toISOString();
const getInitialPayment = id => db.prepare("SELECT * FROM payments WHERE booking_id=? AND kind!='SETTLEMENT'").get(id);
const getInvoice = id => db.prepare('SELECT * FROM invoices WHERE booking_id=?').get(id);
const getRejection = id => db.prepare('SELECT * FROM booking_rejections WHERE booking_id=?').get(id);
const roomAvailability = row => !row.active || row.maintenance ? 'MAINTENANCE' : row.reserved ? 'SOLD_OUT' : 'AVAILABLE';
const asRoom = row => ({ ...JSON.parse(row.details), id: row.id, modelId: row.model_id ?? row.id,
  code: row.code, type: row.type, capacity: row.capacity, price: row.price,
  availability: roomAvailability(row) });

function effectiveDeadline(booking, payment = getInitialPayment(booking.id)) {
  return payment?.kind === 'ONLINE_SANDBOX' && payment.status === 'PROCESSING' && payment.started_at < booking.hold_until
    ? booking.hold_until + 5 * MINUTE : booking.hold_until;
}

function expireBooking(booking, now, actorId = null) {
  db.prepare("UPDATE bookings SET status='EXPIRED' WHERE id=?").run(booking.id);
  db.prepare("UPDATE booking_rooms SET status='CLOSED' WHERE booking_id=? AND status='HELD'").run(booking.id);
  db.prepare("UPDATE payments SET status='EXPIRED' WHERE booking_id=? AND status='PROCESSING'").run(booking.id);
  audit(actorId, 'booking.expired', booking.id, actorId ? { sandbox: true } : null, now);
}

function expireHolds() {
  transaction(() => {
    const now = Date.now();
    const candidates = db.prepare("SELECT * FROM bookings WHERE status='PENDING_PAYMENT' AND hold_until<=?").all(now);
    for (const item of candidates) {
      if (effectiveDeadline(item) > now) continue;
      expireBooking(item, now);
    }
  });
}

function roomRows(criteria, type, now) {
  const today = hotelDate(now);
  return db.prepare(`SELECT r.*, EXISTS (SELECT 1 FROM booking_rooms cr WHERE cr.room_id=r.id AND cr.status='CHECKED_IN') AS occupied,
    EXISTS (SELECT 1 FROM booking_rooms br JOIN bookings b ON b.id=br.booking_id
      WHERE br.room_id=r.id AND (
        (br.status IN ('HELD','CONFIRMED','CHECKED_IN','RELEASED') AND b.status IN ('PENDING_PAYMENT','CONFIRMED','IN_PROGRESS')
          AND b.check_in<? AND b.check_out>?)
        OR (br.status='CHECKED_IN' AND ?=? AND (b.check_out<? OR (b.check_out=? AND ?>=?)))
        OR (br.released_at IS NOT NULL AND br.released_at+?>?)
      )) AS reserved FROM rooms r WHERE r.active=1 AND r.capacity>=? AND (?='all' OR r.type=?) ORDER BY r.price,r.id`).all(
    criteria.checkOut, criteria.checkIn, criteria.checkIn, today, today, today, now, hotelTime(today, '12:00'),
    ROOM_PREPARATION_MS, hotelTime(criteria.checkIn, '14:00'), criteria.guests, type, type,
  );
}

function search(input, user) {
  expireHolds();
  const now = Date.now();
  const criteria = stay(input, now);
  const type = input.type ?? 'all';
  requireRule(['all','standard','deluxe','suite'].includes(type), 400, 'Hạng phòng không hợp lệ.');
  const rows = roomRows(criteria, type, now);
  if (input.includeUnavailable !== 'true') return rows.filter(row => roomAvailability(row) === 'AVAILABLE').map(asRoom);
  const holds = db.prepare(`SELECT b.id,b.customer_id,b.check_in,b.check_out,b.hold_until,br.room_id,
    p.kind,p.status,p.started_at FROM bookings b JOIN booking_rooms br ON br.booking_id=b.id
    LEFT JOIN payments p ON p.booking_id=b.id AND p.kind!='SETTLEMENT'
    WHERE b.status='PENDING_PAYMENT' AND br.status='HELD' AND b.check_in<? AND b.check_out>?
    ORDER BY (b.check_in=? AND b.check_out=?) DESC,b.check_in,b.id`)
    .all(criteria.checkOut, criteria.checkIn, criteria.checkIn, criteria.checkOut);
  const heldRooms = new Map();
  const ownHolds = new Map();
  for (const hold of holds) {
    const expires = effectiveDeadline(hold, hold);
    if (expires <= now) continue;
    heldRooms.set(hold.room_id, Math.min(heldRooms.get(hold.room_id) ?? expires, expires));
    if (user?.role === 'customer' && user.id === hold.customer_id && !ownHolds.has(hold.room_id)) {
      ownHolds.set(hold.room_id, { id: hold.id, checkIn: hold.check_in, checkOut: hold.check_out });
    }
  }
  return rows.map(row => {
    const room = asRoom(row);
    if (room.availability !== 'SOLD_OUT' || !heldRooms.has(room.id)) return room;
    return { ...room, temporaryHoldUntil: toIso(heldRooms.get(room.id)),
      ...(ownHolds.has(room.id) ? { ownHold: ownHolds.get(room.id) } : {}) };
  });
}

function ownedBooking(user, id) {
  const booking = getBooking(id);
  requireRule(booking && booking.customer_id === user.id, 404, 'Không tìm thấy đơn đặt phòng.');
  return booking;
}

function customerBooking(user, id, simulateExpiry = false) {
  return transaction(() => {
    const booking = ownedBooking(user, id);
    const now = Date.now();
    const pending = booking.status === 'PENDING_PAYMENT';
    if (simulateExpiry) {
      requireRule(booking.channel === 'ONLINE' && (pending || booking.status === 'EXPIRED'),
        409, 'Chỉ mô phỏng hết hạn với lượt giữ phòng trực tuyến chưa thanh toán.');
    }
    if (pending && (simulateExpiry || now >= effectiveDeadline(booking))) {
      expireBooking(booking, now, simulateExpiry ? user.id : null);
      return bookingView(getBooking(id));
    }
    return bookingView(booking);
  });
}

function guestNote(value) {
  const note = value ?? '';
  requireRule(typeof note === 'string' && note.length <= 500 && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(note),
    400, 'Ghi chú không hợp lệ hoặc vượt quá 500 ký tự.');
  return note.trim();
}

function updateGuestDetails(user, id, input) {
  return transaction(() => {
    const booking = ownedBooking(user, id);
    if (booking.status === 'EXPIRED') return bookingView(booking);
    requireRule(booking.channel === 'ONLINE' && booking.status === 'PENDING_PAYMENT',
      409, 'Đơn này không còn cho phép sửa thông tin khách.');
    const now = Date.now();
    const payment = getInitialPayment(id);
    if (now >= effectiveDeadline(booking, payment)) {
      expireBooking(booking, now);
      return bookingView(getBooking(id));
    }
    requireRule(!payment, 409, 'Đơn đã bắt đầu thanh toán. Vui lòng quay lại bước thanh toán.');
    const guest = contact(input.contact ?? {});
    const note = guestNote(input.guestNote);
    if (guest.fullName === booking.customer_name && guest.email === booking.customer_email &&
        guest.phone === booking.customer_phone && note === booking.guest_note) return bookingView(booking);
    db.prepare('UPDATE bookings SET customer_name=?,customer_email=?,customer_phone=?,guest_note=? WHERE id=?')
      .run(guest.fullName, guest.email, guest.phone, note, id);
    audit(user.id, 'booking.guest_details_updated', id, null, now);
    return bookingView(getBooking(id));
  });
}

function createHold(user, input, channel) {
  expireHolds();
  return transaction(() => {
    const now = Date.now();
    const criteria = stay(input, now);
    const ids = input.roomIds;
    requireRule(Array.isArray(ids) && ids.length === criteria.count && new Set(ids).size === ids.length &&
      ids.every(id => typeof id === 'string' && id.length <= 64), 400, 'Số phòng đã chọn không khớp hoặc có phòng bị chọn trùng.');
    const catalog = new Map(roomRows(criteria, 'all', now).map(room => [room.id, room]));
    const rooms = ids.map(id => catalog.get(id));
    requireRule(rooms.every(Boolean), 409, 'Có phòng không còn phù hợp. Vui lòng tìm lại.');
    requireRule(rooms.every(room => roomAvailability(room) !== 'MAINTENANCE'), 409, 'Có phòng đang bảo trì. Vui lòng chọn phòng khác.');
    requireRule(rooms.every(room => roomAvailability(room) === 'AVAILABLE'), 409, 'Hết phòng cho khoảng ngày đã chọn. Vui lòng chọn phòng khác.');
    if (channel === 'ONLINE') {
      const count = db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE customer_id=? AND status='PENDING_PAYMENT'").get(user.id).n;
      requireRule(count < 2, 409, 'Bạn đang có hai lượt giữ phòng. Hãy hoàn tất hoặc hủy một lượt trước khi tiếp tục.');
    }
    const guest = channel === 'ONLINE'
      ? input.contact === undefined ? user : contact(input.contact ?? {})
      : contact({ fullName: input.customerName, email: input.email, phone: input.phone });
    const note = channel === 'ONLINE' ? guestNote(input.guestNote) : '';
    const id = randomUUID();
    const code = `AN-${hotelDate(now).replaceAll('-', '').slice(2)}-${randomBytes(5).toString('hex').toUpperCase()}`;
    const total = rooms.reduce((sum, room) => sum + room.price * criteria.nights, 0);
    db.prepare(`INSERT INTO bookings(id,code,customer_id,customer_name,customer_email,customer_phone,channel,status,
      check_in,check_out,guests,room_total,created_at,hold_until,arrival_deadline,guest_note) VALUES(?,?,?,?,?,?,?,'PENDING_PAYMENT',?,?,?,?,?,?,?,?)`)
      .run(id, code, channel === 'ONLINE' ? user.id : null, guest.fullName, guest.email, guest.phone, channel,
        criteria.checkIn, criteria.checkOut, criteria.guests, total, now, now + 10 * MINUTE,
        initialArrivalDeadline(criteria.checkIn, criteria.checkOut), note);
    const reserve = db.prepare("INSERT INTO booking_rooms(id,booking_id,room_id,rate,status) VALUES(?,?,?,?,'HELD')");
    for (const room of rooms) reserve.run(randomUUID(), id, room.id, room.price);
    audit(user.id, 'booking.held', id, { channel, count: rooms.length }, now);
    return bookingView(getBooking(id));
  });
}

function refundableAmount(booking, now) {
  const arrival = hotelTime(booking.check_in, '14:00');
  if (arrival - now < 48 * HOUR) return 0;
  return getInitialPayment(booking.id)?.status === 'PAID' ? booking.room_total : 0;
}

function mayCancel(booking, now) {
  return ['PENDING_PAYMENT', 'CONFIRMED'].includes(booking.status) && now < hotelTime(booking.check_in, '14:00') &&
    !db.prepare('SELECT 1 FROM booking_rooms WHERE booking_id=? AND checked_in_at IS NOT NULL').get(booking.id);
}

function cancel(user, id) {
  expireHolds();
  return transaction(() => {
    const now = Date.now();
    const booking = ownedBooking(user, id);
    requireRule(mayCancel(booking, now), 409, 'Không thể hủy đơn ở trạng thái hiện tại hoặc đã qua thời hạn hủy.');
    const refund = refundableAmount(booking, now);
    db.prepare("UPDATE bookings SET status='CANCELLED',approval_pending=0,refund_amount=? WHERE id=?").run(refund, id);
    db.prepare("UPDATE booking_rooms SET status='CLOSED' WHERE booking_id=?").run(id);
    db.prepare("UPDATE payments SET status='EXPIRED' WHERE booking_id=? AND status='PROCESSING'").run(id);
    audit(user.id, 'booking.cancelled', id, { eligibleRefund: refund }, now);
    return bookingView(getBooking(id));
  });
}

function roomReadiness(room, now) {
  if (!room.active || room.maintenance) return { readiness: 'MAINTENANCE', preparationUntil: null };
  if (room.occupied) return { readiness: 'OCCUPIED', preparationUntil: null };
  if (room.housekeeping !== 'CLEAN') return { readiness: 'NEEDS_CLEANING', preparationUntil: null };
  const endsAt = room.last_released_at == null ? 0 : room.last_released_at + ROOM_PREPARATION_MS;
  if (now < endsAt) return { readiness: 'PREPARING', preparationUntil: toIso(endsAt) };
  return { readiness: 'READY', preparationUntil: null };
}

function roomView(row, now) {
  const details = JSON.parse(row.details);
  const readiness = roomReadiness(row, now);
  return {
    id: row.id, roomId: row.room_id, roomName: details.name, roomCode: row.code, status: row.status,
    housekeeping: row.housekeeping, occupancy: row.occupied ? 'OCCUPIED' : 'VACANT',
    ...readiness, ready: readiness.readiness === 'READY', assignedRoom: row.code,
    inspectionComplete: Boolean(row.inspected_at), handoverConflict: Boolean(row.handover_conflict),
  };
}

function folio(booking) {
  const charges = db.prepare(`SELECT ch.id,ch.name,ch.amount,ch.kind,ch.created_at AS createdAt,
    ch.booking_room_id AS assignmentId,r.code AS roomCode FROM charges ch
    JOIN booking_rooms br ON br.id=ch.booking_room_id JOIN rooms r ON r.id=br.room_id
    WHERE br.booking_id=? AND ch.voided_at IS NULL ORDER BY ch.created_at`).all(booking.id).map(row => ({ ...row, createdAt: toIso(row.createdAt) }));
  const paid = db.prepare("SELECT COALESCE(SUM(amount),0) AS total FROM payments WHERE booking_id=? AND status='PAID'").get(booking.id).total;
  const invoice = getInvoice(booking.id);
  const total = invoice?.total ?? booking.room_total + charges.reduce((sum, row) => sum + row.amount, 0);
  return { roomTotal: booking.room_total, charges, total, paid, balance: total - paid,
    invoice: invoice ? { number: invoice.number, finalizedAt: toIso(invoice.finalized_at) } : null };
}

function bookingView(booking) {
  const now = Date.now();
  const rooms = db.prepare(`SELECT br.*,r.code,r.housekeeping,r.details,r.active,r.maintenance,
    EXISTS(SELECT 1 FROM booking_rooms curr WHERE curr.room_id=r.id AND curr.status='CHECKED_IN') AS occupied,
    (SELECT MAX(released_at) FROM booking_rooms WHERE room_id=r.id) AS last_released_at
    FROM booking_rooms br JOIN rooms r ON r.id=br.room_id WHERE br.booking_id=? ORDER BY r.code`).all(booking.id).map(row => roomView(row, now));
  const payment = getInitialPayment(booking.id);
  const rejection = booking.status === 'CANCELLED' ? getRejection(booking.id) : null;
  const cancellable = mayCancel(booking, now);
  const status = booking.status === 'CONFIRMED' && booking.approval_pending ? 'PENDING_APPROVAL' : booking.status;
  const serviceRequests = db.prepare(`SELECT s.id,s.name,s.amount,s.status,r.code AS roomCode,s.created_at AS createdAt
    FROM service_requests s JOIN booking_rooms br ON br.id=s.booking_room_id JOIN rooms r ON r.id=br.room_id
    WHERE br.booking_id=? ORDER BY s.created_at DESC`).all(booking.id).map(row => ({ ...row, createdAt: toIso(row.createdAt) }));
  return {
    id: booking.id, code: booking.code, customer: booking.customer_name, email: booking.customer_email,
    phone: booking.customer_phone, guestNote: booking.guest_note,
    checkIn: booking.check_in, checkOut: booking.check_out, guests: booking.guests, total: booking.room_total,
    status: rejection ? 'REJECTED' : status,
    channel: booking.channel, holdUntil: toIso(effectiveDeadline(booking, payment)),
    initialHoldUntil: toIso(booking.hold_until), serverTime: toIso(now), arrivalDeadline: toIso(booking.arrival_deadline),
    rooms, roomNames: rooms.map(room => room.roomName), serviceRequests, paymentStatus: rejection ? 'REFUNDED' : payment?.status ?? null,
    invoiceFinalized: Boolean(getInvoice(booking.id)),
    canCancel: cancellable, eligibleRefund: booking.refund_amount ?? (cancellable ? refundableAmount(booking, now) : null),
    ...(rejection ? { rejection: { reason: rejection.reason, refundedAmount: rejection.amount,
      refundReference: rejection.reference, processedAt: toIso(rejection.processed_at) } } : { folio: folio(booking) }),
  };
}

function myBookings(user) {
  expireHolds();
  return db.prepare('SELECT * FROM bookings WHERE customer_id=? ORDER BY created_at DESC LIMIT 200').all(user.id).map(row => bookingView(row));
}

module.exports = { asRoom, toIso, getBooking, getInitialPayment, getInvoice, getRejection, effectiveDeadline, expireHolds, ownedBooking, customerBooking,
  search, roomRows, roomReadiness, createHold, updateGuestDetails, cancel, myBookings, bookingView, folio };
