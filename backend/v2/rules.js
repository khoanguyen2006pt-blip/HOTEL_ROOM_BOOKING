const DAY = 86_400_000;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const ROOM_PREPARATION_MS = HOUR;
const checkInTime = '14:00';
const checkOutTime = '12:00';

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireRule(valid, status, message) {
  if (!valid) throw new ApiError(status, message);
}

const hotelDate = (at = Date.now()) => new Date(at + 7 * HOUR).toISOString().slice(0, 10);
const hotelTime = (date, time) => Date.parse(`${date}T${time}:00+07:00`);
const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
const validDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
};

function integer(value, min, max, label) {
  requireRule(
    typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value)),
    400, `${label} không hợp lệ.`,
  );
  const n = Number(value);
  requireRule(Number.isSafeInteger(n) && n >= min && n <= max, 400, `${label} không hợp lệ.`);
  return n;
}

function stay(input, now = Date.now()) {
  const { checkIn, checkOut } = input;
  const count = integer(input.rooms ?? input.count ?? 1, 1, 4, 'Số phòng');
  const guests = integer(input.guests, 1, 6, 'Số khách mỗi phòng');
  requireRule(validDate(checkIn) && validDate(checkOut) && checkOut > checkIn && checkIn >= hotelDate(now), 400,
    'Ngày nhận phòng không được trong quá khứ và ngày trả phòng phải sau ngày nhận phòng.');
  const nights = (hotelTime(checkOut, checkInTime) - hotelTime(checkIn, checkInTime)) / DAY;
  requireRule(nights <= 90, 400, 'Một lượt đặt tối đa 90 đêm.');
  return { checkIn, checkOut, count, guests, nights };
}

function requiredText(value, max, label) {
  const text = typeof value === 'string' ? value.trim() : '';
  requireRule(text.length > 0 && text.length <= max && !/[\x00-\x1f\x7f]/.test(text), 400, `${label} không hợp lệ.`);
  return text;
}

function email(value) {
  const result = requiredText(value, 254, 'Email').toLowerCase();
  requireRule(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result), 400, 'Email không hợp lệ.');
  return result;
}

function contact(input) {
  const fullName = requiredText(input.fullName, 100, 'Họ và tên');
  const phone = requiredText(input.phone, 30, 'Số điện thoại');
  requireRule(/^[+\d][\d .()-]{6,29}$/.test(phone), 400, 'Số điện thoại không hợp lệ.');
  return { fullName, email: email(input.email), phone };
}

const initialArrivalDeadline = (checkIn, checkOut) => Math.min(
  hotelTime(addDays(checkIn, 1), '12:00'), hotelTime(checkOut, checkOutTime),
);

function lateFee(checkOut, handover, rate) {
  if (handover <= hotelTime(checkOut, checkOutTime)) return 0;
  const percent = handover <= hotelTime(checkOut, '15:00') ? 30
    : handover <= hotelTime(checkOut, '18:00') ? 50 : 100;
  return Math.round(rate * percent / 100);
}

module.exports = { ApiError, requireRule, DAY, HOUR, MINUTE, ROOM_PREPARATION_MS, checkInTime, checkOutTime, hotelDate, hotelTime, addDays,
  stay, integer, requiredText, email, contact, initialArrivalDeadline, lateFee };
