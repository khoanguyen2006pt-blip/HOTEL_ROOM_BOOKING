const { db, transaction, audit } = require('./db');
const { requireRule } = require('./rules');
const { ownedBooking, getBooking, getInvoice, bookingView } = require('./bookings');

const catalog = [
  { code: 'minibar', name: 'Minibar (1 phần)', amount: 80000 },
  { code: 'laundry', name: 'Giặt ủi (1 túi)', amount: 120000 },
  { code: 'meal', name: 'Suất ăn tại phòng', amount: 150000 },
  { code: 'airport', name: 'Đưa đón sân bay (1 chuyến)', amount: 350000 },
];

function requireOpenBill(booking) {
  requireRule(booking?.status === 'IN_PROGRESS' && !getInvoice(booking.id), 409, 'Chỉ cập nhật dịch vụ khi khách đang lưu trú và hóa đơn còn mở.');
}

function requestService(actor, id, input) {
  return transaction(() => {
    const booking = ownedBooking(actor, id);
    const item = catalog.find(service => service.code === input.serviceCode);
    requireRule(item, 400, 'Dịch vụ không có trong danh mục.');
    const room = db.prepare('SELECT id,status FROM booking_rooms WHERE id=? AND booking_id=?')
      .get(typeof input.assignmentId === 'string' ? input.assignmentId : '', id);
    requireRule(room, 404, 'Không tìm thấy lượt phòng trong đơn.');
    const key = input.requestId;
    requireRule(typeof key === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(key),
      400, 'Mã yêu cầu dịch vụ không hợp lệ.');
    const previous = db.prepare('SELECT * FROM service_requests WHERE id=?').get(key);
    if (previous) {
      requireRule(previous.booking_room_id === room.id && previous.service_code === item.code,
        409, 'Mã yêu cầu đã được dùng cho dịch vụ khác.');
      return bookingView(booking);
    }
    requireOpenBill(booking);
    requireRule(room.status === 'CHECKED_IN', 409, 'Chỉ gửi yêu cầu cho phòng đang sử dụng.');
    const pending = db.prepare("SELECT 1 FROM service_requests WHERE booking_room_id=? AND service_code=? AND status='PENDING'").get(room.id, item.code);
    requireRule(!pending, 409, 'Phòng đã có yêu cầu dịch vụ này đang chờ xử lý.');
    db.prepare("INSERT INTO service_requests VALUES (?,?,?,?,?,'PENDING',?)")
      .run(key, room.id, item.code, item.name, item.amount, Date.now());
    audit(actor.id, 'service.requested', key, { bookingId: id, amount: item.amount });
    return bookingView(booking);
  });
}

function updateRequest(actor, id, requestId, status) {
  const customer = actor.role === 'customer';
  requireRule(customer ? status === 'CANCELLED' : ['ACCEPTED','DECLINED'].includes(status),
    403, 'Tài khoản không được thực hiện thao tác này.');
  return transaction(() => {
    const booking = customer ? ownedBooking(actor, id) : getBooking(id);
    const request = db.prepare(`SELECT s.*,br.status AS room_status FROM service_requests s JOIN booking_rooms br ON br.id=s.booking_room_id
      WHERE s.id=? AND br.booking_id=?`).get(requestId, id);
    requireRule(booking && request, 404, 'Không tìm thấy yêu cầu dịch vụ.');
    if (request.status === status) return bookingView(booking);
    requireRule(request.status === 'PENDING', 409, 'Yêu cầu dịch vụ đã được xử lý.');
    requireOpenBill(booking);
    if (status === 'ACCEPTED') {
      requireRule(['CHECKED_IN','RELEASED'].includes(request.room_status), 409, 'Phòng không còn đủ điều kiện ghi dịch vụ.');
      db.prepare("INSERT INTO charges(id,booking_room_id,kind,name,amount,created_at) VALUES (?,?,'SERVICE',?,?,?)")
        .run(request.id, request.booking_room_id, request.name, request.amount, Date.now());
    }
    db.prepare('UPDATE service_requests SET status=? WHERE id=?').run(status, request.id);
    audit(actor.id, `service.${status.toLowerCase()}`, request.id, { bookingId: id, amount: request.amount });
    return bookingView(booking);
  });
}

function voidCharge(actor, id, chargeId) {
  return transaction(() => {
    const charge = db.prepare(`SELECT c.* FROM charges c JOIN booking_rooms br ON br.id=c.booking_room_id
      WHERE c.id=? AND br.booking_id=? AND c.kind='SERVICE'`).get(chargeId, id);
    requireRule(charge, 404, 'Không tìm thấy khoản dịch vụ.');
    const booking = getBooking(id);
    if (charge.voided_at !== null) return bookingView(booking);
    requireOpenBill(booking);
    db.prepare('UPDATE charges SET voided_at=? WHERE id=?').run(Date.now(), chargeId);
    db.prepare("UPDATE service_requests SET status='VOIDED' WHERE id=? AND status='ACCEPTED'").run(chargeId);
    audit(actor.id, 'folio.service_voided', chargeId, { bookingId: id, name: charge.name, amount: charge.amount });
    return bookingView(booking);
  });
}

module.exports = { catalog, requestService, updateRequest, voidCharge };
