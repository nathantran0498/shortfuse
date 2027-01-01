import {keyLabel,bindingRevision} from '../core/controls.js';
import {agents,keys} from '../agents/agents.js';
import {satchelFuse,satchelReady,droneTime,laserTime,effectWindow} from '../agents/skills.js';
import {optics} from '../agents/vitra/vitra.js';
import {sand} from '../effects/sand.js';
import {duration,effectFraction} from '../effects/status-effects.js';

import {skillIcon} from './agent-symbols.js';
export {skillIcon};

// The highlighted half of each mouse is the button to press.
const mouse=(x,right)=>`<g transform="translate(${x} 6)">
  <rect x="0" y="0" width="15" height="22" rx="7" stroke-width="1.6"/>
  <path d="M0 10h15M7.5 0v10" stroke-width="1.5"/>
  <path d="M1 9V7a6 6 0 0 1 6-6v8Z" fill="currentColor" stroke="none"
    transform="${right?'translate(15 0) scale(-1 1)':'translate(0 0)'}"/>
</g>`;
// Mouse gestures are driven by the equipped action, never by a remote camera,
// passive effect or the button used to detonate an already placed device.
const actions={
  throwPrism:['ném','M3 18Q12 -8 22 13m-6-1 6 1 1-6M2 18l2-3 2 3-2 3Z'],
  bounce:['bật chế độ nảy','M2 6 10 18 21 4M14 5l7-1 1 7M3 21h18'],
  bounceOn:['tắt chế độ nảy','M2 6 10 18 21 4M14 5l7-1 1 7M14 18l3 3 5-6'],
  toss:['ném xa','M3 18Q12 -8 22 13m-6-1 6 1 1-6M2 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0'],
  shortToss:['ném gần với 50% lực','M3 18Q9 3 15 16m-5-1 5 1 1-5M2 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 21h7'],
  place:['đặt','M12 2v13m-6-6 6 6 6-6M3 16v5h18v-5'],
  rotate:['giữ và rê ngang để xoay tường','M5 9a9 9 0 0 1 15-2l2 3m0-6v6h-6M19 15a9 9 0 0 1-15 2l-2-3m0 6v-6h6'],
  mount:['gắn lên tường','M2 12h13m-6-6 6 6-6 6M20 2v20'],
  drive:['điều khiển drone','M8 6h8q4 0 5 5l1 7q-1 4-6-2H8q-5 6-6 2l1-7q1-5 5-5M6 11h4M8 9v4m7-1h.2M18 10h.2'],
  fire:['bắn','M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M1 12h6m10 0h6M12 1v6m0 10v6'],
  ally:['nối đồng đội','M2 12h19m-7-7 7 7-7 7'],
  self:['nối bản thân','M3 9h12a6 6 0 0 1 0 12H9M9 3 3 9l6 6'],
  pin:['chọn hoặc bỏ điểm','M12 22S4 14 4 10a8 8 0 0 1 16 0q0 4-8 12ZM9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0'],
  confirm:['xác nhận','M3 12l6 6L21 5'],
  cancel:['huỷ','M5 5l14 14M19 5 5 19']
};
const clicks={
  interceptor:'place',magnet:'toss',gate:'mount',disarm:'toss',
  prism:'throwPrism',prismBounce:'throwPrism',optic:'fire',
  footdisc:'place',interrupter:'toss',sensor:'fire',aftershock:'fire',
  shockorb:'toss',scrambler:'toss',surge:'fire',
  atomizer:'mount',perfume:'place',wild:'fire',
  mistJet:'fire',pressure:'toss',coldSmoke:'pin',cyclone:'place',
  sandwall:'place',quicksand:'toss',sandorb:'toss',sandstorm:'place',
  satchel:'toss',drone:'drive',trap:'toss',laser:'fire',
  wall:'place',smoke:'pin',barrage:'pin',flash:'toss',
  alarm:'place',grenade:'toss',camera:'mount',lock:'place',
  warp:'fire',rift:'mount',tether:'ally',cocoon:'fire'
};
function mouseHint(kind) {
  const left=clicks[kind];
  if(!left) return '';
  const right=['pressure','magnet','disarm'].includes(kind)?'cancel':kind==='prism'?'bounce':kind==='prismBounce'?'bounceOn':kind==='laser'?null:kind==='wall'?'rotate':left==='toss'?'shortToss':left==='pin'?'confirm':left==='ally'?'self':'cancel';
  const label='Chuột trái '+actions[left][0]+(right?', chuột phải '+actions[right][0]:'');
  const width=right?126:64;
  const icon=(action,x,color)=>`<path data-action="${action}" transform="translate(${x} 5)"
    stroke="${color}" stroke-width="2.45" d="${actions[action][1]}"/>`;
  return hintBubble(width,label,`
      ${icon(left,7,'#86f8e1')}${mouse(37,false)}
      ${right?`<path d="M63 7v20" stroke="#667083"/>
        ${icon(right,71,right==='bounceOn'?'#64f5bc':right==='cancel'?'#ff9c9c':'#d5baff')}${mouse(100,true)}`:''}`,undefined,kind==='laser');
}

function hintBubble(width,label,content,border='#c1afff',timed=false) {
  const track=timed?`<g transform="translate(7 32)">
    <rect width="${width-14}" height="4" rx="2" fill="#445069"/>
    <rect class="${timed==='effect'?'effectFill':'recastFill'}" width="${width-14}" height="4" rx="2" fill="#79f7da"/>
  </g>`:'';
  return `<svg class="skillHint${width===64?' single':''}" viewBox="0 0 ${width} ${timed?50:43}" role="img" aria-label="${label}" fill="none">
    <path d="M9 1H${width-9}q8 0 8 8v${timed?24:17}q0 8-8 8H${width/2+7}l-7 7-7-7H9q-8 0-8-8V9q0-8 8-8Z"
      fill="#101929" fill-opacity=".96" stroke="${border}" stroke-width="1.4"/>
    <g stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">${content}</g>${track}
  </svg>`;
}

function satchelHint(ready) {
  const color=ready?'#86f8e1':'#8591a3';
  return hintBubble(64,ready?'Bấm '+keyLabel('KeyQ')+' để kích nổ Túi Mù':'Chờ Túi Mù sẵn sàng',`
    <g data-action="detonate" color="${color}" stroke-width="2">
      <rect x="7" y="7" width="21" height="21" rx="4"/>
      ${keyText('Q',17,22)}
      <path d="M46 5l2 8 8-4-4 8 6 4-9 1-2 7-4-7-9 1 6-6-5-7 8 3Z" fill="${color}" fill-opacity=".24"/>
    </g>`,color,true);
}

const repeatActions={
  interceptor:['Bấm Q để đánh chặn','M12 3 3 7l3 10 6 4 6-4 3-10ZM7 12l3 3 7-7'],
  footdisc:['Bấm Q để dừng đĩa','M6 6h12v12H6z'],
  sandwall:['Bấm Q để dừng tường cát','M8 5v14m8-14v14'],
  anchor:['Bấm E để trở về dấu mốc','M9 5l-6 6 6 6M3 11h12a6 6 0 0 1 0 12'],
  tether:['Bấm F để kéo về neo','M12 3l3 3-3 3-3-3zM12 9v12M3 13q9 15 18 0'],
  drone:['Bấm C để thoát drone','M10 3H4v18h6m-2-9h13m-6-6 6 6-6 6']
};
function keyText(action,x,y) {
  const text=keyLabel('Key'+action);
  return `<text x="${x}" y="${y}" text-anchor="middle" font-size="${Math.min(15,29/text.length)}" font-weight="800" fill="currentColor" stroke="none">${text}</text>`;
}
function repeatHint(kind,key,ready) {
  const [label,path]=repeatActions[kind];
  const color=ready?'#86f8e1':'#8591a3';
  const action=kind==='tether'?'F':key;
  return hintBubble(64,label.replace('Bấm '+action,'Bấm '+keyLabel('Key'+action)),`<g data-action="${kind}" stroke="${color}" stroke-width="2">
    <rect x="7" y="6" width="22" height="22" rx="4"/>
    ${keyText(action,18,22)}
    <path transform="translate(34 5)" d="${path}"/></g>`,color,true);
}

const buffs={Bastion:'armor',Vitra:'reflect',Amore:'calm',Myth:'haste'};
function effectHint(meta,effect) {
  return hintBubble(64,meta.name+' đang có hiệu lực',`
    <g data-buff="${effect}" stroke="#8dffbd" stroke-width="2.1">
      <circle cx="15" cy="17" r="9"/><path d="M15 11v6l4 2"/>
    </g>
    <text x="43" y="22" text-anchor="middle" font-size="14" font-weight="800" fill="white" stroke="none"></text>`,
    '#8dffbd','effect');
}

function refillLabel(k,key) {
  const left=k.refills[key]?.[0];
  return left>0?Math.ceil(left)+'s':'';
}

export function skillSlot(pov,key,selected,reactivate,equipped,satchel,repeat,effect) {
  const meta=agents[pov.hero][key],k=pov.kit,n=k[key],ultimate=key==='X';
  const cells=Array.from({length:meta.max},(_,i)=>i<n?'<i class="filled"></i>':'<i></i>').join('');
  const note=satchel?.seconds?satchel.seconds+'s':reactivate?'↻':k.refills?refillLabel(k,key):key==='E' && k.cooldown?Math.ceil(k.cooldown)+'s':
    key==='E' && agents[pov.hero].role==='Vanguard' && !n?k.kills+'/2':'';
  return `<div class="skillSlot${selected?' selected':''}" aria-label="${keyLabel('Key'+key)} · ${meta.name} · ${n}/${meta.max}">
    ${satchel?.show?satchelHint(satchel.ready):repeat?repeatHint(repeat,key,!k.suppressed && !k.stun):selected && n?mouseHint(equipped):effect?effectHint(meta,effect):''}
    ${skillIcon(pov.hero,key)}<small>${note}</small>
    <div class="${ultimate?'ultPoints':'charges'}">${cells}</div>
    <kbd>${keyLabel('Key'+key)}</kbd>
  </div>`;
}

export function abilityBar(kit) {
  let last='',fill,timers=[];
  function progress(bar,value) {
    const left=Math.max(0,Math.min(1,value));
    bar.setAttribute('transform','scale('+left+' 1)');
    bar.setAttribute('fill',left<=.2?'#ff916f':'#79f7da');
  }
  return (pov,skills,active,remote)=>{
    kit.hidden=!pov.hp;
    if(kit.hidden) return;
    const k=pov.kit,selected=active?.release?null:active?.key||remote?.key;
    const bag=pov.hero==='Scout' && skills.owned(pov,'satchel');
    const satchel=bag && {
      seconds:bag.flying?0:Math.ceil(satchelFuse-bag.age-1e-8),
      show:!remote && (!active || active.kind==='satchel'),
      ready:satchelReady(bag) && !k.suppressed && !k.stun && !active?.release
    };
    let rearm='',repeat='',fraction=1;
    const owned=kind=>skills.owned(pov,kind);
    if(pov.hero==='Warden') {
      const dock=owned('interceptor');
      if(dock && dock.activateAt==null && !dock.disabled && !dock.reserved && dock.age>=.75) {
        rearm='Q';repeat='interceptor';
      }
    } else if(pov.hero==='Scout') {
      if(remote?.kind==='drone') {
        rearm='C';repeat='drone';fraction=1-remote.age/droneTime;
      } else if(active?.kind==='laser' && !active.release) fraction=active.time/laserTime;
      else if(bag && !bag.flying) fraction=1-bag.age/satchelFuse;
    } else if(pov.hero==='Vitra') {
      const mark=owned('anchor');
      if(mark) {rearm='E';repeat='anchor';fraction=1-mark.age/optics.mark;}
    } else if(pov.hero==='Suture') {
      const tether=skills.tetherFor?.(pov);
      if(tether && tether.owner===pov) {rearm='E';repeat='tether';fraction=1-tether.age/duration.tether;}
    } else if(pov.hero==='Coda') {
      const disc=owned('footdisc');
      if(disc) {rearm='Q';repeat='footdisc';fraction=1-disc.travel/disc.limit;}
    } else if(pov.hero==='Dune') {
      const wall=owned('sandwall');
      if(wall?.moving) {rearm='Q';repeat='sandwall';fraction=1-wall.traveled/sand.wallTravel;}
    } else if(pov.hero==='Amore') {
      const device=owned('perfume');
      if(device && !device.reserved && !device.disabled && !device.trigger) rearm='E';
    } else if(pov.hero==='Miro') {
      const camera=owned('camera');
      if(camera && !camera.reserved && !camera.disabled) rearm='E';
    }
    const equipped=remote || active?.release?null:active?.bounce?'prismBounce':active?.kind;
    // Adjacent mouse hints are wider than one slot. Keep the equipped action legible.
    if(equipped || (remote && repeat!=='drone')) repeat='';
    const buff=buffs[pov.hero];
    const effects={Q:buff && k[buff]>0?buff:null,E:k.flight>0?'flight':null,X:k.channel>0?'channel':null};
    // Multiple charges can share one slot. Show the next effect to expire.
    const windows={};
    for(const o of skills.objects||[]) {
      if(o.owner!==pov) continue;
      const window=effectWindow(o);
      if(!window || window.seconds>=windows[o.kind]?.seconds) continue;
      effects[o.key]=o.kind;
      windows[o.kind]=window;
    }
    const state=[bindingRevision,k.refills && keys.map(key=>refillLabel(k,key)).join(','),effects.Q,effects.C,effects.E,effects.X,equipped,pov.hero,k.Q,k.C,k.E,k.X,Math.ceil(k.cooldown),k.kills,selected,rearm,repeat,
      !!k.suppressed,!!k.stun,satchel?.seconds,satchel?.show,satchel?.ready].join('|');
    if(state!==last) {
      kit.innerHTML=keys.map(key=>skillSlot(pov,key,key===selected,key===rearm,equipped,
        key==='Q' && satchel,key===rearm && repeat,effects[key])).join('');
      fill=kit.querySelector?.('.recastFill');
      timers=Array.from(kit.querySelectorAll?.('[data-buff]')||[],node=>{
        const bubble=node.ownerSVGElement;
        return {effect:node.dataset.buff,bar:bubble.querySelector('.effectFill'),label:bubble.querySelector('text')};
      });
      last=state;
    }
    if(fill) progress(fill,fraction);
    for(const {effect,bar,label} of timers) {
      progress(bar,windows[effect]?.fraction??effectFraction(pov,effect));
      const seconds=windows[effect]?.seconds??k[effect];
      const text=(seconds<1?(Math.ceil(seconds*10)/10).toFixed(1):Math.ceil(seconds-1e-8))+'s';
      if(label.textContent!==text) label.textContent=text;
    }
  };
}
