const API = '/api';
let rooms = [];
let pendingRoom = null;
const money = n => new Intl.NumberFormat('vi-VN').format(n) + ' ₫';
const grid = document.querySelector('#roomGrid');
const modal = document.querySelector('#modalBackdrop');
const modalContent = document.querySelector('#modalContent');
const savedUser = () => { try { return JSON.parse(localStorage.getItem('maisonAnUser')); } catch { return null; } };
const token = () => localStorage.getItem('maisonAnToken');
async function api(path, options={}) {
  const headers = { 'Content-Type':'application/json', ...(options.headers||{}) };
  if (token()) headers.Authorization = `Bearer ${token()}`;
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const data = await response.json().catch(()=>({error:'Máy chủ trả về dữ liệu không hợp lệ.'}));
  if (!response.ok) { const error = new Error(data.error || 'Không thể thực hiện yêu cầu.'); error.status=response.status; throw error; }
  return data;
}
function renderRooms(list=rooms) {
  grid.innerHTML = list.length ? list.map(room=>`<article class="room-card"><div class="room-image"><div class="room-scene scene-${room.scene}"><div class="scene-bed"></div><div class="scene-floor"></div></div><span class="badge">${room.badge}</span><button class="favorite" aria-label="Yêu thích phòng" data-fav="${room.id}">♡</button></div><div class="room-info"><span class="room-type">${room.label}</span><h3>${room.name}</h3><div class="room-meta"><span>⌂ ${room.size}</span><span>♧ ${room.beds}</span><span>♙ ${room.capacity} khách</span></div><div class="room-bottom"><div class="room-price">${money(room.price)} <small>/ đêm</small></div><button class="detail-button" data-room="${room.id}">Chi tiết <span>→</span></button></div></div></article>`).join('') : '<p>Không có phòng phù hợp hoặc chưa kết nối được máy chủ.</p>';
  document.querySelector('#roomCount').textContent = `${String(list.length).padStart(2,'0')} căn phòng`;
}
function openModal(html) { modalContent.innerHTML=html; modal.classList.add('open'); document.body.style.overflow='hidden'; }
function closeModal() { modal.classList.remove('open'); document.body.style.overflow=''; }
function showToast(message) { const toast=document.querySelector('#toast'); toast.textContent=message; toast.classList.add('show'); setTimeout(()=>toast.classList.remove('show'),3200); }
function roomDates() { return {in:document.querySelector('#checkin').value,out:document.querySelector('#checkout').value,guests:Number(document.querySelector('#guests').value)}; }
function dateNights() { const d=roomDates(); return Math.round((Date.parse(`${d.out}T00:00:00`)-Date.parse(`${d.in}T00:00:00`))/86400000); }
function updateLoginButton() { const user=savedUser(); document.querySelector('#loginBtn').textContent=user ? user.fullName.split(' ')[0] : 'Đăng nhập'; document.querySelector('#loginBtn').title=user ? `${user.fullName} · nhấn để xem tài khoản` : 'Đăng nhập'; }
async function loadRooms(withDates=false) {
  const d=roomDates(); const params=new URLSearchParams({guests:String(d.guests)});
  if(withDates){params.set('checkIn',d.in);params.set('checkOut',d.out)}
  try { const result=await api(`/rooms?${params}`); rooms=result.rooms; applyFilters(); }
  catch(error) { rooms=[]; renderRooms(); showToast(error.message.includes('Failed to fetch')?'Không kết nối được backend. Hãy chạy máy chủ tại http://localhost:3000.':error.message); }
}
function applyFilters() {
  const type=document.querySelector('#typeFilter').value, price=document.querySelector('#priceFilter').value;
  renderRooms(rooms.filter(r=>(type==='all'||r.type===type)&&(price==='all'||(price==='2'?r.price<3000000:r.price>=3000000))));
}
function loginForm() {
  openModal(`<span class="tiny-label">CHÀO MỪNG TRỞ LẠI</span><h3>Đăng nhập</h3><p>Đăng nhập để quản lý đặt phòng và thông tin cá nhân.</p><form class="modal-form" id="loginForm"><input name="email" type="email" required placeholder="Email" autocomplete="email"/><input name="password" type="password" required placeholder="Mật khẩu" autocomplete="current-password"/><button class="primary-btn">Đăng nhập</button><button type="button" class="detail-button" id="registerBtn">Chưa có tài khoản? Tạo tài khoản →</button></form>`);
}
function registerForm() {
  openModal(`<span class="tiny-label">TÀI KHOẢN KHÁCH HÀNG</span><h3>Tạo tài khoản</h3><p>Thông tin của bạn được dùng để quản lý đặt phòng và hỗ trợ lưu trú.</p><form class="modal-form" id="registerForm"><input name="fullName" required placeholder="Họ và tên" autocomplete="name"/><input name="email" type="email" required placeholder="Email" autocomplete="email"/><input name="phone" required placeholder="Số điện thoại" autocomplete="tel"/><input name="password" type="password" minlength="8" required placeholder="Mật khẩu (ít nhất 8 ký tự)" autocomplete="new-password"/><button class="primary-btn">Tạo tài khoản</button><button type="button" class="detail-button" id="loginLink">Đã có tài khoản? Đăng nhập →</button></form>`);
}
function bookingForm(room) {
  const d=roomDates(), nights=dateNights(), total=room.price*nights;
  openModal(`<span class="tiny-label">YÊU CẦU ĐẶT PHÒNG</span><h3>${room.name}</h3><p>${room.description}</p><div class="summary-box">Nhận phòng: <b>${d.in}</b><br/>Trả phòng: <b>${d.out}</b> · ${nights} đêm<br/>Số khách: <b>${d.guests}</b><br/>Tạm tính: <b>${money(total)}</b><br/><small>Nhân viên cần xác nhận yêu cầu. Sau khi xác nhận, bạn có 24 giờ để thanh toán tiền cọc.</small></div><form class="modal-form" id="bookingForm"><input name="customerNote" placeholder="Ghi chú cho khách sạn (không bắt buộc)"/><button class="primary-btn">Gửi yêu cầu đặt phòng</button></form>`);
}
async function searchRooms() {
  const d=roomDates();
  if(!d.in||!d.out||new Date(d.out)<=new Date(d.in)){showToast('Vui lòng chọn ngày trả phòng sau ngày nhận phòng.');return}
  await loadRooms(true); document.querySelector('#rooms').scrollIntoView({behavior:'smooth'});
  if(rooms.length)showToast(`Đã tìm thấy ${rooms.length} loại phòng phù hợp cho ${dateNights()} đêm.`);
}
grid.addEventListener('click',e=>{
  const detail=e.target.closest('[data-room]'), fav=e.target.closest('[data-fav]');
  if(detail){const room=rooms.find(r=>r.id===Number(detail.dataset.room));if(!room)return;openModal(`<span class="tiny-label">${room.label}</span><h3>${room.name}</h3><p>${room.description}</p><div class="summary-box">Diện tích: <b>${room.size}</b><br/>Giường: <b>${room.beds}</b><br/>Sức chứa: <b>${room.capacity} khách</b><br/>Giá: <b>${money(room.price)}/đêm</b></div><button class="primary-btn" id="bookNow">Chọn phòng này</button>`);document.querySelector('#bookNow').onclick=()=>{if(!token()){pendingRoom=room;closeModal();loginForm();showToast('Đăng nhập hoặc tạo tài khoản để gửi yêu cầu đặt phòng.');return}bookingForm(room)}}
  if(fav){fav.textContent=fav.textContent==='♡'?'♥':'♡';showToast(fav.textContent==='♥'?'Đã thêm phòng vào danh sách yêu thích':'Đã bỏ khỏi danh sách yêu thích')}
});
document.querySelector('#searchBtn').addEventListener('click',searchRooms);
document.querySelector('#filterBtn').onclick=()=>document.querySelector('#filterPanel').classList.toggle('open');
document.querySelector('#applyFilter').onclick=applyFilters;
document.querySelector('#showAll').onclick=e=>{e.preventDefault();document.querySelector('#typeFilter').value='all';document.querySelector('#priceFilter').value='all';loadRooms(false)};
document.querySelector('#loginBtn').onclick=async()=>{if(!savedUser()){loginForm();return}openModal(`<span class="tiny-label">TÀI KHOẢN CỦA BẠN</span><h3>${savedUser().fullName}</h3><p>${savedUser().email}</p><div id="myBookings" class="summary-box">Đang tải đặt phòng...</div><button class="primary-btn" id="logoutBtn">Đăng xuất</button>`);try{const result=await api('/bookings/mine');const box=document.querySelector('#myBookings');if(box)box.innerHTML=result.bookings.length?result.bookings.map(b=>`<b>${b.code}</b> · ${b.room}<br/>${b.checkIn} → ${b.checkOut}<br/>Trạng thái: ${b.status}<br/>Tổng tiền: ${money(b.total)}<hr/>`).join(''):'Bạn chưa có đặt phòng nào.'}catch(error){showToast(error.message)}};
document.querySelector('#closeModal').onclick=closeModal;
modal.addEventListener('click',e=>{if(e.target===modal)closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
document.querySelector('#menuBtn').onclick=()=>document.querySelector('.main-nav').classList.toggle('open');
modalContent.addEventListener('click',e=>{if(e.target.id==='registerBtn')registerForm();if(e.target.id==='loginLink')loginForm();if(e.target.id==='logoutBtn'){localStorage.removeItem('maisonAnToken');localStorage.removeItem('maisonAnUser');updateLoginButton();closeModal();showToast('Bạn đã đăng xuất.')}});
modalContent.addEventListener('submit',async e=>{
  e.preventDefault();const form=e.target;
  try{
    if(form.id==='loginForm'){const data=Object.fromEntries(new FormData(form));const result=await api('/auth/login',{method:'POST',body:JSON.stringify(data)});localStorage.setItem('maisonAnToken',result.token);localStorage.setItem('maisonAnUser',JSON.stringify(result.user));updateLoginButton();closeModal();showToast(`Xin chào ${result.user.fullName}!`);if(pendingRoom){const room=pendingRoom;pendingRoom=null;bookingForm(room)}return}
    if(form.id==='registerForm'){const data=Object.fromEntries(new FormData(form));const result=await api('/auth/register',{method:'POST',body:JSON.stringify(data)});localStorage.setItem('maisonAnToken',result.token);localStorage.setItem('maisonAnUser',JSON.stringify(result.user));updateLoginButton();closeModal();showToast('Tạo tài khoản thành công.');if(pendingRoom){const room=pendingRoom;pendingRoom=null;bookingForm(room)}return}
    if(form.id==='bookingForm'){const d=roomDates(),room=pendingRoom||rooms.find(r=>r.id===Number(document.querySelector('#bookNow')?.dataset?.room));const activeRoom=room||window.selectedBookingRoom;if(!activeRoom)throw new Error('Vui lòng chọn lại loại phòng.');const result=await api('/bookings',{method:'POST',body:JSON.stringify({roomId:activeRoom.id,checkIn:d.in,checkOut:d.out,guestCount:d.guests,customerNote:new FormData(form).get('customerNote')})});closeModal();window.selectedBookingRoom=null;showToast(`Đã gửi yêu cầu ${result.booking.code}. Nhân viên sẽ xác nhận.`);return}
  }catch(error){if(error.status===401){closeModal();loginForm();showToast('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.')}else showToast(error.message)}
});
// Ghi nhớ phòng đã chọn xuyên suốt modal chi tiết và biểu mẫu đặt phòng.
const originalBookingForm=bookingForm;
bookingForm=function(room){window.selectedBookingRoom=room;originalBookingForm(room)};
updateLoginButton();loadRooms(false);
