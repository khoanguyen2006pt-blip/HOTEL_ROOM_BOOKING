const { resolve } = require('node:path');
require('dotenv').config({ path: resolve(__dirname, '..', '.env'), quiet: true });
const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const production = process.env.NODE_ENV === 'production';
const publicOrigin = process.env.AN_PUBLIC_ORIGIN;
if (production && (!publicOrigin || new URL(publicOrigin).protocol !== 'https:' || !process.env.AN_DB_PATH)) {
  throw new Error('Production cần AN_PUBLIC_ORIGIN dùng HTTPS và AN_DB_PATH trỏ đến cơ sở dữ liệu riêng.');
}
const { db } = require('./db');
const auth = require('./auth');
const bookings = require('./bookings');
const payments = require('./payments');
const stays = require('./stays');
const notifications = require('./notifications');
const services = require('./services');
const { ApiError, requireRule } = require('./rules');

const demo = process.argv.includes('--demo') && !production;
const port = Number(process.env.AN_PORT || 3001);
const origins = new Set(publicOrigin ? [new URL(publicOrigin).origin] : [
  'http://127.0.0.1:5173', 'http://localhost:5173', `http://127.0.0.1:${port}`, `http://localhost:${port}`,
]);

const app = express();
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: { directives: {
    imgSrc: ["'self'", 'data:', 'https://images.unsplash.com'],
    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    fontSrc: ["'self'", 'https://fonts.gstatic.com'],
    upgradeInsecureRequests: production ? [] : null,
  } },
  strictTransportSecurity: production,
}));

const api = express.Router();
const respond = handler => (req, res, next) => Promise.resolve().then(() => handler(req, res)).catch(next);
const ok = (res, data, code = 200) => res.status(code).json({ data });
const permission = (...roles) => (req, _res, next) => {
  const user = auth.identify(req);
  if (!user) return next(new ApiError(401, 'Vui lòng đăng nhập.'));
  if (roles.length && !roles.includes(user.role)) return next(new ApiError(403, 'Tài khoản không có quyền thực hiện thao tác này.'));
  req.user = user;
  next();
};
const desk = permission('receptionist', 'manager');
const customer = permission('customer');
const manager = permission('manager');
const limit = (max, windowMs) => rateLimit({ limit: max, windowMs, standardHeaders: true, legacyHeaders: false,
  message: { message: 'Thao tác quá nhiều. Vui lòng thử lại sau.' } });

api.use(limit(300, 60_000));
api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  auth.sessionCookieName(req);
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.get('Origin');
    if (req.get('Sec-Fetch-Site') === 'cross-site' || (origin && !origins.has(origin))) {
      return next(new ApiError(403, 'Nguồn yêu cầu không được phép.'));
    }
    if (!req.is('application/json')) return next(new ApiError(415, 'API nhận dữ liệu JSON.'));
  }
  next();
});
api.use(express.json({ limit: '24kb', strict: true }));
api.use((req, _res, next) => {
  if (req.body !== undefined && (req.body === null || Array.isArray(req.body) || typeof req.body !== 'object')) {
    return next(new ApiError(400, 'Dữ liệu yêu cầu phải là đối tượng JSON.'));
  }
  req.body ??= {};
  next();
});

api.get('/health', (_req, res) => ok(res, { status: 'ok', sandboxPayments: demo }));
const authLimit = limit(15, 15 * 60_000);
api.post('/auth/register', authLimit, respond(async (req, res) => ok(res, auth.issue(req, res, await auth.register(req.body), production), 201)));
api.post('/auth/login', authLimit, respond(async (req, res) => ok(res, auth.issue(req, res, await auth.login(req.body), production))));
api.get('/auth/me', permission(), (req, res) => ok(res, req.user));
api.post('/auth/logout', respond((req, res) => { auth.logout(req, res, production); res.status(204).end(); }));
api.get('/notifications', permission('customer', 'receptionist'), respond((req, res) => ok(res, notifications.list(req.user))));
api.post('/notifications/:id/read', customer, respond((req, res) => {
  notifications.markRead(req.user, req.params.id);
  res.status(204).end();
}));

api.get('/rooms/availability', respond((req, res) => ok(res, { rooms: bookings.search(req.query, auth.identify(req)) })));
api.post('/bookings/holds', customer, respond((req, res) => {
  requireRule(demo, 503, 'Chưa cấu hình thanh toán trực tuyến. Vui lòng đặt tại quầy.');
  return ok(res, bookings.createHold(req.user, req.body, 'ONLINE'), 201);
}));
api.get('/bookings/mine', customer, respond((req, res) => ok(res, bookings.myBookings(req.user))));
api.get('/services/catalog', customer, (_req, res) => ok(res, services.catalog));
api.post('/bookings/:id/services', customer, respond((req, res) => ok(res, services.requestService(req.user, req.params.id, req.body), 201)));
api.post('/bookings/:id/services/:requestId/cancel', customer, respond((req, res) =>
  ok(res, services.updateRequest(req.user, req.params.id, req.params.requestId, 'CANCELLED'))));
api.get('/bookings/:id', customer, respond((req, res) => ok(res, bookings.customerBooking(req.user, req.params.id))));
api.patch('/bookings/:id/guest-details', customer, respond((req, res) => ok(res, bookings.updateGuestDetails(req.user, req.params.id, req.body))));
api.post('/bookings/:id/sandbox-expiry', customer, respond((req, res) => {
  requireRule(demo, 404, 'Không tìm thấy thao tác.');
  return ok(res, bookings.customerBooking(req.user, req.params.id, true));
}));
api.post('/bookings/:id/cancel', customer, respond((req, res) => ok(res, bookings.cancel(req.user, req.params.id))));
api.post('/bookings/:id/payment/start', customer, respond((req, res) => {
  requireRule(demo, 503, 'Chưa cấu hình nhà cung cấp thanh toán.');
  return ok(res, payments.startSandbox(req.user, req.params.id));
}));
api.post('/bookings/:id/payment/sandbox-confirmation', customer, respond((req, res) => {
  requireRule(demo, 404, 'Không tìm thấy thao tác.');
  return ok(res, payments.completeSandbox(req.user, req.params.id));
}));

api.get('/staff/bookings', desk, respond((req, res) => ok(res, stays.list(req.query.focus))));
api.get('/staff/rooms', desk, respond((_req, res) => ok(res, stays.listRooms())));
api.patch('/staff/rooms/:id', desk, respond((req, res) => ok(res, stays.updateRoom(req.user, req.params.id, req.body))));
api.get('/staff/accounts', manager, respond((_req, res) => ok(res, stays.listStaff())));
api.get('/staff/audit-logs', manager, respond((_req, res) => ok(res, stays.listAudit())));
api.post('/staff/bookings/counter-holds', desk, respond((req, res) => ok(res, bookings.createHold(req.user, req.body, 'COUNTER'), 201)));
api.post('/staff/bookings/:id/counter-payment-confirmation', desk, respond((req, res) => ok(res, payments.confirmCounter(req.user, req.params.id, req.body))));
api.post('/staff/bookings/:id/inspection', desk, respond((req, res) => ok(res, stays.inspect(req.user, req.params.id, req.body.assignmentId))));
api.post('/staff/bookings/:id/services/:requestId/resolve', desk, respond((req, res) => {
  requireRule(['ACCEPTED','DECLINED'].includes(req.body.status), 400, 'Kết quả xử lý dịch vụ không hợp lệ.');
  return ok(res, services.updateRequest(req.user, req.params.id, req.params.requestId, req.body.status));
}));
api.post('/staff/bookings/:id/services/:chargeId/void', desk, respond((req, res) =>
  ok(res, services.voidCharge(req.user, req.params.id, req.params.chargeId))));
api.post('/staff/bookings/:id/reject-online', permission('receptionist'), respond((req, res) => {
  requireRule(demo, 404, 'Không tìm thấy thao tác.');
  return ok(res, stays.rejectOnline(req.user, req.params.id, req.body));
}));
api.post('/staff/bookings/:id/:action', desk, respond((req, res) => ok(res, stays.act(req.user, req.params.id, req.params.action, req.body))));

app.use('/api/v1', api);
app.use('/api', (_req, res) => res.status(404).json({ message: 'Không tìm thấy API.' }));
const frontendDist = resolve(__dirname, '..', '..', 'frontend', 'dist');
app.use(express.static(frontendDist));
app.get(['/lien-he-le-tan', '/chinh-sach-luu-tru'], (_req, res) => res.sendFile(resolve(frontendDist, 'index.html')));
app.use((error, _req, res, _next) => {
  if (error instanceof ApiError) return res.status(error.status).json({ message: error.message });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'JSON không hợp lệ.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Dữ liệu gửi lên quá lớn.' });
  console.error(error.name, error.code || 'unexpected');
  return res.status(500).json({ message: 'Máy chủ chưa xử lý được yêu cầu.' });
});

const server = app.listen(port, '127.0.0.1', () => console.log(`AN Hotel API v2.1 http://127.0.0.1:${port}/api/v1`));
const timer = setInterval(() => {
  try { bookings.expireHolds(); } catch (error) { console.error('Hold expiry failed', error.code || error.name); }
}, 20_000).unref();
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  clearInterval(timer);
  server.close(() => { db.close(); process.exit(0); });
});
