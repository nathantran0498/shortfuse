import {currentGun,magazineSize} from '../weapons/loadout.js';
function write(node,value) {
  if(node.textContent!==String(value))node.textContent=value;
}
export function showVitals(player,root=document) {
  const el=id=>root.getElementById(id);
  for(const id of ['hp','armor']) {
    const number=el(id), value=Math.ceil(player[id]);
    if(number.textContent===String(value)) continue;
    write(number,value);
    number.parentElement.style.setProperty('--fill',value*(id==='hp'?1:2)+'%');
    number.parentElement.classList.toggle('low',id==='hp' && value<=25);
  }
}

export function weaponPanel(panel,keyLabel,art=id=>'assets/textures/'+id+'.webp?v=black1') {
  const el=id=>panel.getRootNode().getElementById(id);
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
  let lastSize;
  return (p,concealed=false)=>{
    const hidden=concealed||p.hp===0;
    if(panel.hidden!==hidden)panel.hidden=hidden;
    if(panel.hidden) return;
    const slot=p.motion.slot, gun=currentGun(p), item=p.guns[slot];
    const fan=slot===3 && p.motion.warFan,axe=slot===3 && p.motion.hatchet,keris=slot===3 && p.motion.keris;
    const id=gun?.id || (slot===4?'bomb':fan?'warfan':axe?'hatchet':keris?'keris':'knife');
    write(el('slot'),keyLabel('Digit'+slot));
    if(panel.dataset.id!==id) {
      panel.dataset.id=id;
      write(el('weapon'),gun?.name || (slot===4?'BOM':fan?'Gilded Spring - War Fan':axe?'Goldsmith - Hatchet':keris?'The Hive - Keris':'Dao găm'));
      image.hidden=!gun && !fan && !axe && !keris;
      if(fan) image.src='assets/textures/Gilded-Spring-War-Fan.webp';
      else if(keris) image.src='assets/textures/The-Hive-Keris.webp';
      else if(axe) image.src='assets/textures/Goldsmith-Hatchet.webp';
      else if(gun) image.src=art(id);
    }
    const size=gun?magazineSize(p,gun):1;
    if(size!==lastSize){
      lastSize=size;
      panel.style.setProperty('--cell',100/size+'%');
    }
    const status=p.motion.reloading?'Đang nạp':p.bolt?'Lên đạn':'';
    const action=slot===4?'Giữ '+keyLabel('Digit4')+' đặt · '+keyLabel('KeyG')+' thả':({Stab:axe?'Bổ mạnh':'Đâm mạnh',Slash:'Chém nhẹ',KnifeDraw:axe?'Rút rìu':'Rút dao'}[p.motion.active]||'Sẵn sàng');
    write(el('mag'),gun?(item.infinite?'∞':item.ammo):'');
    write(el('reserve'),item?.infinite?'':gun?(status||' / '+(item.reserve===Infinity?'∞':item.reserve)):action);
    panel.classList.toggle('loading',!!status);
    panel.classList.toggle('low',!!gun && item.ammo<=size*.25);
    panel.style.setProperty('--fill',(gun?item.ammo/size:1)*100+'%');
  };
}

