import { useState } from 'react';
import type { Room } from '../types/domain';
import { Icon } from './Icon';
const formatMoney=(amount:number)=>new Intl.NumberFormat('vi-VN').format(amount);
export function RoomCard({room,selected,onToggle,onDetails}:{room:Room;selected:boolean;onToggle:()=>void;onDetails:()=>void}){
  const [liked,setLiked]=useState(false),[failed,setFailed]=useState(false);
  return <article className={`room-card ${selected?'is-selected':''}`}>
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
      <div className="room-name-row"><h3>{room.name}</h3></div>
      <div className="room-meta"><span><Icon name="bed" size={15}/>{room.beds}</span><span><Icon name="users" size={15}/>{room.capacity} khách</span></div>
      <div className="room-card-bottom">
        <div className="room-nightly-rate"><strong>{formatMoney(room.price)} ₫</strong><span className="per-night">/ đêm</span></div>
        <div className="room-card-actions">
          <button type="button" className="room-details-link" onClick={onDetails}>Xem phòng</button>
          <button type="button" className={`select-room ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={onToggle}>
            {selected ? <><Icon name="check" size={14} /> Đã chọn</> : 'Chọn phòng'}
          </button>
        </div>
      </div>
    </div>
  </article>
}
