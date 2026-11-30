import { useEffect, useMemo, useState } from 'react';
import { useRoomSearch } from '../hooks/useRoomSearch';
import { initialCriteria } from '../services/mockData';
import { SearchBar } from '../components/SearchBar';
import { RoomCard } from '../components/RoomCard';
import { RoomDetailDialog } from '../components/RoomDetailDialog';
import { BookingSheet } from '../components/BookingSheet';
import { Icon } from '../components/Icon';
import { StayInformation } from '../components/StayInformation';
import type { Room } from '../types/domain';
import type { SessionUser } from '../api/authApi';
import './CustomerHome.css';

const roomTypes = [
  ['standard', 'Superior'],
  ['deluxe', 'Deluxe'],
  ['suite', 'Suite'],
] as const;
const roomFilters = [['all', 'Tất cả'], ...roomTypes] as const;
type RoomSort = 'recommended' | 'price-asc' | 'price-desc';

export function CustomerHome({user,onNeedAuth,onToast}:{user:SessionUser|null;onNeedAuth:()=>void;onToast:(text:string)=>void}){
  const [criteria,setCriteria]=useState(initialCriteria),[selected,setSelected]=useState<string[]>([]),[detail,setDetail]=useState<Room|null>(null),[showBooking,setShowBooking]=useState(false),[awaitingAuth,setAwaitingAuth]=useState(false);
  const [filter, setFilter] = useState<'all' | Room['type']>('all');
  const [sort, setSort] = useState<RoomSort>('price-asc');
  const { rooms, loading, error, canSearch, search } = useRoomSearch(criteria);
  const filtered = useMemo(() => {
    const matchingRooms = rooms.filter(room => filter === 'all' || room.type === filter);
    if (sort === 'recommended') return matchingRooms;

    const direction = sort === 'price-asc' ? 1 : -1;
    return matchingRooms.sort((a, b) => direction * (a.price - b.price));
  }, [rooms, filter, sort]);
  const selectedRooms=rooms.filter(room=>selected.includes(room.id));
  useEffect(() => {
    if (!user) {
      setShowBooking(false);
    } else if (awaitingAuth) {
      setShowBooking(true);
      setAwaitingAuth(false);
    }
  }, [user, awaitingAuth]);
  const searchNow = () => {
    if (!canSearch) return;
    void search();
    document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth' });
  };
  const toggle=(id:string)=>setSelected(current=>{if(current.includes(id))return current.filter(x=>x!==id);if(current.length>=criteria.rooms){onToast(`Bạn đang tìm ${criteria.rooms} phòng. Hãy tăng số phòng hoặc bỏ chọn một phòng.`);return current}return [...current,id]});
  const startBooking=()=>{if(selected.length!==criteria.rooms){onToast(`Hãy chọn đủ ${criteria.rooms} phòng để tiếp tục.`);return}if(!user){setAwaitingAuth(true);onNeedAuth();return}setShowBooking(true)};
  return <main className="customer-home">
    <section className="booking-intro" aria-labelledby="booking-title">
      <h1 id="booking-title">Tìm phòng nghỉ tại AN Hotel</h1>
      <p>Chọn ngày lưu trú và so sánh giá theo đêm.</p>
      <SearchBar value={criteria} onChange={next=>{setCriteria(next);setSelected([])}} onSearch={searchNow}/>
    </section>
    <section className="collection-section" id="rooms" aria-labelledby="rooms-title" aria-busy={loading}>
      <div className="room-results-heading">
        <h2 id="rooms-title">Phòng nghỉ</h2>
        {canSearch && !loading && !error && <span className="room-results-count">{filtered.length} phòng phù hợp</span>}
      </div>
      <div className="catalog-controls">
        <div className="filter-tabs">
          {roomFilters.map(([value, label]) => (
            <button key={value} className={filter === value ? 'active' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {label}
            </button>
          ))}
        </div>
        <label className="sort-select">
          <Icon name="sliders" size={15} />
          <select aria-label="Sắp xếp phòng" value={sort} onChange={event => setSort(event.target.value as RoomSort)}>
            <option value="price-asc">Giá thấp đến cao</option>
            <option value="price-desc">Giá cao đến thấp</option>
            <option value="recommended">Đề xuất</option>
          </select>
          <Icon name="chevron" size={14} />
        </label>
      </div>
      {error&&<div className="inline-error">{error} <button onClick={()=>void search()}>Thử lại</button></div>}
      {loading && <div className="loading-state" role="status"><span className="loader"/>Đang tìm phòng...</div>}
      {canSearch && !loading && !error && (
        filtered.length > 0
          ? <div className="room-grid">{filtered.map(room => <RoomCard key={room.id} room={room} selected={selected.includes(room.id)} onToggle={() => toggle(room.id)} onDetails={() => setDetail(room)} />)}</div>
          : <div className="empty-state"><Icon name="search" size={23}/><h3>Chưa tìm thấy phòng phù hợp</h3><p>Thử thay đổi số khách hoặc bộ lọc loại phòng.</p></div>
      )}
      {(!criteria.checkIn || !criteria.checkOut) && <p className="room-results-hint">Chọn ngày nhận và trả phòng để xem phòng phù hợp.</p>}
      <div className="collection-footnote"><span>GIÁ ĐÃ BAO GỒM THUẾ VÀ PHÍ</span></div>
    </section>
    <StayInformation />
    {selected.length>0&&<div className="selection-dock"><div><span className="selection-count">{String(selected.length).padStart(2,'0')}</span><div><b>{selectedRooms.map(room=>room.name).join(' + ')}</b><span>{selected.length} / {criteria.rooms} PHÒNG ĐÃ CHỌN</span></div></div><button onClick={startBooking}>Tiếp tục đặt phòng <Icon name="arrow" size={17}/></button></div>}
    {detail&&<RoomDetailDialog room={detail} onClose={()=>setDetail(null)} onSelect={()=>{toggle(detail.id);setDetail(null)}}/>}
    {showBooking&&user&&<BookingSheet rooms={selectedRooms} criteria={criteria} user={user} onClose={()=>setShowBooking(false)} onSuccess={booking=>{onToast(`Đặt phòng ${booking.code} đã xác nhận (mô phỏng).`);setSelected([])}}/>}
  </main>
}
