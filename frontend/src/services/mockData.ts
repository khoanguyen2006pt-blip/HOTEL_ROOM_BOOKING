import type { Booking, Room, SearchCriteria } from '../types/domain';

export const rooms: Room[] = [
  { id:'room-01', name:'The Signature Suite', type:'suite', label:'SIGNATURE SUITE', size:58, beds:'01 giường King', capacity:2, price:4850000, badge:'ĐƯỢC YÊU THÍCH', image:'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1400&q=85', amenities:['Ban công riêng','Bồn tắm đá','Minibar'], description:'Không gian suite riêng tư với ban công hướng thành phố, chất liệu gỗ ấm và phòng tắm đá tự nhiên.' },
  { id:'room-02', name:'The Garden Residence', type:'deluxe', label:'GARDEN DELUXE', size:42, beds:'01 giường King', capacity:2, price:3250000, badge:'HƯỚNG VƯỜN', image:'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=85', amenities:['Hướng vườn','Bồn tắm','Trà thủ công'], description:'Ánh sáng dịu và tầm nhìn ra khu vườn yên tĩnh cho những buổi sáng thong thả.' },
  { id:'room-03', name:'The Essential Room', type:'standard', label:'SUPERIOR ROOM', size:30, beds:'01 giường Queen', capacity:2, price:2180000, badge:'TỐI GIẢN', image:'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=85', amenities:['Bàn làm việc','Vòi sen mưa','Cà phê tại phòng'], description:'Thiết kế tối giản, tiện nghi được chọn lọc kỹ cho một kỳ nghỉ nhẹ nhàng.' },
  { id:'room-04', name:'The Corner Suite', type:'suite', label:'CORNER SUITE', size:64, beds:'01 giường King', capacity:3, price:5650000, badge:'GÓC THÀNH PHỐ', image:'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=85', amenities:['Góc nhìn đôi','Phòng khách riêng','Bồn tắm'], description:'Suite góc với phòng khách riêng và hai mặt cửa sổ nhìn xuống nhịp sống thành phố.' },
  {
    id: 'room-05', name: 'The City Nook', type: 'standard', label: 'SUPERIOR DOUBLE',
    size: 19, beds: '01 giường đôi', capacity: 2, price: 790_000, badge: 'GỌN GÀNG',
    image: 'https://images.unsplash.com/photo-1702255489644-392758161f1f?auto=format&fit=crop&w=1200&q=80',
    amenities: ['Wi-Fi', 'Ghế đọc sách', 'Vòi sen'],
    description: 'Phòng nhỏ có ghế cạnh cửa sổ, phù hợp cho một kỳ nghỉ ngắn trong thành phố.',
  },
  {
    id: 'room-06', name: 'The Twin Studio', type: 'standard', label: 'SUPERIOR TWIN',
    size: 23, beds: '02 giường đơn', capacity: 2, price: 1_050_000, badge: 'HAI GIƯỜNG ĐƠN',
    image: 'https://images.unsplash.com/photo-1648383228240-6ed939727ad6?auto=format&fit=crop&w=1200&q=80',
    amenities: ['Bàn làm việc', 'Rèm cản sáng', 'Tủ lạnh nhỏ'],
    description: 'Hai giường tách riêng và một bàn làm việc cho bạn bè đi cùng hoặc khách đi công tác.',
  },
  {
    id: 'room-07', name: 'The Courtyard Queen', type: 'standard', label: 'SUPERIOR QUEEN',
    size: 26, beds: '01 giường Queen', capacity: 2, price: 1_390_000, badge: 'HƯỚNG SÂN TRONG',
    image: 'https://images.unsplash.com/photo-1760573776062-7d2a7baeb49d?auto=format&fit=crop&w=1200&q=80',
    amenities: ['Ấm đun nước', 'Vòi sen mưa', 'Đèn đọc sách'],
    description: 'Phòng hướng sân trong, với đèn ngủ ánh ấm và giường Queen cho hai người.',
  },
  {
    id: 'room-08', name: 'The Parkside Triple', type: 'standard', label: 'SUPERIOR TRIPLE',
    size: 29, beds: '01 đôi + 01 đơn', capacity: 3, price: 1_780_000, badge: 'PHÒNG BA KHÁCH',
    image: 'https://images.unsplash.com/photo-1669664863985-ac4a81e7483e?auto=format&fit=crop&w=1200&q=80',
    amenities: ['Tủ quần áo', 'Bàn ăn nhỏ', 'Wi-Fi'],
    description: 'Một giường đôi và một giường đơn cho nhóm ba người muốn ở cùng phòng.',
  },
  {
    id: 'room-09', name: 'The Skyline Deluxe', type: 'deluxe', label: 'CITY DELUXE',
    size: 36, beds: '01 giường King', capacity: 2, price: 2_690_000, badge: 'HƯỚNG THÀNH PHỐ',
    image: 'https://images.unsplash.com/photo-1755613708939-d572099433ab?auto=format&fit=crop&w=1200&q=80',
    amenities: ['Cửa sổ lớn', 'Máy pha cà phê', 'Ghế thư giãn'],
    description: 'Giường King và góc ngồi sát cửa sổ với tầm nhìn ra thành phố.',
  },
  {
    id: 'room-10', name: 'The Family Deluxe', type: 'deluxe', label: 'FAMILY DELUXE',
    size: 49, beds: '02 giường đôi', capacity: 4, price: 3_890_000, badge: 'PHÒNG GIA ĐÌNH',
    image: 'https://images.unsplash.com/photo-1776500587913-6e55907a738e?auto=format&fit=crop&w=1200&q=80',
    amenities: ['Góc ngồi', 'Tủ lạnh nhỏ', 'Rèm cản sáng'],
    description: 'Phòng có hai giường đôi và góc ngồi cạnh cửa sổ, phù hợp với gia đình bốn người.',
  },
  {
    id: 'room-11', name: 'The Panorama Suite', type: 'suite', label: 'PANORAMA SUITE',
    size: 80, beds: '01 King + sofa giường', capacity: 4, price: 6_890_000, badge: 'TẦM NHÌN TOÀN CẢNH',
    image: 'https://images.unsplash.com/photo-1771328756051-dff10c3feaab?auto=format&fit=crop&w=1200&q=80',
    amenities: ['Phòng khách riêng', 'Máy pha cà phê', 'Cửa sổ toàn cảnh'],
    description: 'Suite dành cho tối đa bốn khách, với phòng khách riêng để ngắm thành phố.',
  },
  {
    id: 'room-12', name: 'The Grand Residence', type: 'suite', label: 'TWO-BEDROOM RESIDENCE',
    size: 108, beds: '02 King + sofa giường', capacity: 6, price: 8_900_000, badge: 'HAI PHÒNG NGỦ',
    image: 'https://images.unsplash.com/photo-1675409145919-277c0fc2aa7d?auto=format&fit=crop&w=1200&q=80',
    amenities: ['Hai phòng tắm', 'Bàn ăn sáu chỗ', 'Phòng khách riêng'],
    description: 'Hai phòng ngủ riêng và khu sinh hoạt chung cho gia đình hoặc nhóm tối đa sáu người.',
  },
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
