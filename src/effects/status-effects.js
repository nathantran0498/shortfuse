// Each value is the interval that starts a full circle, in seconds.
// Round-long effects have no timer.
import {sand} from './sand.js';
export const duration={disarmed:8,disarmWarning:6,magnet:2.25,gateSlow:1.5,reflect:8,weak:4,channel:2.25,calm:6,intoxicated:2.25,paranoia:2,deaf:4.25,quicksand:sand.slowTime,nearsight:sand.nearTime,suppressed:4,tether:10,shield:1.25,armor:6,haste:6,flight:.33,slow:4,reveal:2,regen:2,stun:2.25,flash:2.25,glance:.65};
const effects=[
  ['disarmWarning','Tước khí giới sắp quét',false,'M12 3 2 21h20ZM12 9v5m0 3v1'],
  ['disarmed','Khóa súng chính',false,'M3 3l18 18M4 8h4m4 0h9v4h-5M4 8v5h4l-1 5h4l1-4'],
  ['magnet','Trói từ trường',false,'M4 5v8a8 8 0 0016 0V5h-5v8a3 3 0 01-6 0V5ZM4 9h5m6 0h5'],
  ['gateSlow','Cổng từ · Chậm',false,'M4 3v18m16-18v18M4 12h16M8 8l4 4-4 4'],
  ['reflect','Phản Quang',true,'M12 2 3 6l2 9 7 7 7-7 2-9ZM12 6l3 6-3 5-3-5Z'],
  ['weak','Suy Yếu',false,'M9 3 3 6l2 10 6 6 1-8-3-2 6-9 6 3-2 10-3 3'],
  ['channel','Vận sức',true,'M12 3 6 12l6 9 6-9ZM4 7q-4 5 0 10M20 7q4 5 0 10'],
  ['calm','An thần',true,'M12 2v5m0 10v5M2 12h5m10 0h5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 12h.1'],
  ['intoxicated','Ngây ngất',false,'M6 21C2 13 14 12 8 4M13 21C6 14 22 9 15 2M18 21q-3-4 3-9'],
  ['paranoia','Hoang tưởng',false,'M2 8q10-6 20 0l-3 9-7 4-7-4zM6 10l4 3m8-3-4 3M12 5l-2 5 4 5-2 6'],
  ['quicksand','Cát lún',false,'M2 16q5-3 10 0t10 0M5 20q3-2 7 0t7 0M12 2v11M7 8l5 5 5-5'],
  ['nearsight','Cận thị',false,'M2 12Q12-3 22 12 12 27 2 12Z M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M3 3l18 18'],
  ['suppressed','Áp chế',false,'M3 3l18 18 M5 9a8 8 0 0 0 10 10 M9 5a8 8 0 0 1 10 10 M13 4l-2 5 M13 15l-2 5'],
  ['tether','Dây neo',true,'M12 3l3 3-3 3-3-3z M12 9v12 M3 13q9 15 18 0 M4 17l-1-4 4 1 M17 14l4-1-1 4'],
  ['shield','Bảo hộ',true,'M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z M8 12l3 3 5-6'],
  ['boost','Tăng lực',true,'M13 2 4 14h7l-1 8 10-13h-8Z'],
  ['armor','Giáp',true,'M12 2 3 6l2 10 7 6 7-6 2-10Z M12 7v9 M8 11h8'],
  ['haste','Tăng tốc',true,'M3 5l7 7-7 7 M12 5l7 7-7 7'],
  ['flight','Phi bộ',true,'M4 12l8-8 8 8 M5 18l7-7 7 7 M8 22h8'],
  ['flash','Chói mắt',false,'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0'],
  ['deaf','Giảm thính giác',false,'M3 3l18 18 M6 10a6 6 0 1 1 12 0 M15 14l-3 5a3 3 0 0 1-6-1 M10 11l2 3'],
  ['stun','Choáng',false,'M12 2l2.8 6.3L22 9l-5.4 4.7 1.5 7.1-6.1-3.6-6.1 3.6 1.5-7.1L2 9l7.2-.7Z'],
  ['lockWarning','Sắp bị khoá',false,'M12 2 1 21h22Z M12 9v5 M12 17v.2'],
  ['chill','Làm chậm',false,'M2 8h13a3 3 0 1 0-3-3M3 12h16a2 2 0 1 1-2 2M5 16h6a3 3 0 1 1-3 3'],
  ['slow','Khoá chân',false,'M5 10h14v11H5Z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3'],
  ['reveal','Bị lộ',false,'M2 12Q12-3 22 12 12 27 2 12Z M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0'],
  ['regen','Ngắt hồi',false,'M2 2l20 20 M9 4V2h6v7h7v6h-3 M15 19v3H9v-7H2V9h3']
];

export function effectFraction(p,key) {
  if(!p.hp) return 0;
  const k=p.kit;
  if(key==='nearsight' && (k.cyclone || k.wildSight)) return 1;
  if(key==='chill' && k.pressure) return Math.max(k.pressure/.8,k.chill?k.chill/k.chillDuration:0);
  if(key==='lockWarning') return k.lockWarning||0;
  if(key==='boost') return Number(k.boost);
  if(key==='regen' && !k.boost) return 0;
  const seconds=key==='shield'?p.shield:k[key];
  const total=k[key+'Duration'] || duration[key];
  return seconds>0?Math.min(1,seconds/total):0;
}

export function effectBar(container) {
  const nodes=effects.map(([key,label,positive,icon])=>{
    const badge=document.createElement('div');
    badge.className=positive?'buff':'debuff';
    badge.dataset.effect=key;
    badge.hidden=true;
    badge.innerHTML=`<svg viewBox="0 0 36 36" aria-hidden="true">
      <circle class="trackRing" cx="18" cy="18" r="16"/>
      <circle class="timeRing" cx="18" cy="18" r="16" pathLength="100" stroke-dasharray="100" transform="rotate(-90 18 18)"/>
      <path transform="translate(6 6)" d="${icon}"/>
    </svg><span>${label}</span>`;
    container.append(badge);
    return {key,badge,arc:badge.querySelector('.timeRing'),last:0};
  });
  return pov=>{
    for(const slot of nodes) {
      const fraction=effectFraction(pov,slot.key);
      if(fraction===slot.last) continue;
      slot.last=fraction;
      slot.badge.hidden=!fraction;
      slot.arc.style.strokeDashoffset=String((1-fraction)*100);
    }
  };
}
