const { randomUUID, randomBytes } = require('node:crypto');
const { db, transaction, audit } = require('./db');
const { requireRule, hotelDate, hotelTime, addDays, ROOM_PREPARATION_MS, lateFee, integer, requiredText } = require('./rules');
const { asRoom, toIso, getBooking, getInitialPayment, getInvoice, getRejection, expireHolds, bookingView, folio, roomRows, roomReadiness } = require('./bookings');
const { notifyCustomer } = require('./notifications');

function assignment(bookingId, id) {
  requireRule(typeof id === 'string' && id.length <= 64, 400, 'Cần chọn lượt phòng.');
  const room = db.prepare(`SELECT br.*,r.code,r.active,r.maintenance,r.housekeeping FROM booking_rooms br JOIN rooms r ON r.id=br.room_id
    WHERE br.id=? AND br.booking_id=?`).get(id, bookingId);
  requireRule(room, 404, 'Không tìm thấy lượt phòng trong đơn.');
  return room;
}

function nextReservation(room, booking, after) {
  const next = db.prepare(`SELECT b.check_in FROM booking_rooms br JOIN bookings b ON b.id=br.booking_id
    WHERE br.room_id=? AND b.id<>? AND b.check_in>=? AND br.status IN ('HELD','CONFIRMED')
    AND b.status IN ('PENDING_PAYMENT','CONFIRMED','IN_PROGRESS') ORDER BY b.check_in LIMIT 1`)
    .get(room.room_id, booking.id, after);
  return next && hotelTime(next.check_in, '14:00');
}

function checkIn(booking, room, now, allowEarly) {
  requireRule(!booking.approval_pending, 409, 'Lễ tân cần xác nhận đơn trước khi giao phòng cho khách.');
  requireRule(['CONFIRMED','IN_PROGRESS'].includes(booking.status) && getInitialPayment(booking.id)?.status === 'PAID' &&
    room.status === 'CONFIRMED', 409, 'Phòng chưa có đặt chỗ hợp lệ để nhận.');
  requireRule(now >= hotelTime(booking.check_in, '00:00') && now < booking.arrival_deadline, 409, 'Hiện tại chưa đến hoặc đã quá hạn nhận phòng.');
  requireRule(now >= hotelTime(booking.check_in, '14:00') || allowEarly === true, 409, 'Cần xác nhận của lễ tân khi nhận phòng sớm.');
  const occupied = db.prepare("SELECT 1 FROM booking_rooms WHERE room_id=? AND status='CHECKED_IN'").get(room.room_id);
  const lastRelease = db.prepare('SELECT MAX(released_at) AS at FROM booking_rooms WHERE room_id=?').get(room.room_id).at;
  const { readiness } = roomReadiness({ ...room, occupied, last_released_at: lastRelease }, now);
  const reasons = {
    MAINTENANCE: 'Phòng đang bảo trì.', OCCUPIED: 'Phòng vẫn đang có khách.',
    NEEDS_CLEANING: 'Phòng chưa được xác nhận đã dọn.', PREPARING: 'Phòng chưa đủ thời gian chuẩn bị sau khi khách trước trả.',
  };
  requireRule(readiness === 'READY', 409, reasons[readiness]);
  db.prepare("UPDATE booking_rooms SET status='CHECKED_IN',checked_in_at=? WHERE id=?").run(now, room.id);
  db.prepare("UPDATE bookings SET status='IN_PROGRESS' WHERE id=?").run(booking.id);
}

function handOver(booking, room, now) {
  requireRule(booking.status === 'IN_PROGRESS' && room.status === 'CHECKED_IN' && !getInvoice(booking.id),
    409, 'Phòng không ở trạng thái có thể bàn giao.');
  const next = nextReservation(room, booking, booking.check_out);
  const conflict = next != null && now + ROOM_PREPARATION_MS > next;
  db.prepare("UPDATE booking_rooms SET status='RELEASED',released_at=?,handover_conflict=? WHERE id=?")
    .run(now, Number(conflict), room.id);
  db.prepare("UPDATE rooms SET housekeeping='DIRTY' WHERE id=?").run(room.room_id);
  const fee = lateFee(booking.check_out, now, room.rate);
  if (fee > 0) db.prepare("INSERT INTO charges(id,booking_room_id,kind,name,amount,created_at) VALUES (?,?,'LATE',?,?,?)")
    .run(randomUUID(), room.id, 'Phụ phí trả phòng muộn', fee, now);
  return { lateFee: fee, conflictsWithNextBooking: conflict };
}

function finalize(booking, now) {
  if (getInvoice(booking.id)) return false;
  requireRule(booking.status === 'IN_PROGRESS', 409, 'Chỉ chốt hóa đơn của lượt đang lưu trú.');
  const pending = db.prepare(`SELECT 1 FROM service_requests s JOIN booking_rooms br ON br.id=s.booking_room_id
    WHERE br.booking_id=? AND s.status='PENDING'`).get(booking.id);
  requireRule(!pending, 409, 'Cần xử lý các yêu cầu dịch vụ đang chờ trước khi chốt hóa đơn.');
  const rows = db.prepare('SELECT * FROM booking_rooms WHERE booking_id=?').all(booking.id);
  requireRule(rows.length && rows.every(room => ['RELEASED','CLOSED'].includes(room.status) &&
    (!room.checked_in_at || room.inspected_at)), 409, 'Cần bàn giao hoặc đóng mọi phòng và kiểm tra tất cả phòng đã dùng.');
  const bill = folio(booking);
  const number = `HD-${randomBytes(8).toString('hex').toUpperCase()}`;
  db.prepare('INSERT INTO invoices VALUES(?,?,?,?,?)').run(booking.id, number, bill.total,
    JSON.stringify({ roomTotal: bill.roomTotal, charges: bill.charges, total: bill.total }), now);
  return true;
}

function collectBalance(booking, input, now) {
  requireRule(getInvoice(booking.id), 409, 'Cần chốt hóa đơn trước khi thu số dư.');
  const amount = integer(input.amount, 0, Number.MAX_SAFE_INTEGER, 'Số tiền thu');
  const existing = db.prepare("SELECT * FROM payments WHERE booking_id=? AND kind='SETTLEMENT'").get(booking.id);
  if (existing && existing.amount === amount) return false;
  const { balance } = folio(booking);
  requireRule(booking.status === 'IN_PROGRESS' && balance > 0 && amount === balance, 409, 'Số tiền phải bằng số dư phải thu hiện tại.');
  db.prepare("INSERT INTO payments(id,booking_id,kind,status,amount,started_at,paid_at) VALUES(?,?,'SETTLEMENT','PAID',?,?,?)")
    .run(randomUUID(), booking.id, amount, now, now);
  return true;
}

function act(actor, id, action, input) {
  expireHolds();
  return transaction(() => {
    const now = Date.now();
    const booking = getBooking(id);
    requireRule(booking, 404, 'Không tìm thấy đơn đặt phòng.');
    let changes = true;
    let details;
    switch (action) {
      case 'approve-online':
        requireRule(actor.role === 'receptionist', 403, 'Chỉ lễ tân được xác nhận đơn trực tuyến.');
        requireRule(booking.channel === 'ONLINE' && booking.status === 'CONFIRMED' &&
          getInitialPayment(id)?.status === 'PAID', 409, 'Chỉ xác nhận được đơn trực tuyến đã thanh toán.');
        changes = Boolean(booking.approval_pending);
        if (changes) {
          db.prepare('UPDATE bookings SET approval_pending=0 WHERE id=?').run(id);
          notifyCustomer(id, 'BOOKING_APPROVED', now);
        }
        break;
      case 'check-in': {
        const room = assignment(id, input.assignmentId);
        checkIn(booking, room, now, input.allowEarly);
        details = { assignmentId: room.id, early: now < hotelTime(booking.check_in, '14:00') };
        break;
      }
      case 'release': {
        const room = assignment(id, input.assignmentId);
        details = { assignmentId: room.id, ...handOver(booking, room, now) };
        break;
      }
      case 'extend-arrival': {
        const deadline = Date.parse(input.deadline);
        const ceiling = Math.min(hotelTime(addDays(booking.check_in, 1), '18:00'), hotelTime(booking.check_out, '12:00'));
        requireRule(!booking.approval_pending && ['CONFIRMED','IN_PROGRESS'].includes(booking.status) && now < booking.arrival_deadline &&
          deadline > booking.arrival_deadline && deadline <= ceiling, 409, 'Hạn nhận phòng mới nằm ngoài khoảng có thể gia hạn.');
        db.prepare('UPDATE bookings SET arrival_deadline=? WHERE id=?').run(deadline, id);
        details = { deadline: toIso(deadline) };
        break;
      }
      case 'no-show':
        requireRule(!booking.approval_pending && booking.status === 'CONFIRMED' && now >= booking.arrival_deadline &&
          !db.prepare('SELECT 1 FROM booking_rooms WHERE booking_id=? AND checked_in_at IS NOT NULL').get(id), 409, 'Đơn chưa đủ điều kiện đánh dấu khách không đến.');
        db.prepare("UPDATE bookings SET status='NO_SHOW' WHERE id=?").run(id);
        db.prepare("UPDATE booking_rooms SET status='CLOSED' WHERE booking_id=? AND status='CONFIRMED'").run(id);
        break;
      case 'close-unused': {
        const room = assignment(id, input.assignmentId);
        requireRule(booking.status === 'IN_PROGRESS' && room.status === 'CONFIRMED' && now >= booking.arrival_deadline,
          409, 'Chỉ đóng phòng chưa dùng sau khi qua hạn nhận phòng.');
        db.prepare("UPDATE booking_rooms SET status='CLOSED' WHERE id=?").run(room.id);
        details = { assignmentId: room.id };
        break;
      }
      case 'finalize-invoice': changes = finalize(booking, now); break;
      case 'collect-payment': changes = collectBalance(booking, input, now); details = { amount: Number(input.amount) }; break;
      case 'complete-checkout':
        if (booking.status === 'COMPLETED') return bookingView(booking);
        requireRule(booking.status === 'IN_PROGRESS' && getInvoice(id) && folio(booking).balance === 0,
          409, 'Cần chốt hóa đơn và thanh toán hết số dư trước khi hoàn tất.');
        db.prepare("UPDATE bookings SET status='COMPLETED' WHERE id=?").run(id);
        db.prepare("UPDATE booking_rooms SET status='CLOSED' WHERE booking_id=? AND status='RELEASED'").run(id);
        break;
      default: requireRule(false, 404, 'Thao tác không tồn tại.');
    }
    if (changes) audit(actor.id, `stay.${action}`, id, details, now);
    return bookingView(getBooking(id));
  });
}

function updateRoom(actor, id, input) {
  expireHolds();
  return transaction(() => {
    const room = db.prepare('SELECT * FROM rooms WHERE id=?').get(id);
    requireRule(room, 404, 'Không tìm thấy phòng.');
    const { housekeeping, maintenance } = input;
    requireRule(housekeeping !== undefined || maintenance !== undefined, 400, 'Cần chọn thông tin phòng cần cập nhật.');
    if (housekeeping !== undefined) {
      requireRule(['CLEAN','DIRTY','CLEANING'].includes(housekeeping), 400, 'Trạng thái vệ sinh không hợp lệ.');
      const occupied = db.prepare("SELECT 1 FROM booking_rooms WHERE room_id=? AND status='CHECKED_IN'").get(id);
      requireRule(!occupied, 409, 'Phòng đang có khách.');
      db.prepare('UPDATE rooms SET housekeeping=? WHERE id=?').run(housekeeping, id);
      audit(actor.id, 'room.housekeeping_updated', id, { state: housekeeping });
    }
    if (maintenance !== undefined) {
      requireRule(typeof maintenance === 'boolean', 400, 'Trạng thái bảo trì không hợp lệ.');
      if (maintenance && !room.maintenance) {
        const reservation = db.prepare(`SELECT 1 FROM booking_rooms br JOIN bookings b ON b.id=br.booking_id
          WHERE br.room_id=? AND (br.status='CHECKED_IN' OR
            (br.status IN ('HELD','CONFIRMED') AND b.status IN ('PENDING_PAYMENT','CONFIRMED','IN_PROGRESS') AND b.check_out>?))`)
          .get(id, hotelDate());
        requireRule(!reservation, 409, 'Phòng đang có khách hoặc đã được giữ, đặt. Cần xử lý lượt phòng trước khi đưa vào bảo trì.');
      }
      if (Boolean(room.maintenance) !== maintenance) {
        db.prepare('UPDATE rooms SET maintenance=? WHERE id=?').run(Number(maintenance), id);
        audit(actor.id, 'room.maintenance_updated', id, { maintenance });
      }
    }
    return { id };
  });
}

function rejectOnline(actor, id, input) {
  requireRule(actor.role === 'receptionist', 403, 'Chỉ lễ tân được từ chối đơn trực tuyến.');
  const reason = requiredText(typeof input.reason === 'string' ? input.reason.replace(/\r?\n/g, ' ') : input.reason, 300, 'Lý do từ chối');
  return transaction(() => {
    const booking = getBooking(id);
    requireRule(booking, 404, 'Không tìm thấy đơn đặt phòng.');
    const previous = getRejection(id);
    if (previous) {
      requireRule(previous.reason === reason, 409, 'Đơn đã được xử lý với lý do khác.');
      return bookingView(booking);
    }
    const payment = getInitialPayment(id);
    requireRule(booking.channel === 'ONLINE' && booking.status === 'CONFIRMED' && booking.approval_pending &&
      payment?.kind === 'ONLINE_SANDBOX' && payment.status === 'PAID',
    409, 'Chỉ từ chối được đơn đã thanh toán thử và đang chờ lễ tân xác nhận.');
    const now = Date.now();
    const reference = `HT-DEMO-${randomUUID()}`;
    db.prepare('INSERT INTO booking_rejections VALUES (?,?,?,?,?,?,?)').run(id, payment.id, actor.id, reason, payment.amount, reference, now);
    db.prepare("UPDATE bookings SET status='CANCELLED',approval_pending=0,refund_amount=? WHERE id=?").run(payment.amount, id);
    db.prepare("UPDATE booking_rooms SET status='CLOSED' WHERE booking_id=? AND status='CONFIRMED'").run(id);
    notifyCustomer(id, 'BOOKING_REJECTED', now);
    audit(actor.id, 'booking.rejected_and_refunded_sandbox', id, { reason, amount: payment.amount, reference }, now);
    return bookingView(getBooking(id));
  });
}

function inspect(actor, id, assignmentId) {
  return transaction(() => {
    const room = assignment(id, assignmentId);
    requireRule(room.status === 'RELEASED' && room.checked_in_at, 409, 'Chỉ kiểm tra phòng đã dùng và đã bàn giao.');
    if (!room.inspected_at) {
      requireRule(!getInvoice(id), 409, 'Hóa đơn đã khóa.');
      db.prepare('UPDATE booking_rooms SET inspected_at=? WHERE id=?').run(Date.now(), room.id);
      audit(actor.id, 'room.inspected', room.id);
    }
    return bookingView(getBooking(id));
  });
}

function list(focusId) {
  expireHolds();
  return db.prepare('SELECT * FROM bookings ORDER BY (id=?) DESC, approval_pending DESC, created_at DESC LIMIT 200')
    .all(typeof focusId === 'string' ? focusId : '').map(bookingView);
}

function listRooms() {
  expireHolds();
  const now = Date.now();
  const today = hotelDate(now);
  return roomRows({ guests: 1, checkIn: today, checkOut: addDays(today, 1) }, 'all', now)
    .sort((a, b) => a.code.localeCompare(b.code))
    .map(row => ({ ...asRoom(row), code: row.code, housekeeping: row.housekeeping,
      occupancy: row.occupied ? 'OCCUPIED' : 'VACANT', ready: !row.maintenance && !row.occupied && row.housekeeping === 'CLEAN' }));
}

const listAudit = () => db.prepare(`SELECT a.id,a.action,a.record_id AS recordId,COALESCE(u.name,'Hệ thống') AS actor,
  a.created_at AS createdAt,b.code AS bookingCode,r.reason,r.amount AS refundedAmount,r.reference AS refundReference
  FROM audit a LEFT JOIN users u ON u.id=a.actor_id
  LEFT JOIN bookings b ON b.id=a.record_id AND a.action IN ('stay.approve-online','booking.rejected_and_refunded_sandbox')
  LEFT JOIN booking_rejections r ON r.booking_id=b.id AND a.action='booking.rejected_and_refunded_sandbox'
  ORDER BY a.id DESC LIMIT 100`).all().map(row => ({ ...row, createdAt: toIso(row.createdAt) }));
const listStaff = () => db.prepare("SELECT id,name AS fullName,email,role,active FROM users WHERE role IN ('receptionist','manager') ORDER BY role,name").all();

module.exports = { act, updateRoom, rejectOnline, inspect, list, listRooms, listAudit, listStaff };
