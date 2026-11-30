import { Icon } from './Icon';
import type { Room } from '../types/domain';
const money=(n:number)=>new Intl.NumberFormat('vi-VN').format(n);
export function RoomDetailDialog({room,onClose,onSelect}:{room:Room;onClose:()=>void;onSelect:()=>void}){
  return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section className="room-detail-dialog" role="dialog" aria-modal="true"><button className="icon-only detail-close" onClick={onClose} aria-label="Đóng"><Icon name="close"/></button><img src={room.image} alt={`Phòng ${room.name}`}/><div className="detail-copy"><span className="eyebrow">{room.label} · {room.size} M²</span><h2>{room.name}</h2><p>{room.description}</p><div className="detail-amenities">{room.amenities.map(x=><span key={x}><Icon name="check" size={14}/>{x}</span>)}</div><div className="detail-bottom"><div><small>TỪ</small><strong>{money(room.price)} ₫ <small>/ ĐÊM</small></strong></div><button className="button-primary" onClick={onSelect}>Chọn phòng <Icon name="arrow"/></button></div></div></section></div>
}
