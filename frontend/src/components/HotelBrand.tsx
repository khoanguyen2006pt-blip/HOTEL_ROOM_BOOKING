import './HotelBrand.css';

export function HotelMark() {
  return <span className="hotel-mark" aria-hidden="true">AN</span>;
}

export function HotelBrand({ onClick }: { onClick?: () => void }) {
  return (
    <a className="hotel-brand" href="#top" aria-label="AN Hotel – đầu trang" onClick={onClick}>
      <HotelMark />
      <span>AN HOTEL</span>
    </a>
  );
}
