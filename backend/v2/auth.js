const { randomBytes, randomUUID, createHash, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const { db, transaction, audit } = require('./db');
const { email, contact, requireRule, HOUR } = require('./rules');

const derive = promisify(scrypt);
const dummySalt = randomBytes(16);
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const SESSION_TTL = 8 * HOUR;
const legacyCookieName = 'an_v2_session';
const staffRoles = ['receptionist', 'manager'];
const publicUser = row => ({ id: row.id, fullName: row.name, email: row.email, phone: row.phone, role: row.role });

async function hashPassword(password) {
  requireRule(typeof password === 'string' && password.length >= 12 && Buffer.byteLength(password) <= 256, 400,
    'Mật khẩu cần ít nhất 12 ký tự và không quá 256 byte.');
  const salt = randomBytes(16);
  const key = await derive(password, salt, 64, SCRYPT);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

async function correctPassword(password, hash) {
  if (typeof password !== 'string' || Buffer.byteLength(password) > 256) return false;
  const [salt, key] = hash ? hash.split(':').map(value => Buffer.from(value, 'hex')) : [dummySalt, Buffer.alloc(64)];
  const derived = await derive(password, salt, 64, SCRYPT);
  return timingSafeEqual(derived, key) && Boolean(hash);
}

function sessionCookieName(req) {
  const tabId = req.get('X-AN-Tab');
  if (tabId === undefined) return legacyCookieName;
  requireRule(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(tabId), 400, 'Phiên của tab không hợp lệ.');
  return `${legacyCookieName}_${tabId}`;
}

function cookieToken(req, name) {
  const item = req.headers.cookie?.split(';').map(field => field.trim()).find(field => field.startsWith(`${name}=`));
  const token = item?.slice(name.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}

const digest = token => createHash('sha256').update(token).digest('hex');

function revoke(req, name) {
  const token = cookieToken(req, name);
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(token));
}

function issue(req, res, user, secure) {
  const name = sessionCookieName(req);
  const token = randomBytes(32).toString('hex');
  transaction(() => {
    revoke(req, name);
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), user.id, Date.now() + SESSION_TTL);
  });
  res.cookie(name, token, { httpOnly: true, sameSite: 'strict', secure, path: '/', maxAge: SESSION_TTL });
  return publicUser(user);
}

function logout(req, res, secure) {
  const name = sessionCookieName(req);
  revoke(req, name);
  res.clearCookie(name, { httpOnly: true, sameSite: 'strict', secure, path: '/' });
}

function identify(req) {
  const token = cookieToken(req, sessionCookieName(req));
  if (!token) return null;
  const user = db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.expires_at>? AND u.active=1`).get(digest(token), Date.now());
  return user ? publicUser(user) : null;
}

async function register(input) {
  const details = contact(input);
  const hash = await hashPassword(input.password);
  return transaction(() => {
    requireRule(!db.prepare('SELECT 1 FROM users WHERE email=?').get(details.email), 409, 'Email đã được đăng ký.');
    const user = { id: randomUUID(), email: details.email, name: details.fullName, phone: details.phone, role: 'customer' };
    db.prepare('INSERT INTO users(id,email,name,phone,password_hash,role) VALUES(?,?,?,?,?,?)')
      .run(user.id, user.email, user.name, user.phone, hash, user.role);
    audit(user.id, 'account.registered', user.id);
    return user;
  });
}

async function login(input) {
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(email(input.email));
  const matches = await correctPassword(input.password, user?.password_hash);
  requireRule(matches && user.active, 401, 'Email hoặc mật khẩu không chính xác.');
  return user;
}

async function createStaff({ role, fullName, email: address, password, onlyIfMissing = false }) {
  requireRule(staffRoles.includes(role), 400, 'Vai trò nhân viên không hợp lệ.');
  const normalized = email(address);
  const hash = await hashPassword(password);
  return transaction(() => {
    const previous = db.prepare('SELECT * FROM users WHERE email=?').get(normalized);
    if (previous && onlyIfMissing) return false;
    requireRule(!previous || previous.role === role, 409, 'Email đã được gán cho tài khoản khác.');
    if (previous) {
      db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hash, previous.id);
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(previous.id);
      audit(null, 'staff.credential_reset', previous.id);
    } else {
      const id = randomUUID();
      db.prepare('INSERT INTO users(id,email,name,password_hash,role) VALUES(?,?,?,?,?)')
        .run(id, normalized, fullName, hash, role);
      audit(null, 'staff.created', id, { role });
    }
    return true;
  });
}

module.exports = { identify, issue, login, logout, register, createStaff, sessionCookieName };
