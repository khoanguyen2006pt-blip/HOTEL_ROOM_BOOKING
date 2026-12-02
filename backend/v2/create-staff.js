const { resolve } = require('node:path');
const { randomBytes } = require('node:crypto');
require('dotenv').config({ path: resolve(__dirname, '..', '.env'), quiet: true });
const { createStaff } = require('./auth');
const { requiredText } = require('./rules');

async function main() {
  const [role, email, name] = process.argv.slice(2).filter(value => value !== '--demo');
  const fullName = requiredText(name, 100, 'Họ và tên');
  const password = randomBytes(18).toString('base64url');
  await createStaff({ role, email, fullName, password });
  console.log(`Tài khoản: ${email}\nMật khẩu cấp một lần: ${password}`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
