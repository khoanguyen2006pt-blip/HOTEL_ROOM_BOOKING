import { useState } from 'react';
import type { Room } from '../types/domain';
import { Icon } from './Icon';
const formatMoney=(amount:number)=>new Intl.NumberFormat('vi-VN').format(amount);
export function RoomCard({room,selected,onToggle,onDetails}:{room:Room;selected:boolean;onToggle:()=>void;onDetails:()=>void}){
  const [liked,setLiked]=useState(false),[failed,setFailed]=useState(false);
  return <article className={`room-card ${selected?'is-selected':''}`}>
    <button className="room-image" onClick={onDetails} aria-label={`Xem ${room.name}`}>
      {!failed&&<img src={room.image} alt={`Không gian phòng ${room.name}`} loading="lazy" onError={()=>setFailed(true)}/>}
      {failed&&<span className={`image-fallback fallback-${room.type}`}><span>{room.type==='suite'?'SUITE':'AN'}</span></span>}
      <span className="room-badge">{room.badge}</span>
      <span className="image-index">0{Number(room.id.slice(-1))} / 04</span>
    </button>
    <div className="room-info">
      <div className="room-kicker">{room.label} <span>·</span> {room.size} M²</div>
      <div className="room-name-row"><h3>{room.name}</h3><button className={`icon-only like-button ${liked?'liked':''}`} aria-label={liked?'Bỏ yêu thích':'Yêu thích'} onClick={()=>setLiked(!liked)}><Icon name="heart" size={18}/></button></div>
      <div className="room-meta"><span><Icon name="bed" size={15}/>{room.beds}</span><span><Icon name="users" size={15}/>{room.capacity} khách</span></div>
      <div className="room-card-bottom"><div><strong>{formatMoney(room.price)} <small>₫</small></strong><span className="per-night">/ phòng / đêm</span></div><button className={`select-room ${selected?'selected':''}`} onClick={onToggle}>{selected?<><Icon name="check" size={16}/> Đã chọn</>:<>Chọn phòng <Icon name="arrow" size={16}/></>}</button></div>
    </div>
    {selected&&<span className="selected-edge"/>}
  </article>
}
