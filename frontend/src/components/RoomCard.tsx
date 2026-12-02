import { useId, useState } from 'react';
import { roomAvailabilityText, type Room } from '../types/domain';
import { Icon } from './Icon';
const formatMoney=(amount:number)=>new Intl.NumberFormat('vi-VN').format(amount);
const holdTime = new Intl.DateTimeFormat('vi-VN', { timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const holdDate = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
export function RoomCard({ room, availableCount, quantity, maxQuantity, onQuantityChange, onDetails, onResumeHold }: {
  room: Room; availableCount: number; quantity: number; maxQuantity: number;
  onQuantityChange: (count: number) => void; onDetails: () => void; onResumeHold: (id: string) => void;
}) {
  const [liked,setLiked]=useState(false),[failed,setFailed]=useState(false);
  const quantityId = useId();
  const ownHold = room.ownHold;
  const availabilityClass = availableCount ? 'available' : room.temporaryHoldUntil ? 'held' : room.availability.toLowerCase();
  return <article id={`room-${room.modelId}`} className={`room-card ${quantity ? 'is-selected' : ''}`}>
    <button type="button" className="room-image" onClick={onDetails} aria-label={`Xem ${room.name}`}>
      {!failed&&<img src={room.image} alt={`Không gian phòng ${room.name}`} loading="lazy" onError={()=>setFailed(true)}/>}
      {failed&&<span className={`image-fallback fallback-${room.type}`}><span>{room.type==='suite'?'SUITE':'AN'}</span></span>}
    </button>
    <button
      type="button"
      className={`icon-only like-button ${liked ? 'liked' : ''}`}
      aria-label={`Yêu thích ${room.name}`}
      aria-pressed={liked}
      onClick={() => setLiked(!liked)}
    >
      <Icon name="heart" size={18} />
    </button>
    <div className="room-info">
      <div className="room-kicker">{room.label} <span>·</span> {room.size} M²</div>
      <div className="room-name-row"><h3>{room.name}</h3>
        <span className={`room-availability ${availabilityClass}`}>{availableCount ? `Còn ${availableCount} phòng` : roomAvailabilityText(room)}</span>
      </div>
      <div className="room-meta"><span><Icon name="bed" size={15}/>{room.beds}</span><span><Icon name="users" size={15}/>Tối đa {room.capacity} khách</span></div>
      {ownHold ? <small className="an-room-hold-note">
        Bạn đang giữ phòng từ {holdDate.format(new Date(ownHold.checkIn))} đến {holdDate.format(new Date(ownHold.checkOut))}.
      </small> : !availableCount && room.temporaryHoldUntil && <small className="an-room-hold-note">
        Có thể kiểm tra lại sau {holdTime.format(new Date(room.temporaryHoldUntil))}.
      </small>}
      <p className="an-room-description">{room.description}</p>
      <div className="room-card-bottom">
        <div className="room-nightly-rate"><strong>{formatMoney(room.price)} ₫</strong><span className="per-night">/ đêm</span></div>
        <div className="room-card-actions">
          <button type="button" className="room-details-link" onClick={onDetails}>Xem phòng</button>
          {ownHold && <button type="button" className="select-room" onClick={() => onResumeHold(ownHold.id)}>Tiếp tục thanh toán</button>}
          <div className="search-item an-room-quantity">
            <label className="search-label" htmlFor={quantityId}><Icon name="bed" size={16} /> Số phòng muốn đặt</label>
            <select id={quantityId} value={quantity} aria-label={`Số phòng muốn đặt · ${room.name}`} disabled={maxQuantity === 0}
              onChange={event => onQuantityChange(Number(event.target.value))}>
              {Array.from({ length: maxQuantity + 1 }, (_, count) => <option key={count} value={count}>{count} phòng</option>)}
            </select>
          </div>
        </div>
      </div>
    </div>
  </article>
}
