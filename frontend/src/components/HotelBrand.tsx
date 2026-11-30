import './HotelBrand.css';

export function HotelMark() {
  return <span className="hotel-mark" aria-hidden="true"><span>A</span><span>N</span></span>;
}

export function HotelBrand({ onClick, stacked = false }: { onClick?: () => void; stacked?: boolean }) {
  return (
    <a className={`hotel-brand${stacked ? ' hotel-brand-stacked' : ''}`} href="#top" aria-label="AN Hotel – đầu trang" onClick={onClick}>
      <HotelMark />
      <span>AN HOTEL</span>
    </a>
  );
}
