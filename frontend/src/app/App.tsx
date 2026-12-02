import { useCallback, useEffect, useRef, useState } from 'react';
import { CustomerHome } from '../pages/CustomerHome';
import { StaffConsole } from '../pages/StaffConsole';
import { AuthDialog } from '../components/AuthDialog';
import { AccountMenu } from '../components/AccountMenu';
import { HotelBrand } from '../components/HotelBrand';
import { MyBookingsDialog } from '../components/MyBookingsDialog';
import { BookingNotifications } from '../components/BookingNotifications';
import { StayPage, stayPaths, stayPageTitles, type StayNavigation, type StayPagePath } from '../components/StayInformation';
import { Icon } from '../components/Icon';
import { useAuth } from '../hooks/useAuth';
import { bookingService } from '../services/bookingService';
import type { SessionUser } from '../api/authApi';
import type { BookingNotice } from '../types/domain';

const staffLabels = { receptionist: 'Lễ tân', manager: 'Quản lý' };

function currentStayPage(): StayPagePath | null {
  const path = window.location.pathname.replace(/\/$/, '');
  return path === stayPaths.reception || path === stayPaths.policy ? path : null;
}

export function App() {
  const auth = useAuth();
  const { user } = auth;
  const [stayPage, setStayPage] = useState(currentStayPage);
  const previousStayPage = useRef<StayPagePath | null>(null);
  const [showStaff, setShowStaff] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [bookingsOpen, setBookingsOpen] = useState<{ id?: string; resume?: boolean } | null>(null);
  const [availabilityRevision, setAvailabilityRevision] = useState(0);
  const [noticeBooking, setNoticeBooking] = useState<{ id: string } | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState('');
  const [apiStatus, setApiStatus] = useState<'loading' | 'online' | 'sandbox' | 'offline'>('loading');
  const loginButton = useRef<HTMLButtonElement>(null);
  const toastTimer = useRef<number>(undefined);
  const guest = user?.role === 'customer' ? user : null;
  const staffRole = user && user.role !== 'customer' ? user.role : null;
  const inStaff = showStaff && staffRole !== null;

  useEffect(() => {
    const onHistoryChange = () => setStayPage(currentStayPage());
    window.addEventListener('popstate', onHistoryChange);
    return () => window.removeEventListener('popstate', onHistoryChange);
  }, []);

  useEffect(() => {
    const previousPage = previousStayPage.current;
    previousStayPage.current = stayPage;
    document.title = stayPage ? `${stayPageTitles[stayPage]} | AN Hotel` : 'AN — Khách sạn & Lưu trú';
    if (!stayPage && !previousPage) return;
    const frame = requestAnimationFrame(() => {
      if (stayPage) {
        window.scrollTo({ top: 0, behavior: 'instant' });
        document.getElementById('stay-page-title')?.focus({ preventScroll: true });
      } else {
        const anchor = window.location.hash.slice(1) || 'experience';
        document.getElementById(anchor)?.scrollIntoView({ behavior: 'instant' });
        if (anchor === 'experience') document.getElementById('stay-title')?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [stayPage]);

  const navigateStay: StayNavigation = event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    window.history.pushState(null, '', event.currentTarget.href);
    setShowStaff(false);
    setMobileMenu(false);
    setStayPage(currentStayPage());
  };

  useEffect(() => {
    let active = true;
    bookingService.health().then(info => { if (active) setApiStatus(info.sandboxPayments ? 'sandbox' : 'online'); })
      .catch(() => { if (active) setApiStatus('offline'); });
    return () => { active = false; };
  }, []);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 4000);
  }, []);
  const refreshAvailability = useCallback(() => setAvailabilityRevision(current => current + 1), []);

  function needAuth() {
    if (staffRole) { notify('Vui lòng sử dụng tài khoản khách để đặt phòng trực tuyến.'); return; }
    auth.clearError();
    setAuthOpen(true);
  }

  function completeAuth(account: SessionUser) {
    setAuthOpen(false);
    setShowStaff(account.role !== 'customer');
    setMobileMenu(false);
    if (account.role !== 'customer') window.scrollTo({ top: 0, behavior: 'instant' });
    notify(`Xin chào, ${account.fullName}.`);
  }

  function openNotice(notice: BookingNotice) {
    if (notice.kind === 'BOOKING_REVIEW' || notice.kind === 'SERVICE_REQUEST') {
      setNoticeBooking({ id: notice.bookingId });
      setShowStaff(true);
    } else {
      setBookingsOpen({ id: notice.bookingId });
    }
  }

  async function signOut(switchAccount = false) {
    setSigningOut(true);
    try {
      await auth.logout();
      setShowStaff(false);
      setBookingsOpen(null);
      setNoticeBooking(null);
      setMobileMenu(false);
      auth.clearError();
      setAuthOpen(switchAccount);
      notify('Bạn đã đăng xuất.');
      if (!switchAccount) requestAnimationFrame(() => loginButton.current?.focus({ preventScroll: true }));
    } catch {
      notify('Không kết thúc được phiên. Vui lòng thử lại khi kết nối máy chủ.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div id="top" className={inStaff ? 'app-shell staff-mode' : 'app-shell'}>
      <div hidden={stayPage !== null}>
      <header className="public-topbar">
        <HotelBrand onClick={() => { setShowStaff(false); setMobileMenu(false); }} />
        {inStaff && staffRole ? (
          <div className="active-role-label"><span className="role-live-dot" />{staffLabels[staffRole]}</div>
        ) : (
          <nav className={`public-nav ${mobileMenu ? 'open' : ''}`}>
            <a href="#rooms" onClick={() => setMobileMenu(false)}>Phòng nghỉ</a>
            <a href="#experience" onClick={() => setMobileMenu(false)}>Thông tin lưu trú</a>
            <a href={stayPaths.reception} onClick={navigateStay}>Liên hệ</a>
          </nav>
        )}
        <div className="topbar-actions">
          {!user && <a className="an-header-reserve" href="#booking-search">Đặt phòng</a>}
          {guest && <button className="topbar-booking" onClick={() => setBookingsOpen({})}><Icon name="bag" size={16} /><span>Đặt phòng của tôi</span></button>}
          {staffRole && <button className="role-switch" aria-label={inStaff ? 'Trang khách' : 'Vận hành'} onClick={() => {
            setShowStaff(!inStaff);
            setMobileMenu(false);
            window.scrollTo({ top: 0 });
          }}><Icon name="grid" size={15} /><span>{inStaff ? 'Trang khách' : 'Vận hành'}</span></button>}
          {user && user.role !== 'manager' && <BookingNotifications key={user.id} onSelect={openNotice} />}
          {user ? (
            <AccountMenu user={user} signingOut={signingOut} onOpen={() => setMobileMenu(false)}
              onBookings={guest ? () => setBookingsOpen({}) : undefined}
              onSwitchAccount={guest ? () => void signOut(true) : undefined} onLogout={() => void signOut()} />
          ) : (
            <button type="button" className="login-top-button" disabled={auth.checking} aria-label="Đăng nhập" ref={loginButton} onClick={needAuth}>
              <Icon name="user" size={16} /><span>Đăng nhập</span>
            </button>
          )}
          {!inStaff && <button className="mobile-menu-button" aria-label="Menu" aria-expanded={mobileMenu} onClick={() => setMobileMenu(!mobileMenu)}><Icon name="menu" /></button>}
        </div>
      </header>
      {inStaff && staffRole ? <StaffConsole role={staffRole} onToast={notify} noticeBooking={noticeBooking} sandboxPayments={apiStatus === 'sandbox'} /> :
        <CustomerHome user={guest} onNeedAuth={needAuth} onToast={notify} sandboxPayments={apiStatus === 'sandbox'}
          availabilityRevision={availabilityRevision} onResumeHold={id => setBookingsOpen({ id, resume: true })} onStayNavigate={navigateStay} />}
      </div>
      {stayPage && <StayPage key={stayPage} page={stayPage} onNavigate={navigateStay} />}
      {authOpen && <AuthDialog auth={auth} onClose={() => setAuthOpen(false)} onDone={completeAuth} />}
      {bookingsOpen && guest && <MyBookingsDialog key={bookingsOpen.id ?? guest.id} user={guest} focusId={bookingsOpen.id}
        resume={bookingsOpen.resume} onUpdateAvailability={refreshAvailability}
        onClose={() => setBookingsOpen(null)} onToast={notify} sandboxPayments={apiStatus === 'sandbox'} />}
      {toast && <div role="status" className="toast-message"><Icon name="sparkle" size={16} />{toast}<button onClick={() => setToast('')} aria-label="Đóng"><Icon name="close" size={14} /></button></div>}
      {apiStatus !== 'loading' && <div className="demo-pill">{apiStatus === 'sandbox' ? 'THANH TOÁN THỬ' : apiStatus === 'online' ? 'ĐÃ KẾT NỐI API' : 'API CHƯA KẾT NỐI'}<span /></div>}
    </div>
  );
}
