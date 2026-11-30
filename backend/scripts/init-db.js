require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');
async function main() {
  if (!process.env.DATABASE_URL) throw new Error('Thiếu DATABASE_URL trong .env');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await pool.query(fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8'));
    const rooms = [
      ['The Signature Suite','suite','SIGNATURE SUITE',42,'1 giường King',2,2850000,'ĐƯỢC YÊU THÍCH','suite','Không gian suite rộng rãi với góc nhìn thành phố, phòng tắm đá tự nhiên và giường King cao cấp.',2],
      ['Garden Deluxe','deluxe','DELUXE ROOM',32,'1 giường Queen',2,1950000,'HƯỚNG VƯỜN','deluxe','Căn phòng đón ánh sáng tự nhiên, mở ra khu vườn yên tĩnh giữa lòng thành phố.',4],
      ['The Essential','standard','SUPERIOR ROOM',25,'1 giường Queen',2,1250000,'TỐI GIẢN','standard','Thiết kế tinh giản, tiện nghi đầy đủ, phù hợp cho chuyến đi ngắn ngày.',6]
    ];
    for (const room of rooms) await pool.query(`INSERT INTO rooms(name,room_type,label,size_m2,bed_description,capacity,price_per_night,badge,scene,description,total_units) SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11 WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE name=$1)`, room);
    console.log('Đã khởi tạo cấu trúc và dữ liệu phòng mẫu.');
  } finally { await pool.end(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
