import {currentGun} from './loadout.js?v=armory1';

const el=id=>document.getElementById(id);
function write(node,value) {
  if(node.textContent!==String(value)) node.textContent=value;
}

export function showClock(time,planted) {
  const clock=document.querySelector('#hud time');
  write(clock,String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0'));
  clock.classList.toggle('planted',planted);
  clock.classList.toggle('urgent',time<=10);
}

export function showVitals(player) {
  for(const id of ['hp','armor']) {
    const number=el(id), value=Math.ceil(player[id]);
    if(number.textContent===String(value)) continue;
    write(number,value);
    number.parentElement.style.setProperty('--fill',value*(id==='hp'?1:2)+'%');
    number.parentElement.classList.toggle('low',id==='hp' && value<=25);
  }
}

export function createWeaponPanel(panel) {
  panel.innerHTML=`
    <div class="weaponTitle"><kbd id="slot"></kbd><span id="weapon"></span></div>
    <div class="weaponArt" aria-hidden="true">
      <img alt="" hidden>
      <svg viewBox="0 0 80 28" class="blade"><path d="m1 16 10-6 33-3 1-5h3l1 6 24-2 5 2-1 7-28 1-1 6h-3l-1-5-30 3z"/></svg>
      <svg viewBox="0 0 80 30" class="device"><path d="M32 6V2h16v4M26 7h28v21H26zM32 13h16m-16 5h4m2 0h4m2 0h4m-16 5h4m2 0h4m2 0h4" stroke="currentColor" stroke-width="2.5" fill="none"/></svg>
    </div>
    <div id="ammo"><b id="mag"></b><span id="reserve"></span></div>
    <div class="bar"></div>`;
  const image=panel.querySelector('img');
  return p=>{
    if(panel.hidden!==(p.hp===0)) panel.hidden=p.hp===0;
    if(panel.hidden) return;
    const slot=p.motion.slot, gun=currentGun(p), item=p.guns[slot];
    const id=gun?.id || (slot===4?'bomb':'knife');
    if(panel.dataset.id!==id) {
      panel.dataset.id=id;
      write(el('slot'),slot);
      write(el('weapon'),gun?.name || (slot===4?'BOM':'Dao găm'));
      image.hidden=!gun;
      if(gun) image.src='models/'+id+'.webp?v=rounds1';
      panel.style.setProperty('--cell',100/(gun?.capacity || 1)+'%');
    }
    const status=p.motion.reloading?'Đang nạp':p.bolt?'Lên đạn':'';
    const action=slot===4?'Giữ 4':({Stab:'Đâm mạnh',Slash:'Chém nhẹ',KnifeDraw:'Rút dao'}[p.motion.active]||'Sẵn sàng');
    write(el('mag'),gun?item.ammo:'');
    write(el('reserve'),gun?(status||' / '+item.reserve):action);
    panel.classList.toggle('loading',!!status);
    panel.classList.toggle('low',!!gun && item.ammo<=gun.capacity*.25);
    panel.style.setProperty('--fill',(gun?item.ammo/gun.capacity:1)*100+'%');
  };
}

export function createKillFeed(container,viewer) {
  container.setAttribute('role','log');
  container.setAttribute('aria-label','Hạ gục');
  function tag(p) {
    const node=document.createElement('span');
    node.textContent=p.name;
    node.className=p.team?'red':'blue';
    if(p===viewer) node.classList.add('self');
    return node;
  }
  function add(killer,victim) {
    const row=document.createElement('div'), gun=currentGun(killer);
    const art=document.createElement('span');
    art.className='killWeapon';
    if(gun) {
      const icon=new Image();
      icon.alt='';
      icon.src='models/'+gun.id+'.webp?v=rounds1';
      art.append(icon,gun.name);
    } else {
      art.innerHTML='<svg viewBox="0 0 80 28" aria-hidden="true"><path d="m1 16 10-6 33-3 1-5h3l1 6 24-2 5 2-1 7-28 1-1 6h-3l-1-5-30 3z"/></svg>Dao găm';
    }
    if(killer===viewer || victim===viewer) row.className='involved';
    row.append(tag(killer),art,tag(victim));
    row.remaining=4;
    container.prepend(row);
    if(container.childElementCount>4) container.lastElementChild.remove();
  }
  function advance(dt) {
    for(let i=container.childElementCount-1;i>=0;i--) {
      const row=container.children[i];
      row.remaining-=dt;
      if(row.remaining<=0) row.remove();
    }
  }
  return {add,advance,clear:()=>container.replaceChildren()};
}
