import {sand} from './sand.js';
export const keys=['Q','C','E','X'];
const ability=(name,price,text,max=1)=>({name,price,text,max});
export const agents={
  Scout:{role:'Initiator',color:'#76ebe0',
    Q:ability('Túi Mù',250,'Ném xa 12 m hoặc gần 6 m. Túi dính vào bề mặt đầu tiên. Sau 5 giây, đẩy lùi và giảm 50% tốc độ di chuyển, tốc độ bắn trong 2,25 giây ở bán kính 4,5 m. Bấm Q để kích nổ sớm sau khi bám 0,5 giây.'),
    C:ability('Drone Do Thám',300,'Lái drone mặt đất bằng WASD trong 8 giây. Rê chuột để quan sát. Drone có thể bị bắn hạ. Bấm C để thoát.'),
    E:ability('Bẫy Ảnh',0,'Ném bẫy tối đa 6,5 m. Bẫy ẩn sau 1,25 giây. Địch giẫm lên sẽ làm lộ những kẻ ở gần trong 2 giây sau 0,5 giây. Bán kính 5 m, hồi 45 giây.'),
    X:ability('Laser Bộc Phá',0,'Có 10 giây để bắn. Tia rộng 2,4 m, dài tối đa 18 m. Sau 1,5 giây, địch trúng tia mất 100 máu và lộ diện 2 giây. Đồng đội mất 65 máu.',8)},
  Bastion:{role:'Controller',color:'#ffb86b',
    Q:ability('Giáp Hợp Kim',300,'Kích hoạt ngay lớp hợp kim giảm 50% sát thương nhận vào trong 6 giây.'),
    C:ability('Kiên Cố',300,'Giữ chuột phải và rê ngang để xoay, nhấp trái để dựng tường dài 7 m, cao 2 m với 600 máu trong 45 giây. Súng gây sát thương thân lên tường.'),
    E:ability('Hạ Khói',250,'Chọn tối đa hai điểm trong 16 m rồi nhấn chuột phải. Khói bán kính 3,75 m tồn tại 16 giây. Một lượt miễn phí, hồi 45 giây.',2),
    X:ability('Vùng Chiến Tranh',0,'Chọn vùng bán kính 5,25 m trong tầm 16 m rồi nhấn chuột phải. Sau 2 giây, pháo kích 3 lần/giây trong 4 giây. Mỗi đòn gây 30 sát thương, đồng đội nhận 15.',8)},
  Myth:{role:'Vanguard',color:'#ffe56b',
    Q:ability('Hành Cước',300,'Kích hoạt giày công nghệ để tăng 35% tốc độ di chuyển trong 6 giây.'),
    C:ability('Bom Choáng',250,'Ném xa 13,5 m hoặc gần 6,75 m. Loé sáng sau khi va chạm 0,85 giây hoặc sau 2 giây trên không. Nhìn trực diện bị chói mắt 2,25 giây, quay đi giảm còn 0,65 giây.'),
    E:ability('Phi Bộ',0,'Sau 0,33 giây, bật lên cao 3 m. Hạ hai đối thủ để dùng lại.'),
    X:ability('Găng Tay Tăng Lực',0,'Tăng 35% tốc độ bắn và hồi 5 máu/giây đến hết ván. Sau khi trúng đòn, hồi máu tạm dừng 2 giây.',7)},
  Miro:{role:'Defender',color:'#d2adff',
    Q:ability('Robot Báo Động',250,'Đặt trong 6,5 m. Ẩn sau 1,25 giây. Phát hiện địch ở 4,5 m, báo cả đội rồi nổ sau 2,5 giây. Trong 3,75 m, gây tối đa 75 sát thương, đồng đội nhận tối đa 35.'),
    C:ability('Lựu Đạn Nổ',200,'Ném xa 13,5 m hoặc gần 6,75 m. Khi chạm đất, tạo vùng bán kính 4,5 m trong 5 giây. Gây 2 sát thương mỗi 0,1 giây lên địch và 1 sát thương mỗi 0,25 giây lên đồng minh.',2),
    E:ability('Máy Quay Trộm',0,'Gắn lên tường ở độ cao tối đa 2,75 m. Bấm E để xem hoặc thoát. Góc xoay 90°. Hồi 45 giây sau khi bị phá.'),
    X:ability('Thiết Bị Khoá Chân',0,'Đặt thiết bị 400 máu. Sau 10 giây, giảm 80% tốc độ di chuyển và tốc độ bắn của địch trong 24 m suốt 4 giây.',8)},
  Suture:{role:'Defender',color:'#bd9aff',
    Q:ability('Bẻ Cong Không Gian',250,'Tia rộng 2,25 m bay thẳng theo tâm ngắm, xuyên tường tối đa 10 m. Áp chế người trúng tia 4 giây và làm lộ địch 1 giây.'),
    C:ability('Bức Tường Vô Định',300,'Gắn vết rách lên tường. Địch đi qua sẽ báo động cả đội và dựng tường trong suốt không thể phá trong 6 giây.'),
    E:ability('Sợi Dây Thực Tại',0,'Neo tại chỗ. Chuột trái nối đồng đội trong 5 m, chuột phải nối bản thân. Trong 10 giây, bấm F để kéo người được nối về neo. Hồi 45 giây.'),
    X:ability('Thực Tế Ảo',0,'Đặt bản sao nhìn theo tâm ngắm. Sau 1,5 giây, nó canh gác trong 24 m. Khi thấy địch, bản sao bắn giả, làm lộ mục tiêu 2 giây rồi biến mất.',8)},
  Speare:{role:'Vanguard',color:'#edaa65',
    Q:ability('Cầu Choáng',300,'Ném cầu năng lượng. Sau lần chạm đầu tiên 0,4 giây, cầu nổ và làm choáng mọi người trong bán kính 4,25 m suốt 2,25 giây.'),
    C:ability('Nhiễu Loạn',250,'Sau khi chạm đất 0,45 giây, tạo vùng chắn tầm nhìn bán kính 3,75 m, cao 2,75 m trong 4,5 giây. Địch bên trong nghe tiếng nhiễu.'),
    E:ability('Tụ Hành',0,'Cất vũ khí và lướt 7 m theo hướng di chuyển. Nếu đứng yên hoặc giữ hai hướng đối nhau, lướt về trước. Hạ hai đối thủ để dùng lại.'),
    X:ability('Năng Lượng Tích Tụ',0,'Nhấp trái để khóa hướng. Sau 2 giây, làm choáng và giảm thính giác mọi người trong vùng dài 20 m, rộng 9 m phía trước trong 4,25 giây.',8)},
  Dune:{role:'Controller',color:'#f3c477',
    Q:ability('Tường Cát',300,'Dựng màn cát rộng 8 m, cao 3 m, tiến về trước 4,5 m/s. Nhấn Q lần nữa để dừng. Tường tan sau 10 giây.'),
    C:ability('Cát Lún',200,'Ném xa 12,5 m hoặc gần 6,25 m. Tạo vùng bán kính 4,75 m trong 6 giây. Giảm 65% tốc độ di chuyển và hạn chế lướt, bật nhảy.',2),
    E:ability('Bão Cát',250,'Ném xa 14 m hoặc gần 7 m. Cầu cát bám vào bề mặt đầu tiên rồi bung khói sau 0,45 giây. Bán kính 4,65 m, kéo dài 14,5 giây. Một lượt miễn phí, hồi 45 giây.',2),
    X:ability('Cát Càn Quét',0,'Dựng màn bão cát bán kính 15 m quanh vị trí hiện tại trong 20 giây. Băng qua sẽ bị Cận Thị 2,5 giây, tầm nhìn còn 7 m.',8)},
  Amore:{role:'Initiator',label:'Amoré',color:'#ff799f',
    Q:ability('Nước Hoa An Thần',250,'Xịt nước hoa ngay lập tức, giảm 65% độ tản đạn trong 4 giây.'),
    C:ability('Máy Xịt Tinh Dầu',300,'Gắn máy 80 máu lên tường cao tối đa 2,8 m. Sau 1 giây, máy khóa mọi địch trong góc 100° và tầm 12 m. Sau 1,5 giây, máy bắn tia 18 m/s, lặp lại mỗi 5 giây. Vật cản chặn tia. Người đầu tiên trúng bị mù 2 giây, nếu là địch còn bị lộ diện.'),
    E:ability('Khói Hương Quyến Rũ',0,'Đặt máy dưới đất, bấm E lần nữa để bung khói sau 0,45 giây. Khói bán kính 3,25 m tồn tại 12 giây. Người bước vào trừ Amoré cùng đội bị tăng 65% độ giật trong 2,25 giây. Hồi 45 giây từ lúc khói tan.'),
    X:ability('Nốt Hương Hoang Dại',0,'Khói lan trong 4 giây tới 15 m, cao 2,75 m và bị vật cản chặn lại. Địch trong khói và 2 giây sau khi ra bị Cận Thị, thấy đồng đội mang màu địch và có thể bắn họ với 30% sát thương. Khói tan khi hết ván hoặc 2 giây sau khi Amoré chết.',9)}
};
export const heroes=Object.keys(agents);
export const available=(picks,team)=>heroes.filter(h=>!picks[team].includes(h));
export function startKit(p,reset,defuse) {
  const old=reset?null:p.kit;
  p.kit={Q:old?.Q||0,C:old?.C||0,E:1+(old?.extra?1:0),extra:old?.extra||false,X:old?.X??(defuse?3:0),
    placed:{},refundable:{Q:0,C:0,E:0},calm:0,intoxicated:0,paranoia:0,quicksand:0,nearsight:0,suppressed:0,tether:0,cooldown:0,kills:0,dash:null,deaf:0,jammed:false,slow:0,armor:0,haste:0,stun:0,flash:0,regen:0,reveal:0,flight:0,boost:false,wait:2};
}
export const full=p=>agents[p.hero].X.max;
export function pointFor(p,event) {
  const k=p.kit;
  k.X=Math.min(full(p),k.X+1);
  if(event==='kill' && (p.hero==='Myth'||p.hero==='Speare') && !k.E && ++k.kills>=2) {k.E=1;k.kills=0;}
}
export function purchaseSkill(p,key) {
  const item=agents[p.hero][key],k=p.kit;
  if(!item?.price || p.cash<item.price || k[key]+(k.placed[key]||0)>=item.max || (key==='E' && k.extra)) return false;
  p.spent=(p.spent||0)+item.price;p.cash-=item.price;k[key]++;
  k.refundable[key]++;
  if(key==='E') k.extra=true;
  return true;
}
export function refundSkill(p,key) {
  const k=p.kit,item=agents[p.hero][key];
  if(!item?.price || !k.refundable[key] || !k[key]) return false;
  k.refundable[key]--;
  k[key]--;
  if(key==='E') k.extra=false;
  p.cash+=item.price;
  p.spent-=item.price;
  return true;
}
export function useSkill(p,key) {
  const k=p.kit;
  if(key==='X') k.X=0;
  else {
    // A recall restores the charge, never the right to sell it.
    if(k.refundable[key]) k.refundable[key]--;
    k[key]--;
    if(key==='E' && p.hero==='Suture') k.cooldown=45;
    if(key==='E' && agents[p.hero].E.max===2) {
      if(k.extra) k.extra=false;
      else k.cooldown=45;
    }
  }
}
export function tickKit(p,dt) {
  const k=p.kit;
  for(const key of ['calm','intoxicated','paranoia','deaf','nearsight','suppressed','tether','wait','slow','armor','haste','stun','flash','regen','reveal','cooldown','flight']) {
    if(!k[key]) continue;
    k[key]=k[key]<=dt+1e-8?0:k[key]-dt;
    if(!k[key] && key==='cooldown') k.E=1+Number(k.extra);
    if(!k[key] && key==='flight' && p.hp) p.rise=Math.sqrt(2*19*3*1.82/1.7*(k.quicksand?sand.slowFactor:1));
  }
  if(p.hp && k.boost && !k.regen) p.hp=Math.min(100,p.hp+5*dt);
}
// Concussion halves the current movement and firing rates, including buffs.
const speedFactor=kit=>(kit?.slow ? .2 : 1)*(kit?.stun ? .5 : 1);
export const pace=p=>(p.kit?.haste?1.35:1)*speedFactor(p.kit)*(p.kit?.quicksand?sand.slowFactor:1);
export const rate=p=>(p.kit?.boost?1.35:1)*speedFactor(p.kit);
