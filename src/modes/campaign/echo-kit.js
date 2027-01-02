import {spendCharge} from './echo-supplies.js';
import {aim,raised,d,ball} from './breach-path.js';

// Combat adaptations for the offline campaign. Slot order is also used by
// the NEXUS scanner, so replicas always inherit the same four actions.
export const kit={
  Myth:['haste','flash','jump','overdrive'],
  Miro:['alarm','pulse','camera','lock'],
  Bastion:['guard','wall','smoke','barrage'],
  Scout:['flash','scan','trap','beam'],
  Suture:['suppress','wall','dash','veil'],
  Speare:['stun','pulse','dash','shock'],
  Bruma:['mist','snare','smoke','storm'],
  Dune:['curtain','snare','smoke','sand'],
  Amore:['mist','spray','smoke','perfume'],
  Vitra:['guard','flash','dash','weaken'],
  Coda:['decoy','suppress','scan','shock'],
  Warden:['intercept','snare','trap','disarm']
};
export const guide={
  haste:'Tăng tốc chạy trong 6 giây',flash:'Ném lựu đạn chói',jump:'Bật cao vượt vật cản',overdrive:'Tăng tốc bắn và hồi máu tới hết pha',
  alarm:'Đặt bẫy báo động',pulse:'Kích nổ tại điểm ngắm',camera:'Đánh dấu địch quanh điểm ngắm',lock:'Khóa địch quanh mục tiêu',
  guard:'Hồi 35 giáp',wall:'Tạo màn chắn che tầm nhìn',smoke:'Phủ khói tại điểm ngắm',barrage:'Pháo kích diện rộng',
  scan:'Quét và đánh dấu địch',trap:'Đặt bẫy làm choáng',beam:'Bắn tia xuyên hàng địch',
  suppress:'Ngắt chiêu và làm gián đoạn địch',dash:'Lướt theo hướng nhìn',veil:'Che tầm nhìn và làm nhiễu địch',
  stun:'Làm choáng tại điểm ngắm',shock:'Chấn động gây choáng diện rộng',mist:'Làm mù tạm thời',snare:'Giữ chân và gây sát thương',
  storm:'Tạo bão che tầm nhìn và khống chế',curtain:'Dựng màn khói ngang',sand:'Quét cát làm mù và gây sát thương',
  spray:'Phun sương gây chói',perfume:'Tạo vùng làm mù và nhiễu loạn',weaken:'Gây suy yếu trong 8 giây',
  decoy:'Đánh lạc hướng bằng tín hiệu giả',intercept:'Bảo vệ cả đội khỏi sát thương trong 2 giây',disarm:'Vô hiệu hóa hỏa lực quanh mục tiêu'
};
export function observeTeam(g,h,dt){
  const p=g.me;if(!p.hp)return;
  h.samples+=dt;h[p.x<0?'left':'right']+=dt;
  if(g.party.filter(q=>q.hp&&d(q,p)<4).length>=3)h.stack+=dt;
  if(g.smoke.some(o=>d(o,p)<3.5))h.smoke+=dt;
  if(g.party.some(q=>q.saving||q.action?.startsWith?.('help')))h.rescue+=dt;
}
export function comm(g,line){
  if(!g.campaign||!line)return line;
  return line.replace(/^(MYTH|SCOUT|BASTION|MIRO)(?=\s+\/)/,name=>{
    const actor=g.party[['MYTH','SCOUT','BASTION','MIRO'].indexOf(name)];
    return (actor.hp?actor:g.party.find(p=>p.hp)||actor).hero.toUpperCase();
  });
}
const mid=e=>raised(e,e.eye*.84);
export function cast(g,p,key,target){
  const i='QCEX'.indexOf(key),x=i===3,kind=kit[p.hero][i];
  if(p.cd[key]>0||x&&(p.ultimate<p.ultMax||p.boost)||kind==='jump'&&p.air>.01)return false;
  const from=raised(p,p.eye),end=target?mid(target):aim(from,p.yaw,p.pitch,x?35:18);
  const hit=target?null:g.trace(from,end);
  const pos=target?end:aim(from,p.yaw,p.pitch,Math.max(.1,hit.t*(x?35:18)-.16));
  const r=x?9:kind==='scan'||kind==='camera'?10:4.5;
  switch(kind){
    case 'haste':p.haste=6;break;
    case 'jump':p.vy=9.8;break;
    case 'overdrive':p.boost=true;break;
    case 'flash':g.throwable(p,'flash',target);break;
    case 'guard':p.armor=Math.min(50,p.armor+35);g.emit('scan',{pos:from});break;
    case 'intercept':for(const ally of g.party)if(ally.hp)ally.inv=Math.max(ally.inv,2);g.emit('scan',{pos:from});break;
    case 'dash':
      for(let n=0;n<24;n++)g.nav.move(p,.18*Math.sin(p.yaw),.18*Math.cos(p.yaw));
      break;
    case 'trap':case 'alarm':
      p.trap={...pos,until:g.time+25};g.emit('scan',{pos});break;
    case 'curtain':case 'wall':case 'smoke':
      for(const offset of kind==='smoke'?[0]:[-3,0,3]){
        const q=aim(pos,p.yaw+Math.PI/2,0,offset);
        if(!offset||g.nav.sight(pos,q))g.smoke.push({...q,life:7});
      }
      g.emit('smoke',{pos});break;
    case 'beam':
      g.emit('cannon',{from,to:end});
      for(const e of g.enemies)if(e.hp&&ball(from,end,mid(e),1.25)<1)g.harm(e,'body',340,p,mid(e));
      if(hit?.target===g.boss)g.boss.hurt(g,hit.zone,540,p);
      break;
    default:{
      const scan=['scan','camera'].includes(kind);
      const power=({pulse:150,shock:120,barrage:320,sand:140,snare:45,storm:95})[kind]||0;
      if(['veil','storm','perfume'].includes(kind))g.smoke.push({...pos,life:6});
      g.emit(power?'blast':'scan',{pos,r});
      for(const e of g.enemies){
        if(!e.hp||d(e,pos)>r||(!scan&&!x&&!g.nav.sight(pos,mid(e))))continue;
        e.visible=x||scan?8:3;
        if(kind==='weaken')e.weakUntil=g.time+8;
        else if(kind==='decoy'){e.last={...pos};e.alert=5;e.cool=Math.max(e.cool,2)}
        else if(!scan&&!e.twin&&kind!=='barrage'){
          if(kind==='suppress'&&e.kit)e.kit.suppressed=4;
          e.flash=Math.max(e.flash,x?4.5:2.4);e.wind=0;
        }
        if(power)g.harm(e,'body',power,p,mid(e));
      }
      if(power&&hit?.target===g.boss)g.boss.hurt(g,hit.zone,power,p);
    }
  }
  spendCharge(g,p,key);
  if(!p.id)p.freeze=.36;
  g.emit('skill',{key,who:p});
  return true;
}
export function traps(g){
  for(const p of g.party){
    const q=p.trap;if(!q)continue;
    if(g.time>=q.until){p.trap=null;continue}
    if(!g.enemies.some(e=>e.hp&&d(e,q)<2.75&&g.nav.sight(q,mid(e))))continue;
    for(const e of g.enemies)if(e.hp&&d(e,q)<3.5&&g.nav.sight(q,mid(e))){
      e.visible=6;if(!e.twin)e.flash=3;
      g.harm(e,'legs',70,p,mid(e));
    }
    g.emit('blast',{pos:q,r:3.5});p.trap=null;
  }
}
