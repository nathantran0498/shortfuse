import {agents,keys} from './agents.js?v=codaRig1';
import {satchelFuse,satchelReady} from './skills.js?v=codaRig1';

// Original monochrome silhouettes. All cutouts are transparent, including
// those inside the lenses, so the same asset works directly over the scene.
const solid=d=>`<path fill="#fff" fill-rule="evenodd" d="${d}"/>`;
const line=(d,w=3)=>`<path fill="none" stroke="#fff" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" d="${d}"/>`;
const eye=(x,y,r,w=3)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width="${w}"/>`;
const symbols={
  Coda:{
    Q:`<path fill="#fff" d="M7 24c-1-4-4-9-1-14 2-5 10-5 12 0 3 5-1 9-1 13zm1 3 9-1 1 4c0 6-9 7-10 1zm19 5c0-8-3-12 3-17 4-3 10 0 10 5 1 4-3 9-4 14zm-1 3 9 2-1 3c-2 6-10 4-9-1z"/><path d="M24 6v6m6-9v7m6-5v4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
    C:`<path stroke="#fff" stroke-linecap="round" stroke-width="3.5" fill="none" d="M8 24A16 16 0 0 1 32 10M40 24A16 16 0 0 1 16 38M8 40 40 8M17 25v-5m7-4v2m7 5v5m-7 2v2"/>`,
    E:`<g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"><path d="M41 16A19 19 0 1 1 27 5M35 22A11 11 0 1 1 22 13"/></g><path fill="#fff" d="M21 21 42 4 27 27z"/><circle cx="24" cy="24" r="4.6" fill="#fff"/>`,
    X:`<path fill="#fff" d="m24 2 4 22-4 22-4-22zM14 11l4 13-4 13-3-13zm20 0 3 13-3 13-4-13zM2 13l6 11-6 11zm44 0v22l-6-11z"/>`
  },
  Amore:{
    Q:line('M9 28Q9 21 16 21H24Q31 21 31 28V39L26 44H14L9 39Z M16 21V12H24V21 M15 7H25 M31 8L40 4 M32 13H44 M31 18L40 22')+solid('M20 24L26 32 20 40 14 32Z'),
    C:eye(16,26,10)+eye(16,26,4)+line('M5 11V6H23L29 12 M5 39V43H23L29 37 M28 20L41 10 M31 26H45 M28 32L41 41'),
    E:solid('M9 39L18 32H30L39 39V43H9Z M24 29Q2 28 4 14Q18 15 24 29 M24 29Q46 28 44 14Q30 15 24 29 M24 23Q14 12 24 3Q34 12 24 23')+line('M4 32L12 34M44 32L36 34'),
    X:line('M4 24Q24 0 44 24Q24 48 4 24Z M9 12L15 5 24 10 33 5 39 12 M9 36L15 43 24 38 33 43 39 36')+solid('M24 13L32 24 24 35 16 24Z M24 18L21 24 24 30 27 24Z')
  },
  Speare:{
    Q:eye(24,24,12)+solid('M25 3l3 8h-8zM25 45l-5-8h8zM3 24l8-4v8zM45 24l-8 4v-8zM26 14l-9 12h6l-2 8 10-13h-6z')+line('M8 8l5 5m22 22 5 5M8 40l5-5m22-22 5-5'),
    C:line('M6 15V9Q24 0 42 9V15M6 32v7q18 9 36 0v-7M3 24h7l4-7 5 14 6-21 5 27 5-18 3 5h7'),
    E:solid('M3 10h17l12 14-12 14H3l14-14zM24 6h7l15 18-15 18h-7l15-18z')+line('M3 20h5M3 28h5'),
    X:solid('M24 3l8 19-6-3v23h-4V19l-6 3zM13 11L3 40l7-4 6-20zM35 11l10 29-7-4-6-20z')+line('M13 39l3-10m19 10-3-10')
  },
  Dune:{
    Q:solid('M4 39V15Q10 5 16 12V35Z M19 34V10Q24 15 30 10V34Z M33 35V10L44 6V39Z')+line('M5 44Q23 37 43 44',2),
    C:line('M4 31C-1 20 46 19 44 31S9 42 11 32Q13 26 33 30T20 35')+solid('M20 4H28V15H35L24 25 13 15H20Z'),
    E:eye(24,24,18)+solid('M3 28Q15 8 29 19T44 16Q38 32 24 24T3 28 M9 33Q19 24 29 30T41 27Q32 40 24 34T9 33'),
    X:line('M3 18C9 4 42 4 45 17Q44 25 21 24T6 16Q13 10 35 15 M7 26Q15 32 37 26L29 33 15 34 25 42',4)+solid('M35 34L44 30 38 38 29 42Z')
  },
  Suture:{
    Q:eye(19,27,11)+solid('M11 34 18 24 46 3 25 31z M4 17 9 7 15 6 10 15z M30 39l10-9-1 7-9 6z'),
    C:solid('M4 10 21 4 15 21 21 25 14 42 4 38z M44 10 28 4 24 19 31 23 21 44 44 38z')+line('M24 8l-5 12 7 4-6 11',2),
    E:line('M6 29c0 16 26 20 26 2S14 22 14 12 29 2 34 9',4)+solid('M6 19l7 7-7 7-6-7z M35 3l10 10-10 10-10-10z M35 9l4 4-4 4-4-4z'),
    X:solid('M8 33l8-5 2-4-4-5V9l5-5h10l5 5v10l-4 5 2 4 8 5-16 10z M17 13v4l7 3 7-3v-4l-7 3z')+line('M9 9l-4 5v10l3 3M39 9l4 5v10l-3 3')
  },
  Scout:{
    Q:solid('M9 16h30v22l-4 4H13l-4-4z M13 20v4h7l4 4 4-4h7v-4H27l-3 3-3-3z M21 32h6v5h-6z')+
      line('M17 12l-4-5m11 4V3m7 9 4-5M5 20v11m38-11v11'),
    C:solid('M9 17h30l3 6v10H6V23z M15 25a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M20 25a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M4 36h11v5H4z M33 36h11v5H33z')+
      line('M13 14 8 7m27 7 5-7m-20 5h8M2 24v8m44-8v8'),
    E:solid('M2 22Q24-3 46 22 24 47 2 22Z M14 22a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M24 15l6 7-6 7-6-7z')+
      line('M9 35l15 8 15-8M24 4v3'),
    X:solid('M2 27 10 14h20l-8 8h-8l-5 8z M11 34 18 25h13l-5 5h-6l-2 11h-7l3-7z M25 22 44 3l-9 17z')+
      line('M31 11l1-7m8 20 5-1m-14 8 4 4')
  },
  Bastion:{
    Q:solid('M3 11 14 5l10 5 10-5 11 6-5 20-16 13L8 31z M9 14l4 14 9 7V15l-8-5z M26 15v20l9-7 4-14-5-4z M15 17l4 2v8l-3-2z M33 17l-4 2v8l3-2z'),
    C:solid('M2 15l11-5v29L2 34z M16 9l8-4 8 4v31l-8 3-8-3z M35 10l11 5v19l-11 5z M6 19l4-2v4l-4 2z M20 15l4-2 4 2v4l-4-2-4 2z M38 17l4 2v4l-4-2z M22 30h4v7h-4z'),
    E:solid('M3 34c-1-7 4-11 9-11 0-9 11-15 18-8 7-2 13 4 12 10 6 3 5 12 0 14H8z M8 30q10-8 20 0-11-3-20 3z M20 35q11-9 21-4-12 0-17 5z')+
      line('M6 17q1-10 12-11m7 0q6 0 10 4'),
    X:solid('M23 3h6l-6 23h-4zM36 7h5l-9 16h-4zM11 7h6l-3 14h-4z M7 21l10 10 7-3 6 3 12-10-7 14-11 4-11-4z')+
      line('M8 31C-7 43 17 44 24 44s31-1 16-13')
  },
  Myth:{
    Q:solid('M18 6h16l-6 15 7 6 8 2 3 6H24l-11-9z M20 23l5 4 3-2-5-4z M2 10h13l-1 4H6z M4 18h9l-1 4H8z M10 29l12 9h23l-3 4H20L7 33z'),
    C:solid('M24 1l5 14 12-8-7 13 13 4-14 5 8 12-13-7-4 13-5-14-12 8 7-13-13-4 14-5L7 7l13 7z M24 13l-8 11 8 11 8-11z M24 19l3 5-3 5-3-5z'),
    E:solid('M24 3 4 21l16-5v15l4 10 4-10V16l16 5z M4 25l12-4v6L7 30z M44 25l-12-4v6l9 3z M10 34l6-2 2 7-5 2z M38 34l-6-2-2 7 5 2z'),
    X:solid('M5 16l5-7 4 2 3-6 5 2 3-4 6 3 2 4 5-1 5 9-4 11-6 5H14L6 26z M13 14l2 8h3l-2-9z M21 10l1 11h3V10z M30 13l-2 9h3l3-9z M15 37h18v7H15z M21 39v3h6v-3z')
  },
  Miro:{
    Q:solid('M9 21l6-7h18l6 7v12l-6 5H15l-6-5z M14 22v8h20v-8z M17 24h4v4h-4z M27 24h4v4h-4z M15 41h6v4h-6z M27 41h6v4h-6z')+
      line('M17 14 13 6m18 8 4-8M6 13q-6 8-2 15m38-15q6 8 2 15'),
    C:solid('M17 11h11v6h-11z M12 19h20l6 8v11l-6 6H12l-5-6V27z M20 21v8H10v4h10v8h4v-8h10v-4H24v-8z')+
      line('M16 7h15l10 13m-13-9 5 6')+eye(11,8,5,2.5),
    E:solid('M3 11l6-4h30l6 4-6 9H9z M8 23h32l-4 9-12 10-12-10z M17 29a7 7 0 1 0 14 0 7 7 0 1 0-14 0 M21 29a3 3 0 1 0 6 0 3 3 0 1 0-6 0')+
      line('M6 33l-2 8h8m30-8 2 8h-8',2.5),
    X:solid('M17 10l7-7 7 7v24l-7 6-7-6z M22 13v15h4V13z M9 14l5 3v15l-5-4z M39 14l-5 3v15l5-4z')+
      line('M7 31Q-7 41 19 43m10 0q26-2 12-12M5 9l-2 7m40-7 2 7')
  }
};

export function skillIcon(hero,key) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true">${symbols[hero][key]}</svg>`;
}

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
  const right=kind==='laser'?null:kind==='wall'?'rotate':left==='toss'?'shortToss':left==='pin'?'confirm':left==='ally'?'self':'cancel';
  const label='Chuột trái '+actions[left][0]+(right?', chuột phải '+actions[right][0]:'');
  const width=right?126:64;
  const icon=(action,x,color)=>`<path data-action="${action}" transform="translate(${x} 5)"
    stroke="${color}" stroke-width="2.45" d="${actions[action][1]}"/>`;
  return hintBubble(width,label,`
      ${icon(left,7,'#86f8e1')}${mouse(37,false)}
      ${right?`<path d="M63 7v20" stroke="#667083"/>
        ${icon(right,71,right==='cancel'?'#ff9c9c':'#d5baff')}${mouse(100,true)}`:''}`);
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
    key==='E' && (pov.hero==='Myth'||pov.hero==='Speare') && !n?k.kills+'/2':'';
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
    const rearm=pov.hero==='Coda' && skills.owned(pov,'footdisc')?'Q':diffuser && !diffuser.trigger?'E':pov.hero==='Dune' && skills.owned(pov,'sandwall')?.moving?'Q':
      pov.hero==='Miro' && skills.owned(pov,'camera') && !skills.owned(pov,'camera').disabled?'E':'';
    const equipped=remote || active?.release?null:active?.kind;
    const state=[equipped,pov.hero,k.Q,k.C,k.E,k.X,Math.ceil(k.cooldown),k.kills,selected,rearm,
      satchel?.seconds,satchel?.show,satchel?.ready].join('|');
    if(state===last) return;
    kit.innerHTML=keys.map(key=>skillSlot(pov,key,key===selected,key===rearm,equipped,key==='Q' && satchel)).join('');
    last=state;
  };
}
