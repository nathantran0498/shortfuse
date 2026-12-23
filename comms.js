import {agents} from './agents.js?v=vitra78';
import {avatar} from './avatars.js';

function speakerRow(p,player) {
  const row=document.createElement('div');
  const enemy=p.team!==player.team;
  row.className='commRow';
  row.dataset.side=enemy?'enemy':p===player?'self':'ally';
  const portrait=avatar(p.hero);
  portrait.alt='';
  const name=document.createElement('strong');
  name.textContent=agents[p.hero].label||p.hero;
  const tag=document.createElement('span');
  tag.textContent=enemy?'ĐỊCH':p===player?'BẠN':'';
  const graph=document.createElement('canvas');
  graph.width=180;graph.height=30;
  graph.setAttribute('aria-hidden','true');
  row.append(portrait,name,tag,graph);
  const ctx=graph.getContext('2d');
  ctx.fillStyle=enemy?'#ff8e90':p===player?'#ffcb86':'#75eeff';
  const bins=new Uint8Array(96);
  function draw(analyser) {
    analyser.getByteFrequencyData(bins);
    ctx.clearRect(0,0,180,30);
    // Give the low speech frequencies more space than the upper harmonics.
    let from=1;
    for(let i=0;i<30;i++) {
      const to=from+1+Math.floor(i/6);
      let peak=0;
      for(;from<to;from++) peak=Math.max(peak,bins[from]);
      const half=1+Math.round(14*(peak/255)**1.35);
      ctx.fillRect(i*6,15-half,4,half*2);
    }
  }
  return {row,draw};
}

export function createComms(panel,player) {
  const rows=new Map(),speakers=new Map();
  return calls=>{
    if(!calls?.size && !rows.size) return;
    speakers.clear();
    for(const [voice,{speaker,entry}] of calls||[]) {
      if(!speaker || speaker.hp<=0 || voice.paused || voice.ended || voice.error || voice.readyState<2) continue;
      speakers.set(speaker,entry.analyser);
    }
    // Keep a slot for the local voice even during simultaneous ultimate calls.
    const priority=p=>p===player?0:p.team===player.team?1:2;
    const visible=[...speakers.keys()].sort((a,b)=>priority(a)-priority(b)).slice(0,5);
    for(const [p,{row}] of rows) if(!visible.includes(p)) {
      row.remove();
      rows.delete(p);
    }
    for(const p of visible) {
      if(!rows.has(p)) {
        const item=speakerRow(p,player);
        panel.append(item.row);
        rows.set(p,item);
      }
      rows.get(p).draw(speakers.get(p));
    }
  };
}
