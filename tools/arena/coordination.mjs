// Controlled radio and buy-phase drills. No weapons fire or audio playback.
import {pathToFileURL} from 'node:url';
import {builders} from './match.mjs';
import {ranks} from '../../src/modes/pvp/ranked.js';
import {createArena,distance} from '../../src/maps/arena.js';
import {gates,buySeconds} from '../../src/modes/pvp/rounds.js';
import {Objective} from '../../src/modes/pvp/objective.js';
import {createBrain} from '../../src/bots/bot-ai.js';
import {createStaff,callRound} from '../../src/bots/playbook.js';
import {createRadio} from '../../src/ui/tactical-radio.js';
import {prepareBuy,stageAttacker,releaseBuy,caseRunner} from '../../src/modes/pvp/buy-phase.js';
import {newAccount} from '../../src/weapons/loadout.js';
import {missionFor} from '../../src/bots/bot-turn.js';

export function field(map) {
  const roster=[],layout=builders[map](),arena=createArena(layout,roster);
  return {roster,layout,arena};
}
export function drill(field,rank,team=1,seed=731) {
  const {arena,layout,roster}=field;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  roster.length=0;
  arena.setGates(gates);
  const bomb=new Objective(layout,arena);
  const rating=Math.min(rank*300+150,2700);
  const calls=[];
  for(const side of [0,1]) for(const [slot,hero] of ['Scout','Miro','Bastion','Myth','Bruma'].entries()) {
    const pos=arena.spawn(side,slot);
    roster.push({...newAccount(),...pos,hero,slot,team:side,startTeam:side,rating,mastery:rating/2700,
      hp:100,brain:side===team && !slot?null:createBrain(),kit:{},plan:0,ground:arena.ground(pos.x,pos.z),
      height:0,rise:0,headroom:Infinity,duck:0,pitch:0,stride:0,group:{rotation:{y:side?Math.PI:0}},
      motion:{slot:2,slashes:0,equip(slot){this.slot=slot;},attack(){this.slashes++;return true;}}});
  }
  const squad=roster.filter(p=>p.team===team),[player,...bots]=squad;
  const order=callRound(layout,roster,arena,createStaff(roster,random),random);
  const radio=createRadio(player,roster,{radio(p,key){calls.push({p,key});return true;}},()=>{});
  const say=n=>{radio.input('KeyV','KeyV');radio.input('Digit'+n,'Digit'+n);};
  const marks=new Map();
  const tick=(dt,now=0)=>radio.tick(dt,order,bomb,now,!now,marks);
  const spot=(site,n)=>{for(let i=0;i<n;i++) marks.set(i,{...site,lost:0});};
  return {bots,player,order,radio,say,tick,bomb,marks,spot,calls,random};
}

export function trial(field,rank,seed) {
  const {arena,layout,roster}=field;
  const {bots,player,order,say,tick,bomb,calls,random}=drill(field,rank,1,seed);
  const other=layout.sites.find(s=>s!==order.main);
  const m={ready:0,staged:0,linked:0,knife:0,jumps:0,slashes:0,breaches:0};
  prepareBuy(order,roster,arena,random);
  const dt=1/30;
  for(let i=0;i<buySeconds*30;i++) {
    const seconds=buySeconds-i*dt;
    if(i===300) say(other.name==='A'?3:4);
    tick(dt);
    if(order.stagingChanged) {
      m.reply=+(i*dt-10).toFixed(2);
      prepareBuy(order,roster,arena,random);order.stagingChanged=false;
    }
    const runner=caseRunner(roster,bomb,player,seconds);
    for(const p of bots) {
      const was=p.height;
      p.lastPosition={x:p.x,z:p.z};
      stageAttacker(p,arena,roster,seconds,dt,null,p===runner?bomb.position:null,random);
      if(p.motion.slot===3) p.drew=true;
      if(!was && p.rise>0) p.jumped=true;
      if(p.z>gates[1]-.33+1e-6) m.breaches++;
    }
    bomb.pickup(roster);
  }
  arena.setGates(null);
  m.case=Number(!!bomb.carrier);
  for(const p of bots) {
    const t=order.assignments.get(p),b=p.brain.buy;
    m.staged+=Number(distance(p,b.goal)<2);
    m.linked+=Number(t.lane==='mid' && t.site===other);
    m.ready+=Number(p.motion.slot===2 && !p.height);
    m.knife+=Number(!!p.drew);
    m.jumps+=Number(!!p.jumped);
    m.slashes+=Number(!!p.motion.slashes);
    releaseBuy(p,t);
  }
  m.switched=Number(order.main===other && calls.some(c=>c.key==='yes') && bots.every(p=>order.assignments.get(p).site===other));
  m.counters=0;
  for(const count of [1,2,3]) {
    const d=drill(field,rank,1,seed);
    d.spot(layout.sites[0],count);
    d.say(3);d.tick(2,15);d.tick(1.3,16.3);
    m.counters+=Number(d.calls[1]?.key==='no' && d.calls[2]?.key==='go-b' && d.calls[1].p===d.calls[2].p);
  }
  const d=drill(field,rank,0,seed);
  d.spot(layout.sites[1],2);d.tick(7,12);
  m.proposed=Number(d.calls[0]?.key==='go-b');
  d.radio.reset();d.say(4);d.tick(2,12);
  arena.setGates(null);
  m.helpers=d.bots.filter(p=>p.brain.signal?.lane==='B' &&
    missionFor(p,d.order,d.bomb,d.player,roster,arena,12,78)===p.brain.signal.goal).length;
  m.anchor=Number(d.bots.some(p=>d.order.assignments.get(p).lane==='A' && !p.brain.signal));
  return m;
}

// Use the same seeds for each division to compare reactions to the same inputs.
export function audit() {
  const rows=ranks.map(rank=>({rank}));
  const maps=Object.keys(builders),seeds=[432,445,448];
  for(const map of maps) {
    const f=field(map);
    for(const [i,row] of rows.entries()) for(const seed of seeds) {
      const m=trial(f,i,seed);
      for(const [key,value] of Object.entries(m)) row[key]=(row[key]??0)+value;
    }
  }
  for(const row of rows) row.reply=+(row.reply/(maps.length*seeds.length)).toFixed(2);
  return rows;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const rows=audit();
  if(process.argv.includes('--json')) console.log(JSON.stringify(rows,null,2));
  else console.table(rows);
}
