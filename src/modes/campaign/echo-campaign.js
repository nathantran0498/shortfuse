// Keep the stage entrance and latest supply stop separate. Never serialize scene objects,
// targets, timers, wave state or account data into it.
import {guns} from '../../weapons/loadout.js';
import {agents} from '../../agents/agents.js';
import {observeTeam,comm} from './echo-kit.js';

import {adapt,equip,pool,grant,freshMember,upkeep} from './echo-supplies.js';
import {stages,difficulties} from './scenario-stages.js';
import {shopItems,upgrades} from './scenario-kit.js';
import {lifetime} from '../../core/checkpoint.js';
export {lifetime};
export const maps=['BREACH','TRANSIT','MIRAGE','NEXUS'];
export const levels=difficulties.map(o=>o.name);
export const bonus=index=>stages[index].entryBonus;
function passive(id,title,body,style,tint){
  return Object.freeze({id,title,body,style,tint,family:'ECHO',key:null});
}
export const chips=Object.freeze({
  empRounds:passive(66,'EMP Rounds','Tăng 35% sát thương lên Wasp, Sentry, Juggernaut, Replica, Sentinel, Griffin và The Architect.','Chống máy móc','#66d9ff'),
  failsafe:passive(67,'Failsafe','Khi máu xuống dưới 25%, giáp được phục hồi lên 50 điểm. Hồi sau 45 giây.','Sinh tồn','#74edbd'),
  overclock:passive(68,'Overclock','Giảm 20% thời gian hồi của ba kỹ năng Q, C và E.','Hồi chiêu','#c3a1ff'),
  piercing:passive(69,'Armor Piercing','Khi bắn vào khiên của Bulwark, 30% sát thương xuyên qua khiên và trúng mục tiêu.','Xuyên khiên','#ffac68'),
  feedback:passive(70,'Feedback','Hồi 15 HP mỗi khi bạn hạ Wasp, Sentry hoặc Replica.','Hồi phục','#75edac'),
  plating:passive(71,'Lớp giáp dự phòng','Giảm 12% sát thương bạn nhận trong suốt chiến dịch.','Phòng thủ','#91befd')
});
export const defaultTeam=['Myth','Scout','Bastion','Miro'];

const blank=()=>({left:0,right:0,stack:0,smoke:0,rescue:0,samples:0});
function checkTeam(team){
  if(team.length!==4||new Set(team).size!==4||!team.every(h=>Object.hasOwn(agents,h)))throw Error('Đội hình không hợp lệ');
}
export function campaign(team=defaultTeam,level=0){
  checkTeam(team);
  if(!Object.hasOwn(levels,level)||!Number.isInteger(level))throw Error('Độ khó không hợp lệ');
  return {stage:0,level,party:team.map(freshMember),habits:blank()};
}
export function echoCard(hero,key){
  const c=pool(hero)[key];
  if(c)return {...c,body:c.body.replaceAll('zombie','địch')};
  if(!Object.hasOwn(chips,key))throw Error('Thẻ ECHO không hợp lệ');
  return chips[key];
}
export function describe(hero,key){
  const {title,body,id,tint}=echoCard(hero,key);
  return [title,body,id,tint];
}
export function restore(raw,now=Date.now()){
  try{
    const {time,run}=JSON.parse(raw);
    if(!Number.isFinite(time)||time>now||now-time>=lifetime||!Number.isInteger(run.stage)||!maps[run.stage])return null;
    campaign(run.party.map(p=>p.hero),run.level);
    const valid=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
    if(run.defeat&&(!run.resume||!['failed','timeout'].includes(run.defeat.status)||
      run.defeat.scores?.length!==4||!run.defeat.scores.every(o=>['damage','kills','saves'].every(k=>Number.isFinite(o[k])&&o[k]>=0))))return null;
    for(const data of [run,...(run.resume?[run.resume]:[])]){
      if(!Object.keys(blank()).every(k=>Number.isFinite(data.habits[k])&&data.habits[k]>=0))return null;
      if(data!==run&&(!valid(data.phase,4)||!data.phase||data.party.length!==4||!data.state||data.positions.length!==4||!data.positions.every(a=>a.length===3&&a.every(Number.isFinite))))return null;
      for(const [i,p] of data.party.entries()){
        if(p.hero!==run.party[i].hero||new Set(p.chips).size!==run.stage+1||p.chips.length!==run.stage+1||
          !p.chips.every(k=>Object.hasOwn(chips,k)||Object.hasOwn(pool(p.hero),k)))return null;
        if(![null,'light','heavy'].includes(p.armorTier)||!Number.isInteger(p.lastShop)||p.lastShop< -1||p.lastShop>15||!valid(p.med,3)||!valid(p.frag,p.chips.includes('card61')?2:1)||!valid(p.ultimate,agents[p.hero].X.max)||
           guns[p.gun]?.slot!==1||guns[p.sidearm]?.slot!==2||!Array.isArray(p.seen)||!['hp','armor','money','damage','kills','regularKills','planStep','saves'].every(k=>Number.isFinite(p[k])&&p[k]>=0))return null;
        if(!upgrades.every(k=>valid(p.upgrades[k],shopItems[k].prices.length)))return null;
      }
    }
    return run;
  }catch{return null}
}
// Closing the results screen must not turn a lost wave into a free continue.
export function defeat(g){
  return {status:g.s.status==='timeout'?'timeout':'failed',
    scores:g.party.map(({damage,kills,saves})=>({damage,kills,saves}))};
}
function record(p){
  const member=freshMember(p.hero);
  for(const key of Object.keys(member))member[key]=p[key];
  if(p.medicCycle!=null)member.medicCycle=p.medicCycle;
  return structuredClone(member);
}
export function boundary(g,phase){
  const keys=['route','firstContact','seen','cutTime','dist','split','power','key','download','connected','clues','cleared','found'];
  const state=Object.fromEntries(keys.filter(k=>['boolean','number','string'].includes(typeof g.s[k])).map(k=>[k,g.s[k]]));
  return {phase,habits:{...g.habits},state,party:g.party.map(record),positions:g.party.map(p=>[p.x,p.y,p.z])};
}
function recover(g,c){
  const n=c.phase;
  if(n===1)return;
  g.enemies.length=0;
  for(const [i,[x,y,z]] of c.positions.entries())Object.assign(g.party[i],{x,y,z});
  for(const k of ['route','firstContact','seen','cutTime','dist','split','power','key','download','connected','clues','cleared','found'])
    if(Object.hasOwn(c.state,k))g.s[k]=c.state[k];
  if(g.mapIndex===0){
    g.s.phase=n-1;g.s.status='intermission';g.s.stations={A:n<3,B:n<3};
    g.s.backup=false;g.nav.truck[1]=45;g.security=1;
    g.mission.resume(n,c.state);
  }else{
    if(g.mapIndex===2&&n>=3){g.s.cleared=3;g.s.map.gate.fill(1);g.s.cores.forEach(c=>c.hp=0)}
    if(g.mapIndex===3){
      g.s.locks.fill(false);g.s.map.swing=0;
      if(n>=3){g.s.map.shutters=[1,1];g.s.download=30}
      if(n===4){g.echo.snapshot();g.s.map.printLock=0;g.points.cell.hp=0}
    }
    g.enter(n);
  }
}
export function attach(g,run){
  const data=run.resume||run;
  g.campaign=true;g.difficulty=run.level;
  g.habits=g.nexus?g.s.habits:blank();
  Object.assign(g.habits,data.habits);
  for(const p of g.party){
    const saved=data.party[p.id];
    for(const key of Object.keys(freshMember(saved.hero)))p[key]=structuredClone(saved[key]);
    p.medicCycle=saved.medicCycle;
    if(!p.id)p.slot=1;
    p.chipNames=p.chips.map(k=>describe(p.hero,k)[0]);
    for(const c of p.chips)p[c]=true;
    adapt(g,p);
  }
  equip(g,run.stage,run.level);
  if(run.resume)recover(g,data);
  g.notice=comm(g,g.notice);
  const step=g.tick;
  g.tick=(dt,input)=>{
    const live=g.mode==='live'&&dt>0;
    if(live){
      if(!g.nexus&&g.s.status==='active')observeTeam(g,g.habits,dt);
      upkeep(g,dt);
    }
    step(dt,input);
    if(live&&g.mode==='shop')g.openStore(false);
  };
  return g;
}
export function draft(g,rng=Math.random){
  if(g.mode&&g.mode!=='won'||g.nexus)throw Error('Chưa tới trạm chuyển màn');
  return g.party.map((p,i)=>{
    const eligible=Object.keys(pool(p.hero)).filter(k=>{
      const c=pool(p.hero)[k];
      if(c.id===57)return upgrades.filter(k=>p.upgrades[k]<shopItems[k].prices.length).length>=2;
      if(i&&[50,62,64].includes(c.id))return false;
      return !i||!c.key||c.key==='X'||c.key===p.supportKey;
    });
    const deck=[...Object.keys(chips),...eligible].filter(k=>!p.seen.includes(k)&&!p.chips.includes(k));
    const pick=list=>list[Math.floor(rng()*list.length)];
    const skill=deck.filter(k=>pool(p.hero)[k]?.key);
    const one=pick(skill.length?skill:deck);
    return [one,pick(deck.filter(k=>k!==one&&!pool(p.hero)[k]?.key))];
  });
}
export function advance(run,g,offers,index,rng=Math.random){
  const opening=run===g;
  if(![0,1].includes(index)||(!opening&&(g.mode!=='won'||run.stage>=3||g.nexus)))throw Error('Không thể chuyển màn');
  const stage=run.stage+Number(!opening);
  return {stage,level:run.level,habits:{...g.habits},party:g.party.map((p,i)=>{
    if(p.hero!==run.party[i].hero||p.chips.length!==stage)throw Error('Sai mốc chiến dịch');
    const choices=offers[i];
    const chip=!i?choices[index]:choices.find(c=>['empRounds','plating','overclock','failsafe','card59','card60'].includes(c))||choices[0];
    if(!(Object.hasOwn(chips,chip)||Object.hasOwn(pool(p.hero),chip))||p.chips.includes(chip))throw Error('CHIPSET không hợp lệ');
    const slot=record(p);
    if(!opening){
      slot.hp||=Math.ceil(p.max/2);slot.money+=bonus(stage);
      slot.ultimate=Math.min(p.ultMax,p.ultimate+2);
    }
    slot.seen.push(...choices);
    grant(slot,chip,rng);
    return slot;
  })};
}
