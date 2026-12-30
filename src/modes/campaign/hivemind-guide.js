import {inAcid} from './infected-acid.js';
import {distance} from '../../maps/arena.js';
import {attacks} from './scenario-stages.js';
import {threatened} from './scenario-hunters.js';

const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const along=(p,yaw,r)=>({x:p.x+Math.sin(yaw)*r,z:p.z+Math.cos(yaw)*r});
const free=(s,d,p)=>s.arena.clear(p.x,p.z)&&!d.danger(p,.25)&&
  !s.pools.some(q=>inAcid(s.arena,q,p,.45));

// Reuse the live charge solver on a disposable ray. Never turn the boss
// towards a suggested position or modify the real destination.
function charge(s,d,b,p){
  const length=distance(b,p);
  if(length>16||!s.arena.open(b,p,b.combo?.33:.66)||(!b.combo&&length<=6.3))return;
  const ray={sx:b.x,sz:b.z,yaw:heading(b,p),length};
  d.extend(ray);
  if(ray.tower)return ray;
}

// Search outwards from the player for the nearest reachable point outside
// the locked attack. A sidestep alone may leave you inside the cleave fan.
function escape(s,d,yaw,chop,inside){
  const offsets=chop?[0,1,-1,.5,-.5]:[.5,-.5,.75,-.75];
  for(let i=1;i<=10;i++)for(const offset of offsets){
    const dest=along(s.me,yaw+Math.PI*offset,.39*i);
    if(!inside(dest,.24)&&free(s,d,dest)&&s.arena.open(s.me,dest,.33))return dest;
  }
}

export function baitGuide(s,d,inBurst){
  const p=s.me,chop=d.wave===1;
  if(!p.hp||p.remote||s.intermission||d.done||!(chop||d.wave===3))return;
  const b=chop?s.mobs.find(z=>z.hp&&z.type==='butcher'):d.boss;
  if(!b?.hp)return;
  const a=b.action;
  if(a?.name===(chop?'Cleave':'Charge')&&!a.fired){
    const inside=chop?(q,pad)=>inBurst(b,q,pad):(q,pad)=>threatened(a,q,pad)&&s.arena.open({x:a.sx,z:a.sz},q);
    const goal=chop?d.wires.find(q=>inside(q)):a.tower;
    const from=chop?b:{x:a.sx,z:a.sz};
    const end=chop?along(b,b.yaw,attacks.Cleave.radius):a;
    const unsafe=inside(p);
    const ally=a.target!==p?a.target?.hero:null;
    const dodge=unsafe?escape(s,d,chop?heading(b,p):a.yaw,chop,inside):null;
    return {state:unsafe?'dodge':'clear',goal,from,end,dodge,player:p,ally,locked:true};
  }
  if(a||b.coreOpen||b.callAt||d.storm||b.kit.stun||b.kit.suppressed||b.kit.jammed||!b.target?.hp||b.target.team!==0)return;
  if(b.target!==p&&!b.target.hero)return;
  if(b.target!==p)return {state:'ally',ally:b.target.hero};
  if(s.skills.blocked(b,p))return;
  const options=chop?d.wires:d.towers.filter(q=>!q.timer&&q.charge===2);
  if(!options.length)return {state:'cooling'};

  const yaw=heading(b,p),range=distance(b,p);
  if(!chop){
    const ray=charge(s,d,b,p);
    if(ray&&free(s,d,p))return {state:'ready',goal:ray.tower,from:b,end:ray};
  }
  // Keep the last valid side when both targets are similarly close.
  let best,score=Infinity;
  for(const q of options){
    const r=distance(b,q),dir=heading(b,q);
    const mark=along(b,dir,chop?r+1.05:Math.max(6.6,Math.min(15.8,r-3.65)));
    if(!free(s,d,mark)||!s.arena.open(b,mark,.33))continue;
    const ray=!chop&&charge(s,d,b,mark);
    if(!chop&&ray?.tower!==q)continue;
    const cost=distance(p,mark)-(d.guide?.goal===q?1:0);
    if(cost>=score)continue;
    const aligned=chop&&distance(p,mark)<.93&&s.arena.open(b,p)&&free(s,d,p);
    best={state:aligned?'ready':'place',goal:q,from:b,stand:mark,end:chop?mark:ray};
    score=cost;
  }
  if(!best)return {state:'blocked'};
  if(chop&&range<6&&s.arena.open(b,p)){
    best.sweep=yaw;
    // The actual swing may catch a cable even off the ideal centre line.
    const preview={x:b.x,z:b.z,yaw,action:{name:'Cleave'}};
    const goal=options.find(q=>inBurst(preview,q));
    if(goal&&range<4.15&&free(s,d,p)){
      best.state='ready';best.goal=goal;best.end=along(b,yaw,attacks.Cleave.radius);
    }
  }
  return best;
}
