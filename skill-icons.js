import {agents,keys} from './agents.js?v=vitra78';
import {satchelFuse,satchelReady} from './skills.js?v=vitra78';

import {skillIcon} from './agent-symbols.js?v=vitra78';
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
  prism:'throwPrism',prismBounce:'throwPrism',optic:'fire',
  footdisc:'place',interrupter:'toss',sensor:'fire',aftershock:'fire',
  shockorb:'toss',scrambler:'toss',surge:'fire',
  atomizer:'mount',perfume:'place',wild:'fire',
  sandwall:'place',quicksand:'toss',sandorb:'toss',sandstorm:'place',
  satchel:'toss',drone:'drive',trap:'toss',laser:'fire',
  wall:'place',smoke:'pin',barrage:'pin',flash:'toss',
  alarm:'place',grenade:'toss',camera:'mount',lock:'place',
  warp:'fire',rift:'mount',tether:'ally',echo:'place'
};
function mouseHint(kind) {
  const left=clicks[kind];
  if(!left) return '';
  const right=kind==='prism'?'bounce':kind==='prismBounce'?'bounceOn':kind==='laser'?null:kind==='wall'?'rotate':left==='toss'?'shortToss':left==='pin'?'confirm':left==='ally'?'self':'cancel';
  const label='Chuột trái '+actions[left][0]+(right?', chuột phải '+actions[right][0]:'');
  const width=right?126:64;
  const icon=(action,x,color)=>`<path data-action="${action}" transform="translate(${x} 5)"
    stroke="${color}" stroke-width="2.45" d="${actions[action][1]}"/>`;
  return hintBubble(width,label,`
      ${icon(left,7,'#86f8e1')}${mouse(37,false)}
      ${right?`<path d="M63 7v20" stroke="#667083"/>
        ${icon(right,71,right==='bounceOn'?'#64f5bc':right==='cancel'?'#ff9c9c':'#d5baff')}${mouse(100,true)}`:''}`);
}

function hintBubble(width,label,content,border='#c1afff') {
  return `<svg class="skillHint${width===64?' single':''}" viewBox="0 0 ${width} 43" role="img" aria-label="${label}" fill="none">
    <path d="M9 1H${width-9}q8 0 8 8v17q0 8-8 8H${width/2+7}l-7 7-7-7H9q-8 0-8-8V9q0-8 8-8Z"
      fill="#101929" fill-opacity=".96" stroke="${border}" stroke-width="1.4"/>
    <g stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">${content}</g>
  </svg>`;
}

function satchelHint(ready) {
  const color=ready?'#86f8e1':'#8591a3';
  return hintBubble(64,ready?'Bấm Q để kích nổ Túi Mù':'Chờ Túi Mù sẵn sàng',`
    <g data-action="detonate" color="${color}" stroke-width="2">
      <rect x="7" y="7" width="21" height="21" rx="4"/>
      <circle cx="17" cy="17" r="5"/><path d="M19 19l4 4"/>
      <path d="M46 5l2 8 8-4-4 8 6 4-9 1-2 7-4-7-9 1 6-6-5-7 8 3Z" fill="${color}" fill-opacity=".24"/>
    </g>`,color);
}

export function skillSlot(pov,key,selected,reactivate,equipped,satchel) {
  const meta=agents[pov.hero][key],k=pov.kit,n=k[key],ultimate=key==='X';
  const cells=Array.from({length:meta.max},(_,i)=>i<n?'<i class="filled"></i>':'<i></i>').join('');
  const note=satchel?.seconds?satchel.seconds+'s':reactivate?'↻':key==='E' && k.cooldown?Math.ceil(k.cooldown)+'s':
    key==='E' && agents[pov.hero].role==='Vanguard' && !n?k.kills+'/2':'';
  return `<div class="skillSlot${selected?' selected':''}" aria-label="${key} · ${meta.name} · ${n}/${meta.max}">
    ${satchel?.show?satchelHint(satchel.ready):selected && n?mouseHint(equipped):''}
    ${skillIcon(pov.hero,key)}<small>${note}</small>
    <div class="${ultimate?'ultPoints':'charges'}">${cells}</div>
    <kbd>${key}</kbd>
  </div>`;
}

export function abilityBar(kit) {
  let last='';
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
    const diffuser=pov.hero==='Amore' && skills.owned(pov,'perfume');
    const rearm=pov.hero==='Vitra' && skills.owned(pov,'anchor')?'E':pov.hero==='Coda' && skills.owned(pov,'footdisc')?'Q':diffuser && !diffuser.trigger?'E':pov.hero==='Dune' && skills.owned(pov,'sandwall')?.moving?'Q':
      pov.hero==='Miro' && skills.owned(pov,'camera') && !skills.owned(pov,'camera').disabled?'E':'';
    const equipped=remote || active?.release?null:active?.bounce?'prismBounce':active?.kind;
    const state=[equipped,pov.hero,k.Q,k.C,k.E,k.X,Math.ceil(k.cooldown),k.kills,selected,rearm,
      satchel?.seconds,satchel?.show,satchel?.ready].join('|');
    if(state===last) return;
    kit.innerHTML=keys.map(key=>skillSlot(pov,key,key===selected,key===rearm,equipped,key==='Q' && satchel)).join('');
    last=state;
  };
}
