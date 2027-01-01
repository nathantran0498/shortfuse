import {keyLabel} from '../core/controls.js';
import {guns,store} from '../weapons/loadout.js';
import {stages,targetKills,transitionSeconds} from '../modes/pvp/tdm.js';

const el=id=>document.getElementById(id);
function write(node,value) {
  if(node.textContent!==value) node.textContent=value;
}

export function createPortHud(game,player,choose) {
  const panel=el('portPicker'),list=el('portGuns'),change=el('portChange');
  const clock=document.querySelector('#hud time'),label=el('clockLabel'),total=el('portTotal');
  const ours=player.team,enemy=1-ours;
  let lastPhase=0;
  function open() {
    if(lastPhase!==game.phase) {
      lastPhase=game.phase;
      const {weapons,armor}=game.stage;
      el('portPhase').textContent='PHASE '+game.phase+' / '+stages.length;
      el('portArmor').textContent=armor?store[armor].name+'  +'+store[armor].armor:'Không giáp';
      list.replaceChildren(...weapons.map((id,i)=>{
        const b=document.createElement('button'),g=guns[id];
        b.type='button';
        b.innerHTML=`<span><kbd data-key-code="Digit${i+1}">${keyLabel('Digit'+(i+1))}</kbd>${g.name}</span>
          <img alt="" src="assets/textures/${id}.webp?v=black1">
          <small>${g.damage.body} sát thương thân <b>${g.capacity} / ∞</b></small>`;
        b.onclick=()=>choose(id);
        return b;
      }));
    }
    for(const [i,b] of [...list.children].entries()) {
      const id=game.stage.weapons[i];
      b.setAttribute('aria-pressed',player.guns[guns[id].slot]?.id===id);
    }
    panel.hidden=false;
  }
  function update(home) {
    write(clock,'PHASE '+game.phase);
    write(label,'ĐẾN '+targetKills+' MẠNG');
    write(total,'TỔNG  '+game.total[ours]+'  –  '+game.total[enemy]);
    el('portSwap').toggleAttribute('hidden',!home || !panel.hidden || !game.live);
    change.toggleAttribute('hidden',!game.seconds);
    if(!game.seconds) return;
    const next=stages[game.phase];
    write(el('portTally'),'PHASE '+game.phase+'   ·   '+game.kills[ours]+' – '+game.kills[enemy]);
    write(el('portNext'),'Phase '+(game.phase+1)+' sau '+Math.ceil(game.seconds)+'s');
    write(el('portGear'),next.weapons.map(id=>guns[id].name).join('   /   ')+'   ·   '+store[next.armor].name);
    change.style.setProperty('--remaining',game.seconds/transitionSeconds);
  }
  return {open,update,close(){panel.hidden=true;},get picking(){return !panel.hidden;}};
}
