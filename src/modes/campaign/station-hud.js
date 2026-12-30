import {trainSeconds,stops} from './station-layout.js';
import {distance} from '../../maps/arena.js';

export const stationSigns=['Sảnh bán vé','Trạm biến áp','Tuyến Bắc','Sân ga 02'];
export const stationGlyphs={
  pass:'M3 6h18v13H3zM3 10h18M6 14h5m4 1h3',
  reader:'M4 5v14h8V5zM7 9h2m6 0q3 3 0 6m3-9q6 6 0 12',
  bolt:'M14 2 4 14h7l-1 8 10-13h-7z',
  drone:'M7 9h10v6H7zM2 5h6m8 0h6M5 5v5l2 2m12-7v5l-2 2M9 15v4h6v-4m-3-4v2',
  signal:'M6 3h12v14H6zM12 17v5M9 22h6M10 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M10 13h4',
  train:'M5 4q7-3 14 0v13H5zM5 11h14M12 4v7M8 14h1m6 0h1M8 17l-3 5m11-5 3 5M7 20h10'
};
export function stationTask(s){
  const m=s.station;
  if(m.boarding){
    const b=m.boarding;
    return {icon:'train',title:'Đã lên tàu · '+b.aboard+'/'+b.total,
      hint:!s.me.hp||b.committed?'Đang đợi tổ đội vào toa':'Đi lên bậc vàng ở cửa giữa'};
  }
  if(m.done||m.arrived&&s.remaining)return {icon:'clear',title:'Dọn sạch sân ga',hint:'Còn '+s.remaining+' zombie'};
  if(m.wave===0)return m.pass?{icon:'reader',title:'Quét thẻ điều độ',hint:'Quầy phía Đông · Mở trạm điện'}:
    {icon:'pass',title:'Tìm thẻ điều độ',hint:'Kiểm tra quầy vé phía Tây'};
  if(m.wave===1){
    const bot=m.switches.find(q=>q.operator&&q.operator!==s.me);
    return {icon:'bolt',title:'Khôi phục điện',count:m.charged,switches:m.switches,
      hint:bot?bot.operator.hero+' đang đóng cầu dao '+bot.id:'Tránh ray nhấp nháy · Tiến độ được giữ'};
  }
  if(m.wave===2){
    if(!m.active)return {icon:'drone',title:'Khởi động drone',hint:'Vận chuyển pin tới trạm phía Bắc'};
    return {icon:'drone',title:m.blocked?'Dọn đường cho drone':m.escorted?'Hộ tống drone':'Quay lại vòng sáng',
      hint:m.blocked?'Hạ zombie trong vòng đỏ':m.escorted?'Giữ đội trong bán kính 4 m':'Cần ít nhất một đồng đội ở gần',
      danger:!m.running,bar:m.fraction,stat:'Còn '+Math.ceil(distance(m.drone,stops.socket))+' m'};
  }
  if(!m.active)return {icon:'signal',title:'Gọi tàu cứu hộ',hint:'Bàn điều độ · Tuyến GREENHOUSE'};
  if(m.arrived)return {icon:'train',title:'Cửa đang mở',hint:'Sân ga 02'};
  const boss=s.mobs.some(z=>z.type==='butcher'&&z.hp);
  return {icon:'train',title:'Giữ sân ga 02',stat:'Tàu đến sau',seconds:Math.ceil(trainSeconds-m.elapsed),
    bar:m.fraction,hint:boss?'Hạ Butcher · Né sang bên khi hắn bổ đao':'Chặn bầy zombie tới khi tàu dừng'};
}
