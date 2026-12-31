import {uv} from './scenario-stages.js';
import {concealed} from './scenario-hunters.js';

export const gardenGlyphs={
  uv:'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M12 7a5 5 0 1 0 .01 0',
  flower:'M12 3C6-2 3 6 6 9c-8 0-5 9 0 8-1 7 7 6 7 1 4 6 11-1 5-5 8-3 1-11-3-6ZM12 9a3 3 0 1 0 .01 0',
  beam:'M2 3h8l-2 5H4zM14 3h8l-2 5h-4zM5 11 3 20h6l-2-9m10 0-2 9h6l-2-9',
  seed:'M12 2 3 8l3 10 6 4 6-4 3-10zM3 8l9 4 9-4m-9 4v10M7 6l5 2 5-2',
  lift:'M3 4v16h18V4M12 2v13m-5-5 5 5 5-5'
};
export const gardenSigns=['Buồng UV','Tán hoa','Đường quang dẫn','Thang nâng'];
export function gardenTask(s){
  const d=s.garden,u=s.uv;
  const pad='máy UV '+(u.index?'B':'A');
  const immune='Khi chưa có UV, quái tàng hình ở trạng thái vô định hình và miễn sát thương.';
  if(d.tutorial)return {icon:'uv',title:'Bước lên máy UV A',stat:'Đứng trong vòng 0,85 s',bar:u.progress/uv.charge,
    hint:'Đi theo mũi tên tím. '+immune};
  if(d.needsLight)return {icon:'flower',title:u.active?'Bắn lõi vàng':'Đánh thức hoa',count:d.flowers.filter(f=>!f.hp).length,total:3,
    hint:u.active?'Ngắm vào tâm hoa đang mở. Mỗi lõi giữ lại sát thương đã nhận.':
      u.cooldown?'Hoa đã khép. Chờ máy UV tiếp theo sáng lên.':'Bước lên '+pad+' để hoa mở trong '+uv.expose+' giây.'};
  if(d.wave===2&&!d.done)return {icon:'beam',title:'Dẫn sáng tới thang',stat:d.linked+' / '+d.required+' tia kết nối',bar:d.progress,
    hint:d.required===1?'Còn một mình, chỉ cần theo một vòng sáng.':d.linked===2?'Theo hai vòng sáng đang di chuyển. UV giúp tăng tốc.':'Mỗi người đứng một vòng. Lạc nhịp chỉ tạm dừng tiến độ.'};
  if(d.wave===3){
    if(d.core)return {icon:'seed',title:'Nhặt lõi Alpha',hint:'Chạy qua tinh thể rơi tại nơi Alpha bị hạ.'};
    if(d.carrier)return {icon:'lift',title:'Đưa lõi tới thang',hint:d.carrier===s.me?'Bước vào vòng tròn ở cuối nhà kính để gắn lõi.':'Yểm trợ '+d.carrier.hero+' mang lõi tới thang nâng.'};
    if(d.arrived)return {icon:'lift',title:'Tập kết trên thang',count:d.aboard,total:s.party.filter(p=>p.hp).length,hint:'Tất cả người còn sống cần lên thang để xuống HIVEMIND.'};
    if(!d.powered)return {icon:'seed',title:'Hạ Stalker Alpha',hint:u.active?'Tập trung bắn Alpha. Né ngang khi thấy vệt tím.':u.cooldown?'Chờ máy UV tiếp theo sáng lên. Alpha đang miễn sát thương.':'Alpha miễn sát thương ngoài xung UV. Bật '+pad+' khi nó xuất hiện.'};
  }
  if(s.mobs.some(concealed))return {icon:'uv',title:u.cooldown?'Chờ UV hồi':'Bước lên '+pad,hint:immune};
  return {icon:'clear',title:'Dọn sạch nhà kính',hint:u.active?'Bắn quái vừa hiện hình trước khi UV tắt.':'Né đường lao màu tím. Sau khi hồi, một máy UV sẽ sáng ngẫu nhiên.'};
}
