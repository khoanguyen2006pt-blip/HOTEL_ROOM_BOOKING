import { useCallback, useRef, useState } from 'react';
import { CustomerHome } from '../pages/CustomerHome';
import { StaffConsole } from '../pages/StaffConsole';
import { AuthDialog } from '../components/AuthDialog';
import { AccountMenu } from '../components/AccountMenu';
import { HotelBrand } from '../components/HotelBrand';
import { MyBookingsDialog } from '../components/MyBookingsDialog';
import { Icon } from '../components/Icon';
import { useAuth } from '../hooks/useAuth';
import { bookingService } from '../services/bookingService';
import type { Role } from '../types/domain';
import type { SessionUser } from '../api/authApi';

const roleOptions:{role:Role;label:string;sub:string;icon:Parameters<typeof Icon>[0]['name']}[]=[
  {role:'receptionist',label:'Lễ tân',sub:'Đặt phòng · lưu trú · quyết toán',icon:'key'},
  {role:'housekeeping',label:'Buồng phòng',sub:'Vệ sinh · kiểm tra · dịch vụ',icon:'clean'},
  {role:'manager',label:'Quản trị / Quản lý',sub:'Danh mục · tài khoản · nhật ký',icon:'settings'},
];
export function App(){
  const {user,logout}=useAuth();
  const loginButton = useRef<HTMLButtonElement>(null);
  const [session,setSession]=useState<SessionUser|null>(user),[mode,setMode]=useState<Role|'customer'>('customer'),[authOpen,setAuthOpen]=useState(false),[bookingsOpen,setBookingsOpen]=useState(false),[roleMenu,setRoleMenu]=useState(false),[mobileMenu,setMobileMenu]=useState(false),[toast,setToast]=useState('');
  const notify=useCallback((message:string)=>{setToast(message);window.setTimeout(()=>setToast(''),3400)},[]);
  const enter=(role:Role)=>{setMode(role);setRoleMenu(false);setMobileMenu(false);window.scrollTo({top:0,behavior:'smooth'})};
  const completeAuth=(next:SessionUser)=>{setSession(next);setAuthOpen(false);notify(`Xin chào, ${next.fullName}.`)};
  const doLogout = () => {
    logout();
    setSession(null);
    setBookingsOpen(false);
    setAuthOpen(false);
    setRoleMenu(false);
    setMobileMenu(false);
    setMode('customer');
    notify('Bạn đã đăng xuất.');
    requestAnimationFrame(() => loginButton.current?.focus({ preventScroll: true }));
  };
  return <div id="top" className={mode==='customer'?'app-shell':'app-shell staff-mode'}>
    <header className="public-topbar"><HotelBrand onClick={() => setMode('customer')} />
      {mode==='customer'?<nav className={`public-nav ${mobileMenu?'open':''}`}><a href="#rooms" onClick={()=>setMobileMenu(false)}>Phòng nghỉ</a><a href="#experience" onClick={()=>setMobileMenu(false)}>Thông tin lưu trú</a><a href="#footer" onClick={()=>setMobileMenu(false)}>Liên hệ</a></nav>:<div className="active-role-label"><span className="role-live-dot"/>{roleOptions.find(x=>x.role===mode)?.label} · KHÔNG GIAN DEMO</div>}
      <div className="topbar-actions"><button className="language-control">VI <span>⌄</span></button>{mode==='customer'&&<button className="topbar-booking" onClick={()=>session?setBookingsOpen(true):setAuthOpen(true)}><Icon name="bag" size={16}/><span>Đặt phòng</span></button>}
        {session ? (
          <AccountMenu
            user={session}
            onOpen={() => setRoleMenu(false)}
            onBookings={mode === 'customer' ? () => setBookingsOpen(true) : undefined}
            onLogout={doLogout}
          />
        ) : (
          <button type="button" className="login-top-button" aria-label="Đăng nhập" ref={loginButton} onClick={() => setAuthOpen(true)}>
            <Icon name="user" size={16} /><span>Đăng nhập</span>
          </button>
        )}
        <div className="role-switch-wrap"><button className={`role-switch ${roleMenu?'active':''}`} onClick={()=>setRoleMenu(!roleMenu)}><Icon name="grid" size={15}/><span>{mode==='customer'?'Vận hành':'Đổi vai trò'}</span><Icon name="chevron" size={14}/></button>{roleMenu&&<div className="role-popover"><div className="role-popover-title">XEM GIAO DIỆN THEO VAI TRÒ</div><button className={mode==='customer'?'selected':''} onClick={()=>{setMode('customer');setRoleMenu(false)}}><span className="role-menu-icon"><Icon name="user"/></span><span><b>Khách hàng</b><small>Tra cứu và đặt phòng trực tuyến</small></span>{mode==='customer'&&<Icon name="check" size={16}/>}</button>{roleOptions.map(item=><button key={item.role} className={mode===item.role?'selected':''} onClick={()=>enter(item.role)}><span className="role-menu-icon"><Icon name={item.icon}/></span><span><b>{item.label}</b><small>{item.sub}</small></span>{mode===item.role&&<Icon name="check" size={16}/>}</button>)}<p>Chuyển vai trò ở đây chỉ để xem trước giao diện.</p></div>}</div><button className="mobile-menu-button" aria-label="Menu" onClick={()=>setMobileMenu(!mobileMenu)}><Icon name="menu"/></button></div>
    </header>
    {mode==='customer'?<CustomerHome user={session} onNeedAuth={()=>setAuthOpen(true)} onToast={notify}/>:<StaffConsole role={mode} onToast={notify}/>}
    {authOpen&&<AuthDialog onClose={()=>setAuthOpen(false)} onDone={completeAuth}/>}
    {bookingsOpen&&session&&<MyBookingsDialog user={session} onClose={()=>setBookingsOpen(false)} onToast={notify}/>}
    {toast&&<div role="status" className="toast-message"><Icon name="sparkle" size={16}/>{toast}<button onClick={()=>setToast('')} aria-label="Đóng"><Icon name="close" size={14}/></button></div>}
    <button className="demo-pill" onClick={()=>notify(bookingService.isMockMode?'Chế độ demo: dữ liệu minh họa, thao tác lưu cục bộ.':'Đang kết nối API backend.')}>{bookingService.isMockMode?'DEMO MODE':'API CONNECTED'}<span/></button>
  </div>
}
