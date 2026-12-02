import { useEffect, useId, useRef, useState } from 'react';
import type { SessionUser } from '../api/authApi';
import { Icon } from './Icon';
import './AccountMenu.css';

type AccountMenuProps = {
  user: SessionUser;
  signingOut: boolean;
  onOpen: () => void;
  onBookings?: () => void;
  onSwitchAccount?: () => void;
  onLogout: () => void;
};

export function AccountMenu({ user, signingOut, onOpen, onBookings, onSwitchAccount, onLogout }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const names = user.fullName.trim().split(/\s+/);
  const showMenu = Boolean(onBookings && open);

  useEffect(() => {
    if (!showMenu) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [showMenu]);

  function openOrClose() {
    if (!onBookings) {
      onLogout();
      return;
    }

    if (!open) onOpen();
    setOpen(!open);
  }

  return (
    <div
      className="account-menu-wrap"
      ref={container}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && showMenu) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        type="button"
        className="account-chip"
        disabled={signingOut}
        ref={trigger}
        aria-label={onBookings ? `Tài khoản: ${user.fullName}` : 'Đăng xuất'}
        aria-expanded={onBookings ? showMenu : undefined}
        aria-controls={showMenu ? panelId : undefined}
        onClick={openOrClose}
      >
        <span className="account-avatar" aria-hidden="true">{names.at(-1)?.[0] || 'A'}</span>
        <span className="account-chip-name">{names[0]}</span>
        <Icon name={onBookings ? 'chevron' : 'logout'} size={14} />
      </button>

      {showMenu && (
        <div className="account-popover" id={panelId}>
          <button type="button" onClick={() => { setOpen(false); onBookings?.(); }}>
            <Icon name="bag" size={17} /> Đặt phòng của tôi
          </button>
          {onSwitchAccount && <button type="button" disabled={signingOut} onClick={onSwitchAccount}>
            <Icon name="users" size={17} /> Đổi tài khoản
          </button>}
          <button type="button" disabled={signingOut} onClick={onLogout}>
            <Icon name="logout" size={17} /> Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}
