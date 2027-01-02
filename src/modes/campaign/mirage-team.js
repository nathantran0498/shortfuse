import {cap} from './echo-supplies.js';
import {at,d,clamp,diff,towards,raised} from './breach-path.js';
import {canSee,center,detectable,support} from './breach-ai.js';
const living=o=>o.hp>0;
const nearest=(p,items)=>items.reduce((a,b)=>!a||d(p,b)<d(p,a)?b:a,null);
function turn(p,q,dt){p.yaw+=clamp(diff(towards(p,q),p.yaw),-dt*8,dt*8)}
export function reviveDuty(g,dt,revive){
  const team=g.party;
  for(const q of team)q.saving=null;
  for(const body of team.filter(o=>!o.hp&&g.time-o.down>.67)){
    if(g.me.action==='help'+body.id)continue;
    const helper=nearest(body,team.slice(1).filter(o=>o.hp&&!o.saving));
    if(!helper)continue;
    helper.saving=body;helper.action=null;helper.hold=0;turn(helper,body,dt);
    if(d(helper,body)<1.82&&Math.abs(helper.y-body.y)<1.4&&g.nav.sight(center(helper),center(body))){
      body.recovery=(body.recovery||0)+dt;
      if(body.recovery>=(g.campaign?2:2.36))revive(body,.48);
    }else{body.recovery=0;g.nav.steer(helper,body,5.8,dt,.38)}
  }
}
function dodge(g,p){
  const m=g.boss.markers.find(o=>d(p,o.pos)<o.r+.43);
  const boss=g.boss.twins.find(e=>e.hp&&e.aim&&(
    e.clip==='Precision'&&d(p,e.aim)<1.08||
    e.clip==='Dash'&&Math.abs(diff(towards(e,p),e.yaw))<.24&&d(e,p)<15));
  if(!m&&!boss)return;
  const a=boss?boss.yaw:towards(p,m.pos);
  for(const k of [1,-1]){const q=at(p.x+Math.cos(a)*k*3.8,p.z-Math.sin(a)*k*3.8,0);if(g.nav.clear(p,q))return q}
}
function guard(g,p,op){
  const {s,task,me}=g,i=p.id,side=i===1?-1:1;
  if(s.done)return at((i-2)*1.69,-139-i*.34,0);
  if(g.engaged){
    const [a,b]=g.boss.twins,foe=a.hp&&(!b.hp||i===1&&!g.boss.down)?a:b;
    if(foe.hp&&!canSee(g,p,foe))return foe.y>3.68?at(10.5,-118,3.6):foe;
    if(i===1&&a.hp)return at(-7.4,Math.sin(g.time*.49)*5-111,0);
    return at((i===2?1:-1)*7.14,-114+Math.sin(g.time*.69+i)*8,0);
  }
  const foes=g.enemies.filter(o=>o.hp&&(!o.carrier||g.time<s.found));
  if(g.cleaning&&foes.length){
    const e=nearest(p,foes);
    if(!canSee(g,p,e))return e;
    return p;
  }
  if(op===p&&task&&s.phase!==4)return task;
  if(s.phase===1&&s.step===1&&s.vehicle){
    const v=s.vehicle;
    if(i===1||!g.party[1].hp)return at(v.x+1.84*Math.sin(v.yaw),v.z+1.84*Math.cos(v.yaw),0);
    if(i===2)return at(1.8+5*s.map.branch,9.1,0);
  }
  if(s.phase===2&&task){
    const c=s.cores[s.selected];
    if(c&&d(c,me)<17){
      if(i===2)return at(c.x?Math.sign(c.x)*10:2,c.x?-24:-33,0);
      if(c.until>g.time)return at(c.x?c.x-Math.sign(c.x)*4:side*2,c.x?-24+side*1.6:-43,0);
      if(c.i===1)return at(14,-23.8,0);
    }
  }
  if(s.phase===3&&!s.step){
    if(s.found>g.time)return s.courier;
    return at((p.id-2)*8,-73.4+Math.sin(i+g.time*.46)*7,0);
  }
  if(s.phase===4)return at((i-2)*6.6,-112+i,0);
  const leader=me.hp?me:task;
  if(!leader)return p;
  const dest=at(leader.x+side*1.61,leader.z+(i===1?-1.8:i===2?1.66:2.51),0);
  return g.nav.can(dest.x,dest.z)?dest:leader;
}
function shoot(g,p,dt){
  const s=g.s;
  if(p.think<=0||!p.target?.hp){
    p.think=.17+g.rand()*.114;
    const score=e=>d(p,e)-(e.type==='Wasp'||e.type==='Engineer'?6:0)-(e.target?.action?8:0)-(e.twin?50*e.hp/e.max:0);
    p.target=g.enemies.filter(e=>e.hp&&(!e.carrier||s.found>g.time||e.visible>0)&&detectable(p,e)&&d(p,e)<43&&canSee(g,p,e)).sort((a,b)=>score(a)-score(b))[0];
    if(p.target?.twin){
      const other=g.boss.twins.find(o=>o!==p.target);
      if(other.hp>p.target.hp+810&&canSee(g,p,other))p.target=other;
    }
  }
  const task=g.task;
  let obj;
  if(s.phase===2&&!s.stopped&&task){
    const c=s.cores[s.selected];
    if(c?.until>g.time&&d(p,c)<14)obj=c;
    else if(c?.i===1&&p.id===1&&d(p,task)<6&&s.local>6)obj=task;
  }
  const t=obj||p.target;if(!t)return;
  turn(p,t,dt);
  if(p.cool>0||p.load>0||Math.abs(diff(towards(p,t),p.yaw))>.26)return;
  const from=raised(p,p.eye),to=obj?raised(obj,obj.hp?2.23:0):center(t);
  if(!g.nav.sight(from,to))return;
  const hit=g.rand()<(obj?.87:clamp(.79-d(p,t)*.012,.46,.77));
  g.emit('shot',{who:p,from,to,hit});
  if(hit){
    if(obj)g.hit({object:t,pos:to},26,p);
    else g.bullet(t,t.shield&&g.rand()<.31?'legs':'body',t.twin?18:26,p,to);
  }
  p.cool=--p.ammo%5?.185:.64;
  if(g.campaign)p.cool/=(1+.1*p.upgrades.rapid)*(g.time<p.hasteFire?1.12:1);
  if(!p.ammo){p.load=(p.gun==='mp5'?2.4:2.5)*(g.time<p.hasteFire?.75:1);p.ammo=g.campaign?cap(p,1):25;g.emit('reload',{who:p})}
  if(!obj&&t.hp)support(g,p,t);
}
export function labTeam(g,dt,revive){
  reviveDuty(g,dt,revive);
  const bots=g.party.slice(1).filter(living),{task,s}=g;
  const assist=task&&!g.cleaning&&s.phase!==4&&s.local>6&&g.me.action!==task.id&&
    (s.phase===1||s.phase===2&&d(g.me,task)<10||s.phase===3&&s.step>0)&&!['cart','hostile','left','right'].includes(task.id);
  const op=assist?nearest(task,bots.filter(p=>!p.saving)):null;
  for(const p of bots){
    p.cool-=dt;p.utility-=dt;p.load-=dt;p.think-=dt;
    if(!p.saving){
      const avoid=dodge(g,p),goal=avoid||guard(g,p,op);
      const operate=!avoid&&op===p&&task.time&&d(task,p)<1.88&&(!task.wait||g.time>=task.wait)&&
        !g.enemies.some(e=>e.hp&&d(e,p)<3&&canSee(g,p,e))&&g.nav.sight(raised(p,1.6),raised(task,1.6));
      if(operate){
        p.hold=p.action===task.id?p.hold+dt:dt;p.action=task.id;turn(p,task,dt);
        if(p.hold>=task.time){g.use(task.id,p);p.action=null;p.hold=0}
      }else{
        p.action=null;p.hold=0;
        shoot(g,p,dt);
        if(goal&&goal!==p){
          if(!p.target)turn(p,goal,dt);
          g.nav.steer(p,goal,avoid?6.67:4.8,dt,.31);
        }
        for(const q of g.party)if(q!==p&&q.hp){
          const r=d(p,q);if(r>.001&&r<.73&&Math.abs(p.y-q.y)<.84)g.nav.move(p,(p.x-q.x)*(.73-r)*.45/r,(p.z-q.z)*(.73-r)*.45/r);
        }
      }
    }
    p.y=g.nav.floor(p.x,p.z);
  }
}
