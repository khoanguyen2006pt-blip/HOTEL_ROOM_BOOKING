import { useState, type FormEvent } from 'react';
import type { useAuth } from '../hooks/useAuth';
import type { SessionUser } from '../api/authApi';
import { Icon } from './Icon';

type Props = { auth: ReturnType<typeof useAuth>; onClose: () => void; onDone: (user: SessionUser) => void };

export function AuthDialog({ auth, onClose, onDone }: Props) {
  const [registering, setRegistering] = useState(false);
  const label = registering ? 'Tạo tài khoản' : 'Đăng nhập';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const credentials = { email: String(values.get('email')), password: String(values.get('password')) };
    try {
      const user = registering ? await auth.register({
        ...credentials, fullName: String(values.get('fullName')), phone: String(values.get('phone')),
      }) : await auth.login(credentials);
      onDone(user);
    } catch {
      // The form displays the service error.
    }
  }

  return (
    <div className="overlay auth-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !auth.busy) onClose(); }}>
      <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="authTitle">
        <button className="icon-only close-dialog" disabled={auth.busy} onClick={onClose} aria-label="Đóng"><Icon name="close" /></button>
        <div className="auth-aside"><span className="brand-monogram">A<span>N</span></span><span className="auth-aside-bottom">AN HOTEL · SAIGON</span></div>
        <div className="auth-main">
          <h2 id="authTitle">{label}</h2>
          <p className="auth-copy">{registering ? 'Tạo tài khoản khách để đặt phòng.' : 'Khách và nhân viên đăng nhập bằng tài khoản đã được cấp.'}</p>
          <form onSubmit={submit} className="auth-form">
            {registering && <>
              <label>Họ và tên<input name="fullName" autoComplete="name" maxLength={100} required /></label>
              <label>Số điện thoại<input name="phone" autoComplete="tel" type="tel" maxLength={30} required /></label>
            </>}
            <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
            <label>Mật khẩu<input name="password" type="password" minLength={registering ? 12 : undefined} maxLength={256} autoComplete={registering ? 'new-password' : 'current-password'} required /></label>
            {registering && <small>Tối thiểu 12 ký tự.</small>}
            {auth.error && <p className="form-error" role="alert">{auth.error}</p>}
            <button className="button-primary full-width" disabled={auth.busy}>{auth.busy ? 'Đang xử lý...' : label}<Icon name="arrow" size={17} /></button>
          </form>
          <p className="auth-switch">{registering ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} <button type="button" disabled={auth.busy} onClick={() => { auth.clearError(); setRegistering(!registering); }}>{registering ? 'Đăng nhập' : 'Đăng ký khách'}</button></p>
        </div>
      </section>
    </div>
  );
}
