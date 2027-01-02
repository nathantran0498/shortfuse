import {cap} from './echo-supplies.js';
import {at,d,clamp,raised,diff,towards} from './breach-path.js';
import {enemyAI,canSee,center,detectable,support} from './breach-ai.js';
import {juggernaut} from './transit-griffin.js';
import {ladders} from '../../maps/transit-layout.js';

const closest=(a,list)=>list.reduce((x,y)=>!x||d(a,y)<d(a,x)?y:x,null);
const alive=p=>p.hp>0;
const turn=(p,q,dt)=>p.yaw+=clamp(diff(towards(p,q),p.yaw),-dt*7,dt*7);
function drone(g,e,dt){
  e.cool-=dt;e.visible-=dt;e.hit-=dt;e.flash-=dt;e.age+=dt;
  if(e.flash>0)return;
  const target=closest(e,g.party.filter(alive));
  if(!target)return;
  const k=clamp(e.age/1.32,0,1);
  const roof=g.s.phase===2&&!g.s.stopped&&!g.s.heavy;
  const deck=roof?clamp(target.z,68,94):g.s.phase===4?target.z<36?18:54:54;
  const x=Math.sign(e.x||1)*(4.9+Math.sin(e.age)),z=deck+4*Math.sin(e.age*.73+e.id);
  e.x+=((roof?3.63:x)-e.x)*dt*k;e.z+=(z-e.z)*dt;
  e.y+=((roof||e.z>62?4.15:2.52)+.39*Math.sin(e.age*3)-e.y)*dt;
  const p=e.target=closest(e,g.party.filter(q=>q.hp&&canSee(g,e,q)));
  // Seek an open cargo bay if everyone is waiting under a roof.
  if(!p&&e.age>4&&!roof){
    e.z+=(deck-e.z)*dt;
    if(Math.abs(e.z-deck)<5.5)e.x-=2.66*dt*Math.sign(e.x);
  }
  turn(e,p||target,dt);
  if(!p||e.cool>0)return;
  if(g.rand()<.59)g.damage(p,e.power,e);
  p.mark=1.8;g.emit('shot',{who:e,from:e,to:center(p)});e.cool=.69;
}
export function railEnemy(g,e,dt){
  if(!e.hp)return;
  if(e.type==='Juggernaut')return juggernaut(g,e,dt);
  if(e.airborne)return drone(g,e,dt);
  if(e.type==='Sentry'&&g.cleaning&&g.time-e.born>12&&!g.party.some(p=>p.hp&&canSee(g,e,p))){
    // Fixed guns remain where they were deployed. Mark them through cover.
    e.visible=1;
  }
  if(g.s.phase===3&&g.s.connected&&!g.s.broken&&g.s.step<9&&e.type!=='Wasp'&&e.type!=='Specter'){
    const point=g.points.decode;
    if(d(e,point)<4.25&&e.flash<=0&&e.load<=0&&!g.party.some(p=>p.hp&&d(e,p)<2.25)){
      e.cool-=dt;e.visible-=dt;e.hit-=dt;e.age+=dt;turn(e,point,dt);e.target=null;
      if(e.cool<=0){
        e.cool=1.12;const to=raised(point,1.26);
        g.emit('shot',{who:e,from:center(e),to,hit:true});
        g.s.integrity=Math.max(0,g.s.integrity-12);
        if(!g.s.integrity){g.s.broken=true;g.say('Máy chủ hỏng! Dọn nhóm còn lại rồi giữ F để sửa.')}
      }
      return;
    }
    e.order=point;
  }
  if(g.cleaning&&e.speed&&!e.target)e.order=closest(e,g.party.filter(alive));
  enemyAI(g,e,dt);
  if(e.type==='Marksman'&&g.cleaning&&!e.target){e.speed=2.54;e.perch=false}
  if(!e.target&&!e.order&&e.speed&&g.cleaning)e.order=closest(e,g.party.filter(alive));
}

function rescue(g,dt,revive){
  for(const p of g.party)p.saving=null;
  for(const body of g.party.filter(p=>!p.hp&&g.time-p.down>.65)){
    if(g.me.action==='help'+body.id)continue;
    const helper=closest(body,g.party.slice(1).filter(p=>p.hp&&!p.saving&&(!p.up||body.up)));
    if(!helper)continue;
    helper.saving=body;helper.action=null;helper.hold=0;turn(helper,body,dt);
    // The hatches are the two places where a rescuer can reach the roof.
    if(body.up&&!helper.up){
      const hatch=closest(body,ladders.map(z=>at(0,z-.38,0)));
      g.nav.steer(helper,hatch,5.5,dt,.4);
      if(d(helper,hatch)<.83){helper.up=true;helper.y=3.56;helper.z=hatch.z;helper.x=0}
    }else if(d(helper,body)<1.73&&Math.abs(body.y-helper.y)<1.06&&g.nav.sight(center(helper),center(body))){
      body.recovery=(body.recovery||0)+dt;
      if(body.recovery>=(g.campaign?2:2.3)){revive(body,.44);body.recovery=0}
    }else{
      body.recovery=0;
      if(helper.up)g.nav.move(helper,clamp(body.x-helper.x,-3*dt,3*dt),clamp(body.z-helper.z,-5*dt,5*dt));
      else g.nav.steer(helper,body,5.5,dt,.59);
    }
  }
}
function evade(g,p){
  const warning=g.boss.markers.find(m=>d(p,m.pos)<m.r+.35);
  if(warning||g.boss.lock?.target===p){
    const z=warning?.pos.z??p.z;
    for(const s of [p.z>=z?1:-1,p.z>=z?-1:1]){
      const q=at(0,z+s*4.8,0);
      if(g.nav.can(q.x,q.z))return q;
    }
  }
}
function assigned(g,p,operator){
  const {s,me}=g,i=p.id,side=i===1?-1:1;
  const danger=evade(g,p);
  if(danger)return danger;
  if(g.cleaning&&g.enemies.some(alive)){
    const foe=closest(p,g.enemies.filter(alive));
    if(foe&&!canSee(g,p,foe))return foe.airborne?at(0,foe.z<36?18:54,0):foe;
    if(foe)return p;
  }
  if(s.step===3)return at((i-2)*.93,87.62+(i===3?3.67:0),0);
  if(s.step===5&&!s.heavy.hp){
    if(p===operator&&g.task)return g.task;
    return at((i-2)*.93,55+i*.85,0);
  }
  if(s.step===10&&!g.boss.hp&&s.routed)return at((i-2)*.94,-1-i*.74,0);
  if(g.engaged&&g.boss.hp){
    const loc=i===1?18:i===2?54:g.me.z>36?50:22;
    return at(.68*side,loc+Math.sin(g.time*.75+i)*2.1,0);
  }
  if(operator===p&&g.task)return g.task;
  if(s.phase===3&&s.connected)return at(i===1?.5:-.48,i===1?29:i===2?43:37.25,0);
  if(s.phase===2&&s.heavy?.hp)return at(i===1?-.71:.29,64.7+i*.74,0);
  if(g.task&&i===2)return g.nav.nearest({x:g.task.x+side*1.68,z:g.task.z+2});
  const lead=g.task&&d(g.task,me)<6?g.task:me;
  const near=at(lead.x+side*(s.phase===1?1.52:.77),lead.z+(i===1?-1.9:1.75),0);
  return g.nav.can(near.x,near.z)?near:lead;
}
function shoot(g,p,dt){
  const b=g.boss;
  if(p.think<=0||!p.target?.hp){
    p.think=.19+g.rand()*.11;
    const score=e=>d(p,e)-(e.type==='Wasp'||e.type==='Engineer'?6:0)-(e.target?.action?9:0)-(g.s.phase===3&&d(e,g.points.decode)<5?11:0);
    p.target=g.enemies.filter(e=>e.hp&&detectable(p,e)&&d(p,e)<41&&canSee(g,p,e)).sort((a,b)=>score(a)-score(b))[0];
    if(!p.target&&g.engaged&&b.hp&&g.nav.sight(center(p),b.sockets().Hull))p.target=b;
  }
  const t=p.target;
  if(!t)return;
  turn(p,t,dt);
  if(p.cool>0||p.load>0||Math.abs(diff(towards(p,t),p.yaw))>.23)return;
  const from=raised(p,p.eye),boss=t===b;
  const zones=boss&&b.sockets();
  let part='Hull';
  if(boss){
    const focus=b.focusEnd>g.time?b.focus:null;
    part=[focus,p.id===1?'Pod_L':p.id===2?'Pod_R':null,g.rand()<.41?'Engine_L':'Hull','Hull']
      .find(k=>k&&(k==='Hull'||b.parts[k])&&g.nav.sight(from,zones[k]));
    if(!part)return;
  }
  const target=boss?zones[part]:center(t);
  if(!g.nav.sight(from,target))return;
  const hit=g.rand()<(boss?.69:clamp(.78-d(p,t)*.014,.36,.77));
  g.emit('shot',{who:p,from,to:target,hit});
  if(hit){
    if(boss)g.bullet(b,part,14,p,target);
    else g.bullet(t,t.shield&&g.rand()<.26?'legs':g.rand()<.16?'head':'body',26,p,target);
    g.emit('impact',{pos:target,zone:'body',who:p,e:t});
  }
  p.cool=--p.ammo%4?.185:.69;
  if(g.campaign)p.cool/=(1+.1*p.upgrades.rapid)*(g.time<p.hasteFire?1.12:1);
  if(!p.ammo){p.load=(p.gun==='mp5'?2.4:2.5)*(g.time<p.hasteFire?.75:1);p.ammo=g.campaign?cap(p,1):25;g.emit('reload',{who:p})}
  if(t.hp&&(!boss||p.hero==='Bastion'))support(g,p,t);
}
export function railSquad(g,dt,revive){
  rescue(g,dt,revive);
  const bots=g.party.slice(1).filter(alive),task=g.task;
  const urgent=g.s.broken||task?.id==='main'||task?.id==='reserve';
  const op=task&&g.me.action!==task.id&&(urgent||g.s.local>5.5)&&
    (!g.me.hp||d(g.me,task)<15||g.s.phase===3||g.s.step===5||g.s.phase===1)?
    closest(task,bots.filter(p=>!p.saving&&!p.up)):null;
  for(const p of bots){
    p.think-=dt;p.utility-=dt;p.cool-=dt;p.load-=dt;
    if(p.saving){p.y=g.nav.floor(p.x,p.z,p.up?4:0);continue}
    if(p.up){
      const h=closest(p,ladders.map(z=>at(0,z-.36,0)));
      g.nav.move(p,clamp(-p.x,-3*dt,3*dt),clamp(h.z-p.z,-5*dt,5*dt));
      if(d(p,h)<.56){p.up=false;p.y=0;p.x=0;p.z=h.z}
      continue;
    }
    const goal=assigned(g,p,op);
    if(op===p&&(g.s.step||!g.s.guard.hp)&&goal===task&&d(p,task)<1.8&&Math.abs(task.y-p.y)<.87&&
        !g.enemies.some(e=>e.hp&&d(e,p)<2.4&&canSee(g,p,e))){
      p.hold=p.action===task.id?p.hold+dt:dt;p.action=task.id;turn(p,task,dt);
      if(p.hold>=task.time){g.use(task.id,p);p.action=null;p.hold=0}
      continue;
    }
    p.action=null;p.hold=0;
    shoot(g,p,dt);
    if(goal&&goal!==p){
      const x=p.x,z=p.z;
      g.nav.steer(p,goal,evade(g,p)?6.52:4.93,dt,.41);
      if(!p.target&&d(p,{x,z})>.0001)turn(p,at(p.x*2-x,p.z*2-z,0),dt);
    }
    for(const q of g.party){
      if(q===p||!q.hp||Math.abs(q.y-p.y)>.6)continue;
      const r=d(p,q);
      if(r<.62&&r>.001){
        const n=.37*(.62-r)/r;g.nav.move(p,(p.x-q.x)*n,(p.z-q.z)*n);
      }
    }
    p.y=g.nav.floor(p.x,p.z,0);
  }
}
