import { useRef } from 'react';
import lobbyImage from '../assets/an-hotel-lobby.jpg';
import { HotelBrand } from './HotelBrand';
import { Icon } from './Icon';
import './HotelAbout.css';

const receptionPhone = { label: '+84 28 3822 8822', href: 'tel:+842838228822' };
const configuredEmail = import.meta.env.VITE_HOTEL_CONTACT_EMAIL?.trim() ?? '';
const contactEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail) ? configuredEmail : '';

export function HotelAbout() {
  const policy = useRef<HTMLDialogElement>(null);

  return (
    <>
      <section className="hotel-about" id="experience" aria-labelledby="hotel-about-title">
        <div className="hotel-about-banner">
          <img src={lobbyImage} width={2172} height={724} loading="lazy" decoding="async" alt="Ảnh minh họa sảnh lễ tân với quầy gỗ và sân trong" />
          <div className="hotel-about-copy">
            <h2 id="hotel-about-title">Về AN Hotel</h2>
            <p>Một điểm dừng tại trung tâm Sài Gòn.</p>
            <a className="hotel-about-cta" href="#rooms">Xem phòng <Icon name="arrow" size={19} /></a>
          </div>
        </div>
        <div className="hotel-stay-bar">
          <ul className="hotel-stay-hours" aria-label="Giờ lưu trú">
            <li><Icon name="clock" size={23} /><span>Nhận phòng từ <time dateTime="14:00">14:00</time></span></li>
            <li><span>Trả phòng trước <time dateTime="12:00">12:00</time></span></li>
          </ul>
          <button className="stay-policy-button" type="button" aria-haspopup="dialog" onClick={() => policy.current?.showModal()}>
            Chính sách lưu trú <Icon name="arrow" size={17} />
          </button>
        </div>
      </section>

      <footer className="hotel-footer" id="footer">
        <div className="hotel-footer-grid">
          <HotelBrand stacked />
          <address><span>18 Nguyễn Huệ, Quận 1</span><span>Thành phố Hồ Chí Minh</span></address>
          <address id="footer-contact">
            <a href={receptionPhone.href}>{receptionPhone.label}</a>
            {contactEmail && <a href={`mailto:${encodeURIComponent(contactEmail).replace('%40', '@')}`}>{contactEmail}</a>}
          </address>
        </div>
        <p className="hotel-copyright">© {new Date().getFullYear()} AN Hotel</p>
      </footer>

      <dialog className="stay-policy-dialog" aria-labelledby="stay-policy-title" ref={policy}>
        <header>
          <h2 id="stay-policy-title">Chính sách lưu trú</h2>
          <form method="dialog"><button className="icon-only" type="submit" aria-label="Đóng chính sách"><Icon name="close" /></button></form>
        </header>
        <dl>
          <dt>Đặt phòng trực tuyến</dt>
          <dd>Khách sạn giữ phòng và giá trong 10 phút. Đặt phòng được xác nhận khi hệ thống xác minh đã thanh toán đủ tiền phòng.</dd>
          <dt>Hủy đặt phòng</dt>
          <dd>Bạn có thể hủy toàn bộ đặt phòng trước 14:00 ngày đến nếu chưa nhận phòng nào. Hủy trước giờ nhận phòng dự kiến ít nhất 48 giờ đủ điều kiện hoàn 100% tiền phòng. Hủy dưới 48 giờ không được hoàn tiền phòng.</dd>
          <dt>Nhận phòng sớm</dt>
          <dd>Lễ tân có thể cho nhận phòng sớm khi phòng đã sẵn sàng. Khách sạn không thu thêm phí nhận sớm.</dd>
          <dt>Trả phòng muộn</dt>
          <dd>Phụ phí tính theo giá đêm cuối: 30% sau 12:00 đến 15:00, 50% sau 15:00 đến 18:00 và 100% sau 18:00. Vui lòng hỏi lễ tân về tình trạng phòng.</dd>
        </dl>
      </dialog>
    </>
  );
}
