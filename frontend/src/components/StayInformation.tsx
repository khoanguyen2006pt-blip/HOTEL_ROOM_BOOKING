import { useRef } from 'react';
import { HotelBrand } from './HotelBrand';
import { Icon } from './Icon';
import './StayInformation.css';

const receptionPhone = { label: '+84 28 3822 8822', href: 'tel:+842838228822' };
const configuredEmail = import.meta.env.VITE_HOTEL_CONTACT_EMAIL?.trim() ?? '';
const contactEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail) ? configuredEmail : '';

export function StayInformation() {
  const policy = useRef<HTMLDialogElement>(null);

  return (
    <>
      <section className="stay-information" id="experience" aria-labelledby="stay-title">
        <div className="stay-information-heading">
          <h2 id="stay-title">Trước khi đến</h2>
          <a className="stay-text-link" href="#rooms">Về danh sách phòng <Icon name="arrow" size={17} /></a>
        </div>

        <div className="stay-card-grid">
          <article className="stay-card">
            <h3><Icon name="clock" size={24} /> Giờ lưu trú</h3>
            <dl className="stay-hours">
              <div><dt>Nhận phòng</dt><dd>Từ <time dateTime="14:00">14:00</time></dd></div>
              <div><dt>Trả phòng</dt><dd>Trước <time dateTime="12:00">12:00</time></dd></div>
            </dl>
          </article>

          <article className="stay-card">
            <h3><Icon name="receipt" size={24} /> Chính sách lưu trú</h3>
            <p>Xem điều kiện đặt phòng, hủy và trả phòng muộn.</p>
            <button className="stay-policy-button" type="button" aria-haspopup="dialog" onClick={() => policy.current?.showModal()}>
              Xem chính sách <Icon name="arrow" size={16} />
            </button>
          </article>

          <article className="stay-card">
            <h3><Icon name="headset" size={24} /> Hỗ trợ đặt phòng</h3>
            <p>Trao đổi với lễ tân về kỳ lưu trú của bạn.</p>
            <a className="stay-text-link" href="#footer-contact">Liên hệ lễ tân <Icon name="arrow" size={17} /></a>
          </article>
        </div>
      </section>

      <footer className="hotel-footer" id="footer">
        <div className="hotel-footer-grid">
          <HotelBrand />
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
