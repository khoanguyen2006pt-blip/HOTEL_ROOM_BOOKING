import type { SearchCriteria } from '../types/domain';
import { Icon } from './Icon';
export function SearchBar({value,onChange,onSearch}:{value:SearchCriteria;onChange:(next:SearchCriteria)=>void;onSearch:()=>void}){
  const update=(key:keyof SearchCriteria,next:string|number)=>onChange({...value,[key]:next});
  return <form className="search-panel" onSubmit={e=>{e.preventDefault();onSearch()}}>
    <label className="search-item"><span className="search-label"><Icon name="calendar" size={15}/> NHẬN PHÒNG</span><input type="date" value={value.checkIn} onChange={e=>update('checkIn',e.target.value)} required/><small>Nhận phòng từ 14:00</small></label>
    <label className="search-item"><span className="search-label"><Icon name="calendar" size={15}/> TRẢ PHÒNG</span><input type="date" value={value.checkOut} onChange={e=>update('checkOut',e.target.value)} required/><small>Trả phòng trước 12:00</small></label>
    <label className="search-item short"><span className="search-label"><Icon name="users" size={15}/> KHÁCH</span><select value={value.guests} onChange={e=>update('guests',Number(e.target.value))}>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n} khách</option>)}</select><small>Trong phòng</small></label>
    <label className="search-item short"><span className="search-label"><Icon name="bed" size={15}/> SỐ PHÒNG</span><select value={value.rooms} onChange={e=>update('rooms',Number(e.target.value))}>{[1,2,3,4].map(n=><option key={n} value={n}>{n} phòng</option>)}</select><small>Cần đặt</small></label>
    <button className="search-submit" type="submit"><Icon name="search" size={17}/><span>Tìm phòng</span></button>
  </form>
}
