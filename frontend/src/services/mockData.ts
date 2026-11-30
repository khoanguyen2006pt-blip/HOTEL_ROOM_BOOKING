import type { Booking, Room, SearchCriteria } from '../types/domain';

export const rooms: Room[] = [
  { id:'room-01', name:'The Signature Suite', type:'suite', label:'SIGNATURE SUITE', size:58, beds:'01 giường King', capacity:2, price:4850000, badge:'ĐƯỢC YÊU THÍCH', image:'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1400&q=85', amenities:['Ban công riêng','Bồn tắm đá','Minibar'], description:'Không gian suite riêng tư với ban công hướng thành phố, chất liệu gỗ ấm và phòng tắm đá tự nhiên.' },
  { id:'room-02', name:'The Garden Residence', type:'deluxe', label:'GARDEN DELUXE', size:42, beds:'01 giường King', capacity:2, price:3250000, badge:'HƯỚNG VƯỜN', image:'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=85', amenities:['Hướng vườn','Bồn tắm','Trà thủ công'], description:'Ánh sáng dịu và tầm nhìn ra khu vườn yên tĩnh cho những buổi sáng thong thả.' },
  { id:'room-03', name:'The Essential Room', type:'standard', label:'SUPERIOR ROOM', size:30, beds:'01 giường Queen', capacity:2, price:2180000, badge:'TỐI GIẢN', image:'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=85', amenities:['Bàn làm việc','Vòi sen mưa','Cà phê tại phòng'], description:'Thiết kế tối giản, tiện nghi được chọn lọc kỹ cho một kỳ nghỉ nhẹ nhàng.' },
  { id:'room-04', name:'The Corner Suite', type:'suite', label:'CORNER SUITE', size:64, beds:'01 giường King', capacity:3, price:5650000, badge:'GÓC THÀNH PHỐ', image:'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=85', amenities:['Góc nhìn đôi','Phòng khách riêng','Bồn tắm'], description:'Suite góc với phòng khách riêng và hai mặt cửa sổ nhìn xuống nhịp sống thành phố.' },
];

const today = new Date();
const ymd = (date: Date) => date.toISOString().slice(0,10);
export const initialCriteria = (): SearchCriteria => {
  const checkIn = new Date(today); checkIn.setDate(today.getDate()+7);
  const checkOut = new Date(checkIn); checkOut.setDate(checkIn.getDate()+3);
  return { checkIn:ymd(checkIn), checkOut:ymd(checkOut), guests:2, rooms:1, type:'all' };
};
export const sampleBookings: Booking[] = [
  { id:'b1', code:'AN-261128-041', customer:'Nguyễn Minh Anh', email:'minhanh@email.vn', roomNames:['The Signature Suite'], checkIn:'2026-12-02', checkOut:'2026-12-05', guests:2, total:14550000, status:'PENDING_PAYMENT', holdUntil:new Date(Date.now()+7*60_000).toISOString(), rooms:[{id:'br1',roomName:'The Signature Suite',roomCode:'S-08',status:'CONFIRMED',housekeeping:'CLEAN',occupancy:'VACANT',ready:true,assignedRoom:'S-08',inspectionComplete:false}] },
  { id:'b2', code:'AN-261127-038', customer:'Trần Quốc Bảo', email:'bao.tran@email.vn', roomNames:['The Garden Residence','The Essential Room'], checkIn:'2026-11-30', checkOut:'2026-12-03', guests:3, total:16290000, status:'IN_PROGRESS', rooms:[{id:'br2',roomName:'The Garden Residence',roomCode:'D-12',status:'CHECKED_IN',housekeeping:'CLEAN',occupancy:'OCCUPIED',ready:false,assignedRoom:'D-12',inspectionComplete:false},{id:'br3',roomName:'The Essential Room',roomCode:'E-03',status:'RELEASED',housekeeping:'DIRTY',occupancy:'VACANT',ready:false,assignedRoom:'E-03',inspectionComplete:false}] },
  { id:'b3', code:'AN-261127-035', customer:'Lê Hà My', email:'hamy@email.vn', roomNames:['The Garden Residence'], checkIn:'2026-12-01', checkOut:'2026-12-04', guests:2, total:9750000, status:'CONFIRMED', rooms:[{id:'br4',roomName:'The Garden Residence',roomCode:'D-05',status:'CONFIRMED',housekeeping:'DIRTY',occupancy:'VACANT',ready:false,assignedRoom:'D-05',inspectionComplete:false}] },
];

export function filterRooms(criteria: SearchCriteria) {
  const selected = rooms.filter(room => room.capacity >= criteria.guests && (criteria.type === 'all' || room.type === criteria.type));
  return selected;
}
