import type { MouseEventHandler } from 'react';
import { HotelBrand } from './HotelBrand';
import { Icon } from './Icon';
import './StayInformation.css';

export const stayPaths = {
  information: '/#experience',
  reception: '/lien-he-le-tan',
  policy: '/chinh-sach-luu-tru',
} as const;

export const stayPageTitles = {
  [stayPaths.reception]: 'Liên hệ lễ tân',
  [stayPaths.policy]: 'Chính sách lưu trú',
};

export type StayPagePath = keyof typeof stayPageTitles;
export type StayNavigation = MouseEventHandler<HTMLAnchorElement>;

const receptionPhone = { label: '0947243206', href: 'tel:+84947243206' };
const hotelAddress = ['18 Nguyễn Huệ, Quận 1', 'Thành phố Hồ Chí Minh'];
const receptionImage = '/images/an-hotel-reception.webp';
const configuredEmail = import.meta.env.VITE_HOTEL_CONTACT_EMAIL?.trim() ?? '';
const contactEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail) ? configuredEmail : '';
const emailLink = contactEmail && `mailto:${encodeURIComponent(contactEmail).replace('%40', '@')}`;

const policies = [
  {
    title: 'Đặt phòng trực tuyến',
    icon: 'calendar',
    description: 'Khách sạn giữ phòng và giá trong 10 phút. Sau khi khách thanh toán đủ tiền phòng, lễ tân kiểm tra và xác nhận đơn.',
  },
  {
    title: 'Hủy đặt phòng',
    icon: 'receipt',
    description: 'Bạn có thể hủy toàn bộ đặt phòng trước 14:00 ngày đến nếu chưa nhận phòng nào. Hủy trước giờ nhận phòng dự kiến ít nhất 48 giờ đủ điều kiện hoàn 100% tiền phòng. Hủy dưới 48 giờ không được hoàn tiền phòng.',
  },
  {
    title: 'Nhận phòng sớm',
    icon: 'bed',
    description: 'Lễ tân có thể cho nhận phòng sớm khi phòng đã sẵn sàng. Khách sạn không thu thêm phí nhận sớm.',
  },
  {
    title: 'Trả phòng muộn',
    icon: 'clock',
    description: 'Phụ phí tính theo giá đêm cuối: 30% sau 12:00 đến 15:00, 50% sau 15:00 đến 18:00 và 100% sau 18:00. Vui lòng hỏi lễ tân về tình trạng phòng.',
  },
] as const;

export function StayInformation({ onNavigate }: { onNavigate: StayNavigation }) {
  return (
    <>
      <section className="stay-information" id="experience" aria-labelledby="stay-title">
        <div className="stay-information-heading">
          <h2 id="stay-title" tabIndex={-1}>Thông tin lưu trú</h2>
          <a className="stay-text-link" href="#rooms">Về danh sách phòng</a>
        </div>
        <div className="stay-card-grid">
          <article className="stay-card stay-reception-feature">
            <div className="stay-reception-intro">
              <h3><Icon name="headset" size={27} /> Lễ tân AN Hotel</h3>
              <p>Hỗ trợ đặt phòng và các yêu cầu trong kỳ lưu trú.</p>
              <a className="stay-action" href={stayPaths.reception} onClick={onNavigate}>Liên hệ lễ tân</a>
            </div>
            <img className="stay-reception-image" src={receptionImage} alt="" loading="lazy" />
          </article>
          <article className="stay-card stay-policy-feature">
            <h3><Icon name="receipt" size={25} /> Chính sách lưu trú</h3>
            <ul>
              <li>Đặt phòng và hủy đơn</li>
              <li>Nhận phòng sớm</li>
              <li>Trả phòng muộn</li>
            </ul>
            <a className="stay-text-link" href={stayPaths.policy} onClick={onNavigate}>Xem chính sách</a>
          </article>
        </div>
      </section>
      <footer className="hotel-footer" id="footer">
        <div className="hotel-footer-grid">
          <HotelBrand />
          <address>{hotelAddress.map(line => <span key={line}>{line}</span>)}</address>
          <address id="footer-contact">
            <a href={receptionPhone.href}>{receptionPhone.label}</a>
            {emailLink && <a href={emailLink}>{contactEmail}</a>}
          </address>
        </div>
        <p className="hotel-copyright">© {new Date().getFullYear()} AN Hotel</p>
      </footer>
    </>
  );
}

export function StayPage({ page, onNavigate }: { page: StayPagePath; onNavigate: StayNavigation }) {
  return (
    <div className="stay-page">
      <header className="stay-page-header">
        <HotelBrand href="/#top" onClick={onNavigate} />
        <a className="stay-text-link" href={stayPaths.information} onClick={onNavigate}>Thông tin lưu trú</a>
      </header>
      <main className="stay-page-main" aria-labelledby="stay-page-title">
        <h1 id="stay-page-title" tabIndex={-1}>{stayPageTitles[page]}</h1>
        {page === stayPaths.reception ? (
          <section className="stay-card stay-reception-page" aria-labelledby="reception-phone-title">
            <div className="stay-reception-details">
              <h2 id="reception-phone-title"><Icon name="phone" size={27} /> Điện thoại lễ tân</h2>
              <a className="stay-phone" href={receptionPhone.href}>{receptionPhone.label}</a>
              <a className="stay-action" href={receptionPhone.href}>Gọi lễ tân</a>
              <div className="stay-address">
                <h3>Địa chỉ</h3>
                <address>{hotelAddress.map(line => <span key={line}>{line}</span>)}</address>
                {emailLink && <a className="stay-text-link" href={emailLink}>{contactEmail}</a>}
              </div>
            </div>
            <img className="stay-reception-image" src={receptionImage} alt="Sảnh lễ tân AN Hotel" />
          </section>
        ) : (
          <div className="stay-policy-layout">
            <div className="stay-card stay-policy-list">
              {policies.map(({ title, icon, description }, index) => (
                <details key={title} name="stay-policies" open={index === 0}>
                  <summary>
                    <Icon name={icon} size={24} /> <span>{title}</span>
                    <Icon className="stay-policy-plus" name="plus" size={20} />
                    <Icon className="stay-policy-minus" name="minus" size={20} />
                  </summary>
                  <p>{description}</p>
                </details>
              ))}
            </div>
            <aside className="stay-card stay-hours-card" aria-labelledby="stay-hours-title">
              <h2 id="stay-hours-title"><Icon name="clock" size={25} /> Giờ lưu trú</h2>
              <dl className="stay-hours">
                <div><dt>Nhận phòng</dt><dd>Từ <time dateTime="14:00">14:00</time></dd></div>
                <div><dt>Trả phòng</dt><dd>Trước <time dateTime="12:00">12:00</time></dd></div>
              </dl>
              <a className="stay-action stay-action--outline" href={stayPaths.reception} onClick={onNavigate}>Liên hệ lễ tân</a>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
