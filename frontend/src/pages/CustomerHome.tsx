import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRoomSearch } from '../hooks/useRoomSearch';
import { initialCriteria } from '../services/stayDates';
import { SearchBar } from '../components/SearchBar';
import { RoomCard } from '../components/RoomCard';
import { RoomDetailDialog } from '../components/RoomDetailDialog';
import { BookingSheet } from '../components/BookingSheet';
import { BookingSummary } from '../components/BookingSummary';
import { Icon } from '../components/Icon';
import { StayInformation, type StayNavigation } from '../components/StayInformation';
import type { Booking, Room } from '../types/domain';
import type { SessionUser } from '../api/authApi';
import './CustomerHome.css';

const roomTypes = [
  ['standard', 'Superior'],
  ['deluxe', 'Deluxe'],
  ['suite', 'Suite'],
] as const;
const roomFilters = [['all', 'Tất cả'], ...roomTypes] as const;
const maxRoomsPerBooking = 4;
type RoomSort = 'recommended' | 'price-asc' | 'price-desc';
type RoomOption = { room: Room; units: Room[]; available: Room[] };

export function CustomerHome({user,onNeedAuth,onToast,sandboxPayments,onResumeHold,availabilityRevision,onStayNavigate}:{
  user:SessionUser|null;onNeedAuth:()=>void;onToast:(text:string)=>void;sandboxPayments:boolean;
  onResumeHold:(id:string)=>void;availabilityRevision:number;onStayNavigate:StayNavigation;
}){
  const [criteria, setCriteria] = useState(initialCriteria);
  const [selected, setSelected] = useState<string[]>([]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [checkoutRooms, setCheckoutRooms] = useState<Room[] | null>(null);
  const [awaitingAuth, setAwaitingAuth] = useState(false);
  const [filter, setFilter] = useState<'all' | Room['type']>('all');
  const [soloOnly, setSoloOnly] = useState(false);
  const [sort, setSort] = useState<RoomSort>('price-asc');
  const { rooms, loading, error, canSearch, search } = useRoomSearch(criteria, true, user?.id, availabilityRevision);
  const options = useMemo(() => {
    const models = new Map<string, Room[]>();
    for (const room of rooms) {
      const units = models.get(room.modelId);
      if (units) units.push(room);
      else models.set(room.modelId, [room]);
    }
    return [...models.values()].map(units => {
      const available = units.filter(room => room.availability === 'AVAILABLE');
      const room = units.find(unit => unit.ownHold) ?? available[0] ?? units.find(unit => unit.temporaryHoldUntil)
        ?? units.find(unit => unit.availability === 'SOLD_OUT') ?? units[0];
      return { room, units, available };
    });
  }, [rooms]);
  const filtered = useMemo(() => {
    const matchingRooms = options.filter(({ room, available }) => (filter === 'all' || room.type === filter)
      && (!soloOnly || room.capacity === 1) && (criteria.rooms === 1 || available.length >= criteria.rooms || room.ownHold));
    if (sort === 'recommended') return matchingRooms;

    const direction = sort === 'price-asc' ? 1 : -1;
    return matchingRooms.sort((a, b) => direction * (a.room.price - b.room.price));
  }, [options, filter, sort, soloOnly, criteria.rooms]);
  const selectedRooms = useMemo(() => rooms.filter(room => room.availability === 'AVAILABLE' && selected.includes(room.id)), [rooms, selected]);
  const detail = filtered.find(({ room }) => room.modelId === detailId);
  const readyToBook = canSearch && !loading && !error && selectedRooms.length > 0;
  useEffect(() => {
    if (loading || error) return;
    setSelected(current => {
      const kept = current.filter(id => rooms.some(room => room.id === id && room.availability === 'AVAILABLE'));
      return kept.length === current.length ? current : kept;
    });
  }, [rooms, loading, error]);
  useEffect(() => {
    if (!user) {
      setCheckoutRooms(null);
    } else if (awaitingAuth && !loading) {
      if (readyToBook) setCheckoutRooms(selectedRooms);
      setAwaitingAuth(false);
    }
  }, [user, awaitingAuth, loading, readyToBook, selectedRooms]);
  const searchNow = () => {
    if (!canSearch) return;
    void search();
    document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth' });
  };
  const showPayment = useCallback((booking: Booking) => {
    onToast(`Đơn ${booking.code} đã thanh toán và đang chờ lễ tân xác nhận.`);
  }, [onToast]);
  const closeBooking = (clearSelection: boolean) => {
    setCheckoutRooms(null);
    if (clearSelection) setSelected([]);
    void search();
  };
  const quantityFor = (option: RoomOption) => selectedRooms.filter(room => room.modelId === option.room.modelId).length;
  const maxQuantityFor = (option: RoomOption) => Math.min(option.available.length, maxRoomsPerBooking - selectedRooms.length + quantityFor(option));
  function changeQuantity(option: RoomOption, requested: number) {
    setSelected(current => {
      const other = current.filter(id => !option.units.some(room => room.id === id));
      const currentUnits = option.available.filter(room => current.includes(room.id));
      const newUnits = option.available.filter(room => !current.includes(room.id));
      const count = Math.min(requested, maxRoomsPerBooking - other.length);
      return [...other, ...[...currentUnits, ...newUnits].slice(0, count).map(room => room.id)];
    });
  }
  function startBooking() {
    if (!readyToBook) return;
    if (!user) {
      setAwaitingAuth(true);
      onNeedAuth();
      return;
    }
    setCheckoutRooms(selectedRooms);
  }
  return <main className="customer-home">
    <section className="booking-intro" aria-labelledby="booking-title">
      <div className="an-hotel-hero">
        <img src="/images/an-hotel-exterior.webp" alt="" fetchPriority="high" />
        <div className="an-hotel-hero-copy">
          <span><Icon name="home" size={16} /> AN Hotel · Quận 1, TP. Hồ Chí Minh</span>
          <h1 id="booking-title">Tìm phòng nghỉ tại AN Hotel</h1>
          <a href="#rooms">Khám phá các hạng phòng <Icon name="arrow" size={17} /></a>
        </div>
      </div>
      <div id="booking-search" className="an-hotel-search"><SearchBar value={criteria} onChange={next => {
        if (next.guests === 1 && criteria.guests !== 1) setFilter('all');
        setCriteria(next);
        if (next.checkIn !== criteria.checkIn || next.checkOut !== criteria.checkOut || next.guests !== criteria.guests) {
          setSelected([]);
        }
        if (next.guests !== 1) setSoloOnly(false);
      }} onSearch={searchNow}/></div>
    </section>
    <section className="collection-section" id="rooms" aria-labelledby="rooms-title" aria-busy={loading}>
      <div className="room-results-heading">
        <h2 id="rooms-title">Phòng nghỉ</h2>
        {canSearch && !loading && !error && <span className="room-results-count">{filtered.reduce((count, option) => count + option.available.length, 0)} phòng còn trống · {criteria.guests} khách/phòng</span>}
      </div>
      <div className="catalog-controls">
        <div className="filter-tabs">
          {roomFilters.map(([value, label]) => (
            <button key={value} type="button" className={filter === value ? 'active' : ''} aria-pressed={filter === value} onClick={() => {
              setFilter(value);
              if (value === 'deluxe' || value === 'suite') setSoloOnly(false);
            }}>
              {label}
            </button>
          ))}
          {criteria.guests === 1 && <button type="button" className={soloOnly ? 'active' : ''} aria-pressed={soloOnly} onClick={() => {
            setSoloOnly(!soloOnly);
            if (!soloOnly) {
              setFilter('all');
              setSelected(previous => previous.filter(id => rooms.some(room => room.id === id && room.capacity === 1)));
            }
          }}>Chỉ phòng 1 khách</button>}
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
      <div className="an-room-workspace">
      <div className="an-room-results">
      {error&&<div className="inline-error">{error} <button onClick={()=>void search()}>Thử lại</button></div>}
      {loading && <div className="loading-state" role="status"><span className="loader"/>Đang tìm phòng...</div>}
      {canSearch && !loading && !error && (
        filtered.length > 0
          ? <div className="room-grid">{filtered.map(option => <RoomCard key={option.room.modelId} room={option.room}
            availableCount={option.available.length} quantity={quantityFor(option)} maxQuantity={maxQuantityFor(option)}
            onQuantityChange={count => changeQuantity(option, count)} onDetails={() => setDetailId(option.room.modelId)} onResumeHold={onResumeHold} />)}</div>
          : <div className="empty-state"><Icon name="search" size={23}/><h3>Chưa tìm thấy phòng phù hợp</h3><p>Thử đổi số phòng cần tìm, số khách hoặc hạng phòng.</p></div>
      )}
      {(!criteria.checkIn || !criteria.checkOut) && <p className="room-results-hint">Chọn ngày nhận và trả phòng để xem phòng phù hợp.</p>}
      <div className="collection-footnote"><span>GIÁ ĐÃ BAO GỒM THUẾ VÀ PHÍ</span></div>
      </div>
      <div className="an-results-summary"><BookingSummary criteria={criteria} rooms={selectedRooms}
        onRemove={id => setSelected(current => current.filter(roomId => roomId !== id))}
        onContinue={startBooking} canContinue={readyToBook} /></div>
      </div>
    </section>
    <StayInformation onNavigate={onStayNavigate} />
    {readyToBook && <div className="selection-dock"><div><span className="selection-count">{String(selectedRooms.length).padStart(2,'0')}</span><div><b>{[...new Set(selectedRooms.map(room => room.name))].join(' + ')}</b><span>PHÒNG ĐÃ CHỌN</span></div></div><button onClick={startBooking}>Đặt phòng</button></div>}
    {detail && <RoomDetailDialog room={detail.room} availableCount={detail.available.length} canChoose={maxQuantityFor(detail) > 0}
      onClose={() => setDetailId(null)} onSelect={() => {
        const id = detail.room.modelId;
        setDetailId(null);
        requestAnimationFrame(() => {
          const picker = document.getElementById(`room-${id}`)?.querySelector('select');
          picker?.scrollIntoView({ block: 'nearest' });
          picker?.focus({ preventScroll: true });
        });
      }}
      onResumeHold={id => { setDetailId(null); onResumeHold(id); }} />}
    {checkoutRooms && user && <BookingSheet user={user} rooms={checkoutRooms} criteria={{ ...criteria, rooms: checkoutRooms.length }} sandboxPayments={sandboxPayments} onClose={closeBooking}
      onFindRooms={() => {
        closeBooking(true);
        document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth' });
      }} onSuccess={showPayment} />}
  </main>
}
