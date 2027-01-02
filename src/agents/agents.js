import {sand} from '../effects/sand.js';
export const keys=['Q','C','E','X'];
const ability=(name,price,text,max=1)=>({name,price,text,max});
export const agents={
  Scout:{role:'Initiator',color:'#76ebe0',
    Q:ability('Túi Mù',250,'Ném túi dính có thể kích nổ sớm. Vụ nổ đẩy lùi và làm choáng người ở gần.'),
    C:ability('Drone Do Thám',300,'Lái drone mặt đất để trinh sát. Đối thủ có thể bắn hạ drone.'),
    E:ability('Bẫy Ảnh',0,'Đặt bẫy ẩn. Khi địch giẫm lên, bẫy làm lộ cả nhóm địch ở gần.'),
    X:ability('Laser Bộc Phá',0,'Bắn laser xuyên tường, gây sát thương cho cả hai đội và làm lộ kẻ địch.',8)},
  Bastion:{role:'Controller',color:'#ffb86b',
    Q:ability('Giáp Hợp Kim',300,'Khoác giáp hợp kim để giảm sát thương nhận vào.'),
    C:ability('Kiên Cố',300,'Dựng tường chắn đường đi và đạn. Có thể xoay tường trước khi đặt.'),
    E:ability('Hạ Khói',250,'Thả khói che tầm nhìn tại các điểm đã chọn trên bản đồ.',2),
    X:ability('Vùng Chiến Tranh',0,'Gọi pháo kích liên tiếp vào vùng chỉ định, gây sát thương cho cả hai đội.',8)},
  Myth:{role:'Vanguard',color:'#ffe56b',
    Q:ability('Hành Cước',300,'Kích hoạt giày công nghệ để chạy nhanh hơn.'),
    C:ability('Bom Choáng',250,'Ném bom phát sáng gây chói mắt. Quay mặt đi để giảm độ chói.'),
    E:ability('Phi Bộ',0,'Bật nhảy lên cao. Hạ địch để hồi chiêu.'),
    X:ability('Găng Tay Tăng Lực',0,'Bắn nhanh hơn và tự hồi máu. Hồi máu tạm ngưng khi chịu sát thương.',7)},
  Miro:{role:'Defender',color:'#d2adff',
    Q:ability('Robot Báo Động',250,'Đặt robot tàng hình. Khi phát hiện địch, robot báo cho cả đội rồi phát nổ.'),
    C:ability('Lựu Đạn Nổ',200,'Ném lựu đạn tạo vùng nổ liên tục, gây sát thương cho cả hai đội.',2),
    E:ability('Máy Quay Trộm',0,'Gắn camera lên tường. Kích hoạt lại để quan sát từ xa.'),
    X:ability('Thiết Bị Khoá Chân',0,'Đặt thiết bị phát xung làm chậm kẻ địch và giảm tốc độ bắn của chúng.',8)},
  Suture:{role:'Defender',color:'#bd9aff',
    Q:ability('Bẻ Cong Không Gian',250,'Bắn tia xuyên tường, áp chế người trúng chiêu và làm lộ kẻ địch.'),
    C:ability('Bức Tường Vô Định',300,'Vẽ vết nứt ẩn trên tường, chỉ lộ khi địch đến gần. Khi địch đi qua, vết nứt báo động và dựng tường trong suốt không thể phá.'),
    E:ability('Sợi Dây Thực Tại',0,'Tạo điểm neo để kéo bản thân hoặc đồng đội đã nối dây trở về.'),
    X:ability('Kén Không Gian',0,'Bắn tia giam một kẻ địch trong kén. Khi chạm địa hình, tia bắt địch gần tâm nổ nhất, kể cả sau tường. Đồng đội của nạn nhân có thể phá kén để giải cứu.',8)},
  Speare:{role:'Vanguard',color:'#edaa65',
    Q:ability('Cầu Choáng',300,'Quả cầu nảy khi va chạm rồi phát nổ, làm choáng mọi người xung quanh.'),
    C:ability('Nhiễu Loạn',250,'Ném khối năng lượng tạo vùng che tầm nhìn. Kẻ địch bên trong nghe thấy tiếng nhiễu.'),
    E:ability('Tụ Hành',0,'Cất súng và lướt theo hướng di chuyển. Hạ địch để hồi chiêu.'),
    X:ability('Năng Lượng Tích Tụ',0,'Tích năng lượng rồi phóng sóng xung kích về phía trước, gây choáng và ù tai.',8)},
  Bruma:{role:'Controller',color:'#61e1ed',
    Q:ability('Sương Sớm',275,'Tung sương theo đường thẳng. Người trúng chiêu bị Cận Thị và giảm thính giác.'),
    C:ability('Áp Thấp',275,'Ném khí nén tạo vùng làm chậm. Sau một thoáng, hút người còn trong vùng về tâm và tiếp tục làm chậm họ.'),
    E:ability('Hạ Nhiệt',250,'Chọn điểm trên bản đồ để thả khói. Kẻ địch đi vào hoặc ra khỏi khói bị làm chậm.',2),
    X:ability('Mắt Bão',0,'Dựng vành bão quanh Bruma. Vành bão cách âm, che tầm nhìn, chặn đạn và vật phóng hai chiều. Đứng trong vành bão bị Cận Thị.',9)},
  Dune:{role:'Controller',color:'#f3c477',
    Q:ability('Tường Cát',300,'Đẩy tường cát về phía trước để che tầm nhìn. Tường dừng ở cuối đường hoặc khi tái kích hoạt.'),
    C:ability('Cát Lún',200,'Ném cầu cát tạo vùng cát lún làm chậm và hạn chế lướt, bật nhảy.',2),
    E:ability('Bão Cát',250,'Ném cầu cát bám vào bề mặt rồi bung khói che tầm nhìn.',2),
    X:ability('Cát Càn Quét',0,'Dựng bão cát quanh Dune. Ai băng qua màn cát đều bị Cận Thị.',8)},
  Amore:{role:'Defender',label:'Amoré',color:'#ff799f',
    Q:ability('Nước Hoa An Thần',250,'Xịt nước hoa lên bản thân để giảm độ tản đạn.'),
    C:ability('Máy Xịt Tinh Dầu',300,'Máy gắn tường tự nhắm bắn địch. Tinh dầu làm mù người trúng tia và làm lộ kẻ địch.'),
    E:ability('Khói Hương Quyến Rũ',0,'Đặt máy, sau khi rào mở có thể kích hoạt để phun khói. Khói làm súng giật mạnh hơn, trừ súng của Amoré cùng đội.'),
    X:ability('Nốt Hương Hoang Dại',0,'Amoré và đồng minh chỉ bị Cận Thị khi ở trong vùng hương. Địch bị Cận Thị và Hoang Tưởng, có thể gây sát thương cho đồng đội ngay cả khi vừa rời vùng.',9)},
  Vitra:{role:'Vanguard',color:'#64f5bc',
    Q:ability('Phản Quang',275,'Tạo khiên vô hiệu hóa hiệu ứng bất lợi đầu tiên nhận phải, sau đó khiên vỡ.'),
    C:ability('Quang Tiễn',275,'Ném mảnh quang năng phát nổ, làm mù những người nhìn vào nó. Nhấp chuột phải để bật hoặc tắt chế độ nảy.'),
    E:ability('Quang Xạ',0,'Đặt dấu mốc tại vị trí hiện tại. Tái kích hoạt để dịch chuyển về dấu mốc. Hạ địch để hồi chiêu.'),
    X:ability('Sóng Quang Học',0,'Vận sức rồi giải phóng sóng quang học, làm lộ vị trí kẻ địch và khiến chúng nhận thêm sát thương.',8)},
  Coda:{role:'Initiator',color:'#56ffde',
    Q:ability('Bước Chân Giả',200,'Thả đĩa phát tiếng chạy để đánh lạc hướng địch. Kích hoạt lại để dừng đĩa.',2),
    C:ability('Ngắt Mạch',300,'Ném bộ phát xung tạm vô hiệu hóa bẫy và thiết bị trinh sát của địch. Tường chắn được xung.'),
    E:ability('Dò Âm',0,'Bắn cảm biến bám bề mặt. Khi địch gây tiếng động, cả đội thấy vị trí phát âm trên bản đồ.'),
    X:ability('Dư Chấn',0,'Quét xuyên tường theo hình quạt. Vòng âm tại vị trí địch làm choáng những kẻ chưa kịp thoát ra.',8)},
  Warden:{role:'Defender',color:'#b889ff',
    Q:ability('Thiết Bị Đánh Chặn',300,'Gắn thiết bị lên sàn, tường hoặc trần rồi kích hoạt lại để bắn hạ vật phóng và thiết bị trinh sát của địch.'),
    C:ability('Bom Từ Trường',250,'Ném bom phát nổ khi chạm đất, trói chân kẻ địch trong vùng từ trường.'),
    E:ability('Cổng Từ',0,'Nối hai tường song song bằng một cổng ẩn. Cổng làm chậm kẻ địch đầu tiên đi qua và làm lộ chúng nếu cổng còn nguyên.'),
    X:ability('Tước Khí Giới',0,'Ném bom dính tạo vòng cảnh báo. Khi hết đếm ngược, sóng từ trường khóa súng chính và làm lộ kẻ địch trúng chiêu.',8)}
};
export const heroes=Object.keys(agents);
export const available=(picks,team)=>heroes.filter(h=>!picks[team].includes(h));
export function startKit(p,reset,defuse) {
  const old=reset?null:p.kit;
  p.kit={Q:old?.Q||0,C:old?.C||0,E:1+(old?.extra?1:0),extra:old?.extra||false,X:old?.X??(defuse?3:0),
    cocoon:0,reflect:0,weak:0,channel:0,placed:{},refundable:{Q:0,C:0,E:0},calm:0,intoxicated:0,paranoia:0,pressure:0,chill:0,cyclone:0,wildSight:0,mistSight:0,quicksand:0,nearsight:0,suppressed:0,tether:0,cooldown:0,kills:0,dash:null,deaf:0,jammed:false,slow:0,armor:0,haste:0,stun:0,flash:0,regen:0,reveal:0,flight:0,boost:false,wait:2};
}
export const full=p=>agents[p.hero].X.max;
export function pointFor(p,event) {
  const k=p.kit;
  k.X=Math.min(full(p),k.X+1);
  if(!k.refills && event==='kill' && agents[p.hero].role==='Vanguard' && !k.E && ++k.kills>=2) {k.E=1;k.kills=0;}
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
  if(key==='X') {
    k.X=0;
    k.refills?.X?.push(k.refillSeconds);
  }
  else {
    // A recall restores the charge, never the right to sell it.
    if(k.refundable[key]) k.refundable[key]--;
    k[key]--;
    // Both gate endpoints share one charge until the gate breaks.
    if(key==='E' && p.hero==='Warden') return;
    if(k.refills) {
      k.refills[key].push(k.refillSeconds??20);
      return;
    }
    if(key==='E' && p.hero==='Suture') k.cooldown=45;
    if(key==='E' && agents[p.hero].E.max===2) {
      if(k.extra) k.extra=false;
      else k.cooldown=45;
    }
  }
}
export function tickKit(p,dt) {
  const k=p.kit;
  if(k.refills && p.hp) for(const key of keys) {
    const queue=k.refills[key];
    if(!queue) continue;
    for(let i=0;i<queue.length;i++) queue[i]-=dt;
    while(queue.length && queue[0]<=1e-8) {
      queue.shift();
      const max=agents[p.hero][key].max;
      k[key]=key==='X'?max:Math.min(k[key]+1,max);
    }
  }
  for(const key of ['disarmed','gateSlow','magnet','weak','reflect','calm','intoxicated','paranoia','chill','mistSight','deaf','nearsight','suppressed','tether','wait','slow','armor','haste','stun','flash','regen','reveal','cooldown','flight']) {
    if(!k[key]) continue;
    k[key]=k[key]<=dt+1e-8?0:k[key]-dt;
    if(!k[key] && key==='cooldown') k.E=1+Number(k.extra);
    if(!k[key] && key==='flight' && p.hp) p.rise=Math.sqrt(2*19*3*1.82/1.7*(k.quicksand?sand.slowFactor:1));
  }
  if(p.hp && k.boost && !k.regen) p.hp=Math.min(p.maxHP??100,p.hp+5*dt);
}
// Concussion halves the current movement and firing rates, including buffs.
const speedFactor=kit=>(kit?.slow ? .2 : 1)*(kit?.stun ? .5 : 1);
export const pace=p=>p.kit?.cocoon || p.kit?.channel?0:(p.kit?.haste?1.35:1)*speedFactor(p.kit)*(p.kit?.gateSlow || p.kit?.chill || p.kit?.pressure ? .5 : 1)*(p.kit?.quicksand?sand.slowFactor:1);
export const rate=p=>(p.kit?.boost?1.35:1)*speedFactor(p.kit);
