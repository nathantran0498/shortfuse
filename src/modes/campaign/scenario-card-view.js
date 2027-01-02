import {icon} from './scenario-card-art.js';
import {stages} from './scenario-stages.js';
import {agents} from '../../agents/agents.js';
import {skillIcon} from '../../ui/agent-symbols.js';

let nextId=0;
let ctx;
const serial=i=>String(i+1).padStart(2,'0');
// Keep the hotkey and the full localized skill name together, and balance line lengths.
function splitLines(text,size,width,skill){
 const tokens=(skill?text.replace(skill,'§'):text)
   .replace(/(\d) (m|giây|HP|giáp|viên|bậc|lượt|zombie|sát thương)(?= |[,.]|$)/g,'$1\u00a0$2').split(' ');
 ctx.font='600 '+size+'px "Be Vietnam", sans-serif';
 const space=ctx.measureText(' ').width;
 const words=tokens.map(t=>t.replace('§',skill));
 const widths=tokens.map(t=>ctx.measureText(t.replace('§','')).width);
 if(skill){
  ctx.font='800 '+size+'px "Be Vietnam", sans-serif';
  widths[tokens.findIndex(t=>t.includes('§'))]+=ctx.measureText(skill).width;
 }
 const n=words.length,fit=Array(n+1).fill(Infinity),end=Array(n);
 fit[n]=0;
 for(let i=n-1;i>=0;i--){
   let w=0;
   for(let j=i;j<n;j++){
     w+=widths[j]+(j>i?space:0);
     if(w>width)break;
     const cost=fit[j+1]+width*width+(width-w)**2;
     if(cost<fit[i]){fit[i]=cost;end[i]=j+1}
   }
 }
 if(!isFinite(fit[0]))return null;
 const lines=[];
 for(let i=0;i<n;i=end[i])lines.push(words.slice(i,end[i]).join(' ').replaceAll('\u00a0',' '));
 return lines;
}
export function vectorCard(o){
 ctx??=document.createElement("canvas").getContext("2d");
 const c=o.tint,uid='sf'+(++nextId)+'_',num=serial(o.id);
 const bound=!!o.key,footer=bound?(agents[o.agent].label||o.agent)+'  ·  '+o.style:o.group===14?'Dùng ngay':o.style;
 const ff='"Be Vietnam", sans-serif',label=o.title;
 const txt=(x,y,t,size,fw,fill,extra='')=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${fill}" font-weight="${fw}" font-size="${size}" ${extra}>${t}</text>`;
 const line=(path,color,sw=1,opacity=1)=>`<path d="${path}" fill="none" stroke="${color}" stroke-width="${sw}" opacity="${opacity}"/>`;
 let size=19,lines;
 for(;size>=14;size-=.5){
   lines=splitLines(o.body,size,346,o.skill);
   if(lines&&lines.length<=(size>17?5:6))break;
 }
 if(!lines||size<14)throw Error('Description does not fit '+o.title);
 const highlight=t=>bound?t.replace(o.skill,`<tspan class="abilityName" fill="${c}" font-weight="800">${o.skill}</tspan>`):t;
 const step=Math.min(1.41*size,119/Math.max(1,lines.length-1));
 ctx.font='800 16px "Be Vietnam", sans-serif';
 const iconX=200-ctx.measureText(footer).width/2-22;
 const badge=bound?`<g transform="translate(${iconX} 518) scale(.55)">${skillIcon(o.agent,o.key).replace(/^<svg[^>]*>|<\/svg>$/g,'')}</g>`:'';
 ctx.font='italic 800 36px "Be Vietnam", sans-serif';
 const titleSize=Math.min(36,Math.floor(36*346/ctx.measureText(label).width));
 const outline='M25 2H398V543L373 568H2V25Z';
 const ticks=Array.from({length:48},(_,i)=>`<path d="M200 58v${i%6?4:10}" stroke="${c}" stroke-width="${i%6?1.3:3}" opacity="${i%6?.34:.94}" transform="rotate(${i*7.5} 200 164)"/>`).join('');
 return `<svg class="face" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 570" role="img" aria-label="${label} · ${footer} · ${o.body}" font-family='${ff}'>
 <title>${label}</title><desc>${o.body}</desc>
 <defs>
 <clipPath id="${uid}clip"><path d="${outline}"/></clipPath>
 <linearGradient id="${uid}edge" x2="0.32" y2="1"><stop stop-color="${c}"/><stop offset=".58" stop-color="${c}" stop-opacity=".53"/><stop offset="1" stop-color="${c}"/></linearGradient>
 <radialGradient id="${uid}light" cx=".5" cy=".29" r=".55"><stop stop-color="${c}" stop-opacity=".23"/><stop offset=".64" stop-color="${c}" stop-opacity=".04"/><stop offset="1" stop-color="${c}" stop-opacity=".016"/></radialGradient>
 <pattern id="${uid}grid" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M22 0H0V22" stroke="${c}" fill="none" opacity=".092"/></pattern>
 </defs>
 <g clip-path="url(#${uid}clip)">
 <rect width="400" height="570" fill="#091929"/>
 <rect width="400" height="570" fill="url(#${uid}light)"/>
 <rect x="0" y="0" width="400" height="282" fill="url(#${uid}grid)"/>
 <path fill="${c}" opacity=".047" d="M0 57L108 164L0 271ZM400 57L292 164L400 271Z"/>
 ${line('M9 129V29L29 9H391V129M391 199V540L370 561H9V199',c,1,.38)}
 ${line('M21 270V221L78 164L21 107V55M379 270V221L322 164L379 107V55',c,1,.2)}
 ${line('M12 150L26 164L12 178M388 150L374 164L388 178',c,3,.57)}
 <path d="M0 135L10 145V183L0 193ZM400 135L390 145V183L400 193Z" fill="${c}"/>
 <path d="M28 2H114L107 9H21ZM372 568H286L293 561H379Z" fill="${c}"/>
 <path d="M24 41L29 28H34L29 41ZM32 41L37 28H42L37 41ZM40 41L45 28H50L45 41Z" fill="${c}"/>
 <text x="59" y="41" fill="${c}" font-size="14" font-weight="800" letter-spacing="1.35">${o.family.toLocaleUpperCase('vi')}</text>
 <text x="373" y="41" text-anchor="end" fill="${c}" font-size="15" font-weight="800" letter-spacing="1.2">${num}</text>
 <circle cx="200" cy="164" r="110" fill="none" stroke="${c}" opacity=".21"/>
 <circle cx="200" cy="164" r="92" fill="#081929" fill-opacity=".5" stroke="${c}" stroke-opacity=".37"/>
 ${ticks}
 ${line('M116 92Q140 61 183 55M217 273Q260 267 284 236',c,2.7,.96)}
 ${line('M45 164H88M312 164H355M74 158L80 164L74 170M326 158L320 164L326 170',c,1.8,.77)}
 <g transform="translate(125 89) scale(1.5)">${icon(o.id,c)}</g>
 ${txt(200,325,label,titleSize,800,'#fff9e9','font-style="italic" letter-spacing="-1"')}
 ${line('M57 346H184M216 346H343',c,1,.4)}
 <path d="M193 346L200 342L207 346L200 350Z" fill="${c}"/>
 ${lines.map((t,i)=>txt(200,425+(i-(lines.length-1)/2)*step+size*.36,highlight(t),size,600,'#d7e5ee','class="description"')).join('')}
 <path fill="${c}" fill-opacity=".095" d="M10 503H390V539L369 560H10Z"/>
 ${line('M19 503H381',c,1,.47)}
 ${badge}${txt(bound?218:200,537,footer,16,800,c,bound?'':'letter-spacing=".8"')}
 <path fill="${c}" opacity=".82" d="M22 522L29 531L22 540ZM378 522L371 531L378 540Z"/>
 </g>
 ${line(outline,'url(#'+uid+'edge)',3)}
 </svg>`;
}

export function showCardDraft(hero,stage,next,offers,choose){
  const $=id=>document.getElementById(id);
  $('cardHeading').textContent='Chọn 1 trong 2 thẻ';
  $('cardRoute').textContent=hero+' · '+stage+(next?' → '+next:'');
  $('cardChoices').replaceChildren(...offers.map((c,i)=>{
    const b=document.createElement('button');
    b.type='button';b.dataset.chip=String(i);
    b.innerHTML=vectorCard(c);b.setAttribute('aria-label',c.title+' · '+c.body);
    b.onclick=()=>choose(i);
    return b;
  }));
  $('cardDraft').hidden=false;
}

const sockets=new WeakMap();
export function cardSlots(p){
  // One card per stage. Damage totals can change every frame.
  const cached=sockets.get(p);
  if(cached?.count===p.cards.length)return cached.html;
  const slots=Array.from({length:stages.length},(_,i)=>{
    const c=p.cards[i];
    if(!c)return '<i class="cardSocket" aria-label="Chưa chọn"></i>';
    return '<i class="cardSocket filled" data-member="'+p.slot+'" data-card="'+i+'" style="--tone:'+c.tint+'" aria-label="'+c.title+' · '+c.body+'"><svg viewBox="0 0 100 100">'+icon(c.id,c.tint)+'</svg></i>';
  }).join('');
  const html='<span class="cardSlots">'+slots+'</span>';
  sockets.set(p,{count:p.cards.length,html});
  return html;
}
// A virtual pointer keeps the browser's mouse lock during combat. The shop uses its native cursor.
export function cardHover(s,root=document){
  const board=root.getElementById('board'),tip=root.getElementById('cardTip'),cursor=root.getElementById('tabCursor');
  let x,y,active,hovered;
  function refresh(){
    const locked=!!document.pointerLockElement;
    cursor.hidden=!locked;
    if(locked)cursor.style.transform='translate('+x+'px,'+y+'px)';
    const target=root.elementFromPoint(x,y)?.closest('[data-member]');
    if(hovered!==target){
      hovered?.classList.remove('inspecting');
      hovered=target;
      hovered?.classList.add('inspecting');
    }
    const card=target&&s.party[+target.dataset.member].cards[+target.dataset.card];
    if(card!==active){
      active=card;
      tip.hidden=!card;
      tip.innerHTML=card?vectorCard(card):'';
    }
    if(!card)return;
    const w=tip.offsetWidth,h=tip.offsetHeight;
    const row=target.parentElement.getBoundingClientRect();
    // Keep all slots visible when moving between them.
    tip.style.left=Math.max(4,row.right+14+w>innerWidth?row.left-w-12:row.right+10)+'px';
    tip.style.top=Math.max(4,Math.min(row.top+(row.height-h)*.5,innerHeight-h-6))+'px';
  }
  function move(e){
    if(board.hidden)return;
    if(document.pointerLockElement){
      x=Math.min(innerWidth-1,Math.max(0,x+e.movementX));
      y=Math.min(innerHeight-1,Math.max(0,y+e.movementY));
    }else{x=e.clientX;y=e.clientY;}
    refresh();
  }
  window.addEventListener('mousemove',move);
  function close(){
    tip.hidden=cursor.hidden=true;
    hovered?.classList.remove('inspecting');
    hovered=active=null;
    tip.replaceChildren();
  }
  return {open(){x=innerWidth/2;y=innerHeight/2;},refresh,close,dispose(){window.removeEventListener('mousemove',move);close()}};
}
