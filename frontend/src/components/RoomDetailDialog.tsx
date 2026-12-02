import { Icon } from './Icon';
import { roomAvailabilityText, type Room } from '../types/domain';
const money=(n:number)=>new Intl.NumberFormat('vi-VN').format(n);
export function RoomDetailDialog({room,availableCount,canChoose,onClose,onSelect,onResumeHold}:{
  room:Room;availableCount:number;canChoose:boolean;onClose:()=>void;onSelect:()=>void;onResumeHold:(id:string)=>void;
}){
  const ownHold = room.ownHold;
  return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section className="room-detail-dialog" role="dialog" aria-modal="true"><button className="icon-only detail-close" onClick={onClose} aria-label="Đóng"><Icon name="close"/></button><img src={room.image} alt={`Phòng ${room.name}`}/><div className="detail-copy"><span className="eyebrow">{room.label} · {room.size} M²</span><h2>{room.name}</h2><p>{room.description}</p><div className="detail-amenities">{room.amenities.map(x=><span key={x}><Icon name="check" size={14}/>{x}</span>)}</div><div className="detail-bottom"><div><small>TỪ</small><strong>{money(room.price)} ₫ <small>/ ĐÊM</small></strong></div>
    <div className="an-detail-room-actions">
      {availableCount > 0 && <button className="button-primary" disabled={!canChoose} onClick={onSelect}>Chọn số phòng <Icon name="arrow"/></button>}
      {ownHold && <button className="button-primary" onClick={() => onResumeHold(ownHold.id)}>Tiếp tục thanh toán <Icon name="arrow"/></button>}
      {!availableCount && !ownHold && <span className={`room-availability ${room.temporaryHoldUntil ? 'held' : room.availability.toLowerCase()}`}>{roomAvailabilityText(room)}</span>}
    </div>
    </div></div></section></div>
}
