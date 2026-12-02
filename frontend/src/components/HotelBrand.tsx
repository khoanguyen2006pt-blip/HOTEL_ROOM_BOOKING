import type { MouseEventHandler } from 'react';
import './HotelBrand.css';

export function HotelMark() {
  return <span className="hotel-mark" aria-hidden="true">AN</span>;
}

export function HotelBrand({ href = '#top', onClick }: { href?: string; onClick?: MouseEventHandler<HTMLAnchorElement> }) {
  return (
    <a className="hotel-brand" href={href} aria-label="AN Hotel – đầu trang" onClick={onClick}>
      <HotelMark />
      <span>AN HOTEL</span>
    </a>
  );
}
