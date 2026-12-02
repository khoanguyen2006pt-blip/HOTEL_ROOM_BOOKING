require('dotenv').config();
const express=require('express');
const cors=require('cors');
const helmet=require('helmet');
const rateLimit=require('express-rate-limit');
const bcrypt=require('bcryptjs');
const jwt=require('jsonwebtoken');
const path=require('node:path');
const crypto=require('node:crypto');
const {Pool}=require('pg');
if(!process.env.DATABASE_URL||!process.env.JWT_SECRET||process.env.JWT_SECRET.length<32){console.error('Cần cấu hình DATABASE_URL và JWT_SECRET (tối thiểu 32 ký tự) trong backend/.env');process.exit(1)}
const app=express(),pool=new Pool({connectionString:process.env.DATABASE_URL}),PORT=Number(process.env.PORT||3000);
const frontendOrigin=process.env.FRONTEND_ORIGIN||`http://localhost:${PORT}`;
app.use(helmet({contentSecurityPolicy:false}));app.use(cors({origin:frontendOrigin}));app.use(express.json({limit:'20kb'}));
app.use('/api/auth',rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:true,legacyHeaders:false}));
app.use(express.static(path.join(__dirname,'..','frontend-demo')));
const asyncRoute=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
function requireAuth(req,res,next){const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');try{req.user=jwt.verify(token,process.env.JWT_SECRET);next()}catch{res.status(401).json({error:'Vui lòng đăng nhập để tiếp tục.'})}}
const allowRoles=(...roles)=>(req,res,next)=>roles.includes(req.user.role)?next():res.status(403).json({error:'Bạn không có quyền thực hiện thao tác này.'});
const emailOk=v=>typeof v==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const asRoom=r=>({id:Number(r.id),name:r.name,type:r.room_type,label:r.label,size:`${Number(r.size_m2)} m²`,beds:r.bed_description,capacity:Number(r.capacity),price:Number(r.price_per_night),badge:r.badge,scene:r.scene,description:r.description});
app.get('/api/health',asyncRoute(async(_req,res)=>{await pool.query('SELECT 1');res.json({status:'ok'})}));
app.post('/api/auth/register',asyncRoute(async(req,res)=>{
  const {fullName,email,phone,password}=req.body||{};
  if(!fullName||String(fullName).trim().length<2||!emailOk(email)||!phone||String(password||'').length<8)return res.status(400).json({error:'Vui lòng nhập họ tên, email hợp lệ, số điện thoại và mật khẩu tối thiểu 8 ký tự.'});
  const passwordHash=await bcrypt.hash(password,12);
  try{const result=await pool.query('INSERT INTO users(full_name,email,phone,password_hash) VALUES($1,$2,$3,$4) RETURNING id,full_name,email,phone,role',[String(fullName).trim(),email.toLowerCase(),String(phone).trim(),passwordHash]);const u=result.rows[0];const token=jwt.sign({sub:u.id,role:u.role,name:u.full_name},process.env.JWT_SECRET,{expiresIn:'12h'});res.status(201).json({token,user:{id:Number(u.id),fullName:u.full_name,email:u.email,phone:u.phone,role:u.role}})}catch(e){if(e.code==='23505')return res.status(409).json({error:'Email này đã được đăng ký.'});throw e}
}));
app.post('/api/auth/login',asyncRoute(async(req,res)=>{const {email,password}=req.body||{};if(!emailOk(email)||!password)return res.status(400).json({error:'Email hoặc mật khẩu không hợp lệ.'});const r=await pool.query('SELECT id,full_name,email,phone,password_hash,role FROM users WHERE email=$1',[email.toLowerCase()]);const u=r.rows[0];if(!u||!(await bcrypt.compare(password,u.password_hash)))return res.status(401).json({error:'Email hoặc mật khẩu không chính xác.'});const token=jwt.sign({sub:u.id,role:u.role,name:u.full_name},process.env.JWT_SECRET,{expiresIn:'12h'});res.json({token,user:{id:Number(u.id),fullName:u.full_name,email:u.email,phone:u.phone,role:u.role}})}));
app.get('/api/rooms',asyncRoute(async(req,res)=>{
  const {checkIn,checkOut,guests='1'}=req.query,count=Number(guests);if(!Number.isInteger(count)||count<1||count>20)return res.status(400).json({error:'Số khách không hợp lệ.'});
  let sql='SELECT r.* FROM rooms r WHERE r.active=TRUE AND r.capacity >= $1',args=[count];
  if(checkIn||checkOut){if(!/^\d{4}-\d{2}-\d{2}$/.test(checkIn||'')||!/^\d{4}-\d{2}-\d{2}$/.test(checkOut||'')||checkOut<=checkIn)return res.status(400).json({error:'Ngày nhận/trả phòng không hợp lệ.'});args.push(checkIn,checkOut);sql+=` AND (SELECT COUNT(*) FROM bookings b WHERE b.room_id=r.id AND b.status IN ('awaiting_payment','confirmed','checked_in') AND b.check_in < $3::date AND b.check_out > $2::date AND (b.status <> 'awaiting_payment' OR b.payment_deadline > NOW())) < r.total_units`}
  const result=await pool.query(`${sql} ORDER BY r.price_per_night`,args);res.json({rooms:result.rows.map(asRoom)});
}));
app.post('/api/bookings',requireAuth,asyncRoute(async(req,res)=>{
  const {roomId,checkIn,checkOut,guestCount,customerNote=''}=req.body||{},guests=Number(guestCount);
  if(!Number.isInteger(Number(roomId))||!/^\d{4}-\d{2}-\d{2}$/.test(checkIn||'')||!/^\d{4}-\d{2}-\d{2}$/.test(checkOut||'')||checkOut<=checkIn||!Number.isInteger(guests)||guests<1)return res.status(400).json({error:'Thông tin ngày ở, phòng hoặc số khách không hợp lệ.'});
  const client=await pool.connect();try{await client.query('BEGIN');const found=await client.query('SELECT * FROM rooms WHERE id=$1 AND active=TRUE FOR UPDATE',[roomId]);const room=found.rows[0];if(!room||guests>room.capacity){await client.query('ROLLBACK');return res.status(400).json({error:'Phòng không tồn tại hoặc không đủ sức chứa.'})}
    const overlap=await client.query(`SELECT COUNT(*)::int AS used FROM bookings WHERE room_id=$1 AND status IN ('awaiting_payment','confirmed','checked_in') AND check_in < $3::date AND check_out > $2::date AND (status <> 'awaiting_payment' OR payment_deadline > NOW())`,[roomId,checkIn,checkOut]);if(overlap.rows[0].used>=room.total_units){await client.query('ROLLBACK');return res.status(409).json({error:'Phòng vừa hết chỗ trong khoảng ngày đã chọn.'})}
    const nights=Math.round((Date.parse(`${checkOut}T00:00:00Z`)-Date.parse(`${checkIn}T00:00:00Z`))/86400000),total=Number(room.price_per_night)*nights,code=`MA${Date.now().toString().slice(-8)}${crypto.randomInt(10,99)}`;
    const created=await client.query(`INSERT INTO bookings(booking_code,customer_id,room_id,check_in,check_out,guest_count,total_amount,deposit_amount,customer_note) VALUES($1,$2,$3,$4,$5,$6,$7,$7,$8) RETURNING id,booking_code,status,total_amount,created_at`,[code,req.user.sub,roomId,checkIn,checkOut,guests,total,String(customerNote).slice(0,1000)]);
    await client.query('INSERT INTO audit_logs(actor_id,action,entity_type,entity_id) VALUES($1,$2,$3,$4)',[req.user.sub,'booking.requested','booking',created.rows[0].id]);await client.query('COMMIT');const b=created.rows[0];res.status(201).json({booking:{id:Number(b.id),code:b.booking_code,status:b.status,total:Number(b.total_amount),nights,createdAt:b.created_at,message:'Yêu cầu đã gửi. Nhân viên cần xác nhận trước khi bạn thanh toán đặt cọc.'}})
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
}));
app.get('/api/bookings/mine',requireAuth,asyncRoute(async(req,res)=>{const r=await pool.query(`SELECT b.id,b.booking_code,b.check_in,b.check_out,b.guest_count,b.total_amount,b.deposit_amount,b.status,b.confirmed_at,b.payment_deadline,b.created_at,r.name AS room_name FROM bookings b JOIN rooms r ON r.id=b.room_id WHERE b.customer_id=$1 ORDER BY b.created_at DESC`,[req.user.sub]);res.json({bookings:r.rows.map(b=>({id:Number(b.id),code:b.booking_code,room:b.room_name,checkIn:b.check_in,checkOut:b.check_out,guestCount:b.guest_count,total:Number(b.total_amount),deposit:Number(b.deposit_amount),status:b.status,confirmedAt:b.confirmed_at,paymentDeadline:b.payment_deadline,createdAt:b.created_at}))})}));
app.post('/api/bookings/:id/cancel',requireAuth,asyncRoute(async(req,res)=>{const c=await pool.connect();try{await c.query('BEGIN');const f=await c.query('SELECT * FROM bookings WHERE id=$1 AND customer_id=$2 FOR UPDATE',[req.params.id,req.user.sub]);const b=f.rows[0];if(!b){await c.query('ROLLBACK');return res.status(404).json({error:'Không tìm thấy đặt phòng.'})}if(!['requested','awaiting_payment','confirmed'].includes(b.status)){await c.query('ROLLBACK');return res.status(409).json({error:'Trạng thái đặt phòng hiện tại không thể hủy.'})}let refund=0;if(b.status==='confirmed'||b.status==='awaiting_payment'){const hours=(Date.now()-new Date(b.confirmed_at).getTime())/3600000;refund=hours<=24?100:hours<=48?50:0}const changed=await c.query(`UPDATE bookings SET status='cancelled',cancelled_at=NOW(),refund_percent=$2 WHERE id=$1 RETURNING booking_code,status,refund_percent`,[b.id,refund]);await c.query('INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,details) VALUES($1,$2,$3,$4,$5)',[req.user.sub,'booking.cancelled','booking',b.id,JSON.stringify({refundPercent:refund})]);await c.query('COMMIT');res.json({booking:{code:changed.rows[0].booking_code,status:changed.rows[0].status,refundPercent:Number(changed.rows[0].refund_percent)},message:'Đã ghi nhận yêu cầu hủy. Hoàn tiền (nếu có) cần được xử lý theo phương thức thanh toán.'})}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}));
app.get('/api/staff/bookings',requireAuth,allowRoles('admin','receptionist'),asyncRoute(async(_req,res)=>{const r=await pool.query(`SELECT b.id,b.booking_code,b.check_in,b.check_out,b.guest_count,b.total_amount,b.status,b.created_at,u.full_name,u.email,u.phone,r.name AS room_name FROM bookings b JOIN users u ON u.id=b.customer_id JOIN rooms r ON r.id=b.room_id ORDER BY b.created_at DESC LIMIT 200`);res.json({bookings:r.rows})}));
app.post('/api/staff/bookings/:id/confirm',requireAuth,allowRoles('admin','receptionist'),asyncRoute(async(req,res)=>{
  if (!/^\d+$/.test(req.params.id) || !Number.isSafeInteger(Number(req.params.id))) return res.status(400).json({error:'Mã đơn không hợp lệ.'});
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [room] } = await client.query(`SELECT r.id,r.total_units,r.active FROM rooms r
      JOIN bookings b ON b.room_id=r.id WHERE b.id=$1 FOR UPDATE OF r`, [req.params.id]);
    const { rows: [booking] } = await client.query("SELECT * FROM bookings WHERE id=$1 AND status='requested' FOR UPDATE", [req.params.id]);
    if (!room?.active || !booking) {
      await client.query('ROLLBACK');
      return res.status(409).json({error:'Yêu cầu không còn chờ xác nhận hoặc phòng đã ngừng hoạt động.'});
    }
    const { rows: [count] } = await client.query(`SELECT COUNT(*)::int AS used FROM bookings WHERE room_id=$1
      AND status IN ('awaiting_payment','confirmed','checked_in') AND check_in < $3::date AND check_out > $2::date
      AND (status <> 'awaiting_payment' OR payment_deadline > NOW())`, [room.id,booking.check_in,booking.check_out]);
    if (count.used >= room.total_units) {
      await client.query('ROLLBACK');
      return res.status(409).json({error:'Phòng vừa hết chỗ trong khoảng ngày đã chọn.'});
    }
    const { rows: [updated] } = await client.query(`UPDATE bookings SET status='awaiting_payment',confirmed_at=NOW(),
      payment_deadline=NOW()+INTERVAL '24 hours' WHERE id=$1 RETURNING *`, [booking.id]);
    await client.query('INSERT INTO audit_logs(actor_id,action,entity_type,entity_id) VALUES($1,$2,$3,$4)',
      [req.user.sub,'booking.confirmed','booking',booking.id]);
    await client.query('COMMIT');
    res.json({booking:{id:Number(updated.id),code:updated.booking_code,status:updated.status,confirmedAt:updated.confirmed_at,
      paymentDeadline:updated.payment_deadline,total:Number(updated.total_amount),deposit:Number(updated.deposit_amount)},
      message:'Đã xác nhận. Khách cần thanh toán trong 24 giờ.'});
  } catch (cause) {
    await client.query('ROLLBACK');
    throw cause;
  } finally { client.release(); }
}));
app.post('/api/payments/checkout',requireAuth,asyncRoute(async(req,res)=>{const r=await pool.query('SELECT id,status,deposit_amount,payment_deadline FROM bookings WHERE id=$1 AND customer_id=$2',[req.body?.bookingId,req.user.sub]);if(!r.rowCount)return res.status(404).json({error:'Không tìm thấy đặt phòng.'});if(r.rows[0].status!=='awaiting_payment'||new Date(r.rows[0].payment_deadline)<new Date())return res.status(409).json({error:'Đặt phòng chưa được xác nhận hoặc đã hết hạn thanh toán.'});res.status(501).json({error:'Chưa cấu hình cổng thanh toán. Cần đăng ký nhà cung cấp và xác minh webhook trước khi thu tiền thật.',depositAmount:Number(r.rows[0].deposit_amount)})}));
app.use('/api',(_req,res)=>res.status(404).json({error:'Không tìm thấy API.'}));app.use((error,_req,res,_next)=>{console.error(error);res.status(500).json({error:'Có lỗi máy chủ. Vui lòng thử lại sau.'})});
const server=app.listen(PORT,()=>console.log(`Maison An API đang chạy tại http://localhost:${PORT}`));async function shutdown(){server.close(async()=>{await pool.end();process.exit(0)})}process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
