require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
async function main() {
  const [email,password,fullName='Quản trị viên',phone=''] = process.argv.slice(2);
  if (!process.env.DATABASE_URL) throw new Error('Thiếu DATABASE_URL trong .env');
  if (!email || !password || password.length < 12) throw new Error('Cách dùng: npm run admin:create -- email mat-khau-it-nhat-12-ky-tu "Tên" "SĐT"');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const hash=await bcrypt.hash(password,12);
    await pool.query(`INSERT INTO users(full_name,email,phone,password_hash,role) VALUES($1,$2,$3,$4,'admin') ON CONFLICT(email) DO UPDATE SET full_name=EXCLUDED.full_name,phone=EXCLUDED.phone,password_hash=EXCLUDED.password_hash,role='admin'`,[fullName,email.toLowerCase(),phone,hash]);
    console.log(`Đã tạo/cập nhật admin ${email.toLowerCase()}`);
  } finally { await pool.end(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
