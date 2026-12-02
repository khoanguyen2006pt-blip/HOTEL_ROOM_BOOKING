const { randomUUID } = require('node:crypto');
const { db, transaction, audit } = require('./db');
const { requireRule, integer } = require('./rules');
const { getBooking, getInitialPayment, effectiveDeadline, expireHolds, ownedBooking, bookingView } = require('./bookings');

function recordPaidReservation(id, needsApproval) {
  db.prepare("UPDATE bookings SET status='CONFIRMED',approval_pending=? WHERE id=?").run(Number(needsApproval), id);
  db.prepare("UPDATE booking_rooms SET status='CONFIRMED' WHERE booking_id=? AND status='HELD'").run(id);
}

function startSandbox(actor, id) {
  expireHolds();
  return transaction(() => {
    const now = Date.now();
    const booking = ownedBooking(actor, id);
    const existing = getInitialPayment(id);
    if (existing?.status === 'PAID') return bookingView(booking);
    requireRule(booking.channel === 'ONLINE' && booking.status === 'PENDING_PAYMENT' && now < effectiveDeadline(booking, existing),
      409, 'Đơn đã hết hạn hoặc không thể thanh toán.');
    if (existing?.status === 'PROCESSING') return bookingView(booking);
    requireRule(now < booking.hold_until, 409, 'Đã quá thời hạn bắt đầu thanh toán.');
    db.prepare("INSERT INTO payments(id,booking_id,kind,status,amount,started_at) VALUES(?,?,'ONLINE_SANDBOX','PROCESSING',?,?)")
      .run(randomUUID(), id, booking.room_total, now);
    audit(actor.id, 'payment.sandbox_started', id, null, now);
    return bookingView(booking);
  });
}

function completeSandbox(actor, id) {
  expireHolds();
  return transaction(() => {
    const now = Date.now();
    const booking = ownedBooking(actor, id);
    const attempt = getInitialPayment(id);
    if (attempt?.status === 'PAID') return bookingView(booking);
    requireRule(booking.status === 'PENDING_PAYMENT' && booking.channel === 'ONLINE' &&
      attempt?.kind === 'ONLINE_SANDBOX' && attempt.status === 'PROCESSING' && attempt.started_at < booking.hold_until &&
      now < effectiveDeadline(booking, attempt) && attempt.amount === booking.room_total, 409,
    'Giao dịch chưa được bắt đầu, đã hết hạn hoặc đơn không còn giữ chỗ.');

    // This result belongs to the local sandbox. The browser never supplies amount or transaction identity.
    db.prepare("UPDATE payments SET status='PAID', reference=?, paid_at=? WHERE id=?").run(`sandbox:${attempt.id}`, now, attempt.id);
    recordPaidReservation(id, true);
    audit(actor.id, 'payment.sandbox_paid', id, { paymentId: attempt.id, amount: attempt.amount }, now);
    return bookingView(getBooking(id));
  });
}

function confirmCounter(actor, id, input) {
  expireHolds();
  return transaction(() => {
    const now = Date.now();
    const booking = getBooking(id);
    requireRule(booking?.channel === 'COUNTER', 404, 'Không tìm thấy lượt giữ tại quầy.');
    const amount = integer(input.amount, 0, Number.MAX_SAFE_INTEGER, 'Số tiền thu');
    requireRule(amount === booking.room_total, 409, 'Số tiền phải bằng tổng tiền phòng đã giữ.');
    if (getInitialPayment(id)?.status === 'PAID') return bookingView(booking);
    requireRule(booking.status === 'PENDING_PAYMENT' && now < booking.hold_until, 409, 'Lượt giữ tại quầy đã hết hiệu lực.');
    db.prepare("INSERT INTO payments(id,booking_id,kind,status,amount,started_at,paid_at) VALUES(?,?,'COUNTER','PAID',?,?,?)")
      .run(randomUUID(), id, amount, now, now);
    recordPaidReservation(id, false);
    audit(actor.id, 'payment.counter_recorded', id, { amount }, now);
    return bookingView(getBooking(id));
  });
}

module.exports = { startSandbox, completeSandbox, confirmCounter };
