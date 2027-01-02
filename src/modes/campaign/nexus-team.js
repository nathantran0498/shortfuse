import {cap} from './echo-supplies.js';
import {reviveDuty} from './mirage-team.js';
import {aim,ball,at,d,clamp,diff,towards,raised} from './breach-path.js';
import {canSee,center,detectable,support} from './breach-ai.js';
const living=o=>o.hp>0;
const nearest=(p,items)=>items.reduce((a,b)=>!a||d(p,b)<d(p,a)?b:a,null);
function turn(p,q,dt){p.yaw+=clamp(diff(towards(p,q),p.yaw),-dt*8,dt*8)}

function evade(g,p){
  const {s,boss:b,time:t}=g;
  if(s.laser?.target===p&&s.laser.fixed)return at(p.x<0?-5.2:5.2,-3.54,0);
  const danger=b.markers.find(q=>d(q.pos,p)<q.r+.6)||b.crush||b.cast&&!['Scout','Miro','Myth'].includes(b.cast.id)&&b.cast;
  const ray=b.ray?.fixed?b.ray:b.cast?.id==='Scout'&&b.cast;
  if(danger&&d(p,danger.pos)<(danger.r||4.56)){
    for(const a of [0,1,-1,2,-2]){
      const dest=aim(p,towards(danger.pos,p)+a,0,4.7);
      if(g.nav.clear(p,dest))return dest;
    }
  }
  if(ray&&ball(ray.from,ray.to,center(p),1.65)<1){
    const az=towards(ray.from,ray.to);
    for(const sign of [1,-1]){
      const dest=aim(p,az+Math.PI/2*sign,0,2.46);
      if(g.nav.clear(p,dest))return dest;
    }
  }
}
function goal(g,p,foot){
  const {s,time:t,boss:b}=g;
  const i=p.id,swing=i===1?-1:1;
  if(g.cleaning||s.phase===3&&s.step===3){
    const e=nearest(p,g.enemies.filter(living));
    return e&&!canSee(g,p,e)?e:p;
  }
  if(s.phase===1){
    if(s.bait?.target===p)return s.bait.pad;
    if(s.laser?.target===p)return s.laser.pad;
    return at((i-2)*4.3,Math.max(-4.5,9-s.local*1.08)+Math.sin(t+i),0);
  }
  if(s.phase===2){
    const side=foot===0?-1:1;
    return at(side*8.8+(i-2)*1.33,-31+(i===2?1.33:-.72),0);
  }
  if(s.phase===3)return s.step?at([-1,-5.55,3.97,7.31][i],-73,0):at(1.53*(i-2),-56.6,0);
  if(!g.engaged)return at((i-2)*1.56,s.step?-118:-107,0);
  const angle=i===1?-.92:i===2?.05:.92;
  const r=8.7+Math.sin(t*.58+i)*1.6;
  if(!g.nav.sight(center(p),b.core))return aim(b,angle,0,5.1);
  return aim(b,angle+.16*Math.sin(t*.42),0,r);
}
function shoot(g,p,dt){
  const {s,boss:b}=g;
  if(p.think<=0||!p.target?.hp){
    p.think=.22;
    const cost=e=>d(p,e)-(e.cast?10:0)-(e.load>0?6:0)-(e.type==='Wasp'?5:0);
    p.target=g.enemies.filter(o=>o.hp&&detectable(p,o)&&canSee(g,p,o)).sort((a,b)=>cost(a)-cost(b))[0];
  }
  const from=raised(p,p.eye),target=p.target;
  let to=target&&center(target),object,zone;
  if(s.device?.hp&&g.nav.sight(from,s.device)){object=to=s.device}
  else if(g.engaged&&(!target||b.final&&b.choice==='core'&&b.open)){
    if(b.final&&(b.choice!=='core'||!b.open))return;
    const key=b.ray?.arm;
    zone=!b.final&&key&&b.parts[key]&&p.id===1?key:'Core';
    to=zone==='Core'?b.core:b.joints[key];
  }
  if(!to)return;
  turn(p,to,dt);
  if(p.cool>0||p.load>0||Math.abs(diff(towards(p,to),p.yaw))>.31||!g.nav.sight(from,to))return;
  const hit=g.rand()<(zone?.81:clamp(.81-d(p,to)*.013,.46,.79));
  g.emit('shot',{who:p,from,to,hit});
  if(hit){
    if(object)g.hit({object,pos:to},26,p);
    else if(zone)g.bullet(b,zone,16,p,to);
    else g.bullet(target,target.shield&&g.rand()<.31?'legs':'body',26,p,to);
  }
  p.cool=--p.ammo%5?.19:.63;
  if(g.campaign)p.cool/=(1+.1*p.upgrades.rapid)*(g.time<p.hasteFire?1.12:1);
  if(!p.ammo){p.load=(p.gun==='mp5'?2.4:2.5)*(g.time<p.hasteFire?.75:1);p.ammo=g.campaign?cap(p,1):25;g.emit('reload',{who:p})}
  if(target?.hp&&!object&&!zone)support(g,p,target);
}
export function nexusTeam(g,dt,revive){
  reviveDuty(g,dt,revive);
  const {s,me,boss:b}=g,bots=g.party.slice(1).filter(living);
  const free=bots.filter(p=>!p.saving);
  let op,terminal;
  if(b.final&&b.choice==='relay'){
    const choices=[g.points.relay0,g.points.relay1].filter((q,i)=>!s.map.relay[i]&&me.action!==q.id);
    terminal=choices.find(o=>free.some(p=>p.action===o.id))||choices[0];
    if(terminal&&(choices.length===1||!me.hp||me.action||free.some(p=>p.action===terminal.id)))
      op=free.find(p=>p.action===terminal.id)||nearest(terminal,free);
  }
  const side=s.side??+(me.x>0);
  const far=side?g.points.A:g.points.B;
  const sorted=free.slice().sort((a,b)=>d(a,far)-d(b,far));
  for(const p of bots){
    p.cool-=dt;p.utility-=dt;p.load-=dt;p.think-=dt;
    if(p.saving)continue;
    const foot=sorted.indexOf(p)<(free.length>=3?2:1)?1-side:side;
    const avoid=evade(g,p),move=avoid||(op===p?terminal:goal(g,p,foot));
    if(!avoid&&op===p&&d(p,terminal)<1.84){
      p.hold=p.action===terminal.id?p.hold+dt:dt;p.action=terminal.id;
      if(p.hold+1e-8>=terminal.time){g.use(p.action,p);p.action=null;p.hold=0}
      continue;
    }
    p.action=null;p.hold=0;
    shoot(g,p,dt);
    if(move&&move!==p){
      if(!p.target&&!g.engaged)turn(p,move,dt);
      g.nav.steer(p,move,avoid?6.9:5.04,dt,.31);
    }
    for(const q of g.party)if(q!==p&&q.hp){
      const r=d(p,q);if(r>.001&&r<.73&&Math.abs(p.y-q.y)<.84)g.nav.move(p,(p.x-q.x)*(.73-r)*.45/r,(p.z-q.z)*(.73-r)*.45/r);
    }
  }
}
