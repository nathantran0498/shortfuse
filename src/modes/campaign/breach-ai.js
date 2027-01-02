import {units} from './echo-balance.js';
import {cap} from './echo-supplies.js';
import {cast} from './echo-kit.js';
import {d,at,raised,towards,ball,diff,clamp,aim} from './breach-path.js';
import {createSpecter} from './echo-specter.js';
import {level} from '../../maps/breach-layout.js';

export const flying=e=>e.type==='Wasp';
export const center=p=>raised(p,p.eye*.84);
export function createEnemy(g,type,x,z,extra){
  const {hp,speed,eye,power,shield=0}=units[type];
  const o={id:++g.serial,type,...at(x,z,g.nav.floor?.(x,z)),hp,max:hp,speed,eye,power,yaw:0,cool:.65+g.rand()*.85,think:0,alert:0,
    flash:0,visible:0,hit:0,load:0,ammo:12,shield,maxShield:shield,wind:0,rest:0,age:0,...extra};
  if(type==='Specter')o.knife=createSpecter();
  if(flying(o))o.y+=2.65;
  return o;
}
export function canSee(g,a,b){
  const f=center(a),t=center(b);
  return g.nav.sight(f,t)&&!g.smoke.some(m=>ball(f,t,m,2.72)<1||d(m,a)<2.72||d(m,b)<2.72);
}
const near=(a,b)=>d(a,b)<.53;
function closest(p,items){return items.reduce((a,b)=>!a||d(b,p)<d(a,p)?b:a,null)}
function avoid(g,p){
  for(const q of [...g.party,...g.enemies]){
    if(q===p||!q.hp||Math.abs(q.y-p.y)>1||!near(p,q))continue;
    const n=d(p,q)||.001,k=.5*(.54-n)/n;
    g.nav.move(p,(p.x-q.x)*k,(p.z-q.z)*k);
  }
}
function turn(p,to,dt,speed=6){p.yaw+=clamp(diff(towards(p,to),p.yaw),-dt*speed,dt*speed)}
export function threat(g,p){
  if(g.s.phase!==4)return;
  const b=g.boss,m=b.markers.find(m=>d(m.pos,p)<m.r+.5);
  if(m||b.lock?.target===p||(b.mg.target===p&&b.mg.round>0)){
    const a=towards(p,b)+(p.x<0?-1:1)*Math.PI/2;
    for(const q of [a,a+Math.PI,a+1.25,a-1.25]){
      const goal=aim(p,q,0,4);
      if(g.nav.clear(p,goal)&&(!m||d(goal,m.pos)>m.r))return goal;
    }
  }
}
export function enemyAI(g,e,dt){
  if(!e.hp)return;
  const type=e.type,s=g.s;
  e.age+=dt;e.cool-=dt;e.think-=dt;e.alert-=dt;e.hit-=dt;e.visible-=dt;e.load-=dt;e.flash-=dt;e.rest-=dt;
  if(e.flash>0||e.load>0){
    if(e.knife)e.hunt=e.knife.step(dt,{clear:false});
    e.wind=0;return;
  }
  if(e.think<=0||!e.target?.hp&&e.target){
    e.think=.14+g.rand()*.13;
    const range=type==='Marksman'?58:type==='Sentry'?22:37;
    const list=g.party.filter(p=>{
      if(!p.hp||d(e,p)>range)return false;
      if(s.phase<=2&&!g.assault&&!s.firstContact&&(d(e,p)>(s.phase===1?16:19)||d(e,p)>4&&Math.abs(diff(towards(e,p),e.yaw))>1.06))return false;
      return canSee(g,e,p);
    });
    e.target=closest(e,list);
    if(e.target){
      e.last=at(e.target.x,e.target.z);e.alert=6;
      if(s.phase<3&&!g.assault&&!s.firstContact)g.mission.signal('confirmed',flying(e)?'wasp':'patrol');
    }
  }
  const p=e.target,dist=p?d(e,p):100;
  if(e.knife){
    const clear=!!p&&canSee(g,e,p);
    const hunt=e.hunt=e.knife.step(dt,{distance:dist,clear});
    for(const hit of hunt.hits){
      g.emit('knife-hit',{e,hand:hit.hand});
      g.damage(p,e.power,e);
    }
    const goal=clear?p:e.alert>0&&e.last&&d(e,e.last)>.9?e.last:e.order||
      (s.phase===3?g.points.link:closest(e,g.party.filter(p=>p.hp)));
    if(goal){
      turn(e,goal,dt,9);
      g.nav.steer(e,goal,hunt.runSpeed,dt,.79);
      if(e.order&&d(e,e.order)<1)e.order=null;
    }
    avoid(g,e);e.y=g.nav.floor?.(e.x,e.z,0)??level(e.x,e.z,g.lift);return;
  }
  if(type==='Engineer'&&(!g.nexus||g.enemies.filter(q=>q.hp).length<12)&&s.status==='active'&&!s.stopped&&!s.broken&&!e.built&&e.age>1.8&&(p||s.phase===3||s.firstContact)){
    for(const a of [e.yaw,e.yaw+1.5,e.yaw-1.5,e.yaw+3]){
      const pos=aim(e,a,0,1.35);
      if(!g.nav.can(pos.x,pos.z,.5)||g.enemies.some(u=>u.hp&&d(pos,u)<.8)||g.party.some(u=>u.hp&&d(pos,u)<.8))continue;
      e.built=true;e.load=1.35;e.deploy=g.time;
      g.spawn('Sentry',pos.x,pos.z,{cool:1.7,load:1.25,yaw:e.yaw});
      g.emit('deploy',{e});return;
    }
  }
  if(e.wind>0){
    e.wind-=dt;
    if(!p||p!==e.firing||!canSee(g,e,p)){e.wind=0;e.cool=.66;return}
    if(e.wind>.28)e.aim=center(p);
    if(e.wind<=0){
      const a=raised(e,e.eye),hit=ball(a,e.aim,center(p),.49)<1.1&&g.nav.sight(a,e.aim);
      if(hit)g.damage(p,e.power,e);
      g.emit('shot',{who:e,from:a,to:e.aim,hit});e.cool=3.35;e.aim=null;
    }
    return;
  }
  if(p){
    turn(e,p,dt);
    if(flying(e)&&s.stations.A)p.mark=2;
    if(type==='Marksman'){
      if(e.cool<=0){e.wind=1.15;e.firing=p;e.aim=center(p);g.emit('sniper',{e})}
      return;
    }
    if(type==='Bulwark'){
      if(dist<1.95&&e.cool<=0&&canSee(g,e,p)){
        g.damage(p,e.power,e);e.cool=2.25;e.rest=.65;g.emit('bash',{e});
      }
    }else if(e.cool<=0&&Math.abs(diff(towards(e,p),e.yaw))<.3&&canSee(g,e,p)){
      const hit=g.rand()<(p.mark>0?.83:clamp(.78-dist*.018,.27,.75))*(Math.hypot(p.vx,p.vz)>4?.65:1);
      const goal=center(p);if(!hit)goal.x+=g.rand()>.5?1.2:-1.2;
      if(hit)g.damage(p,e.power,e);
      g.emit('shot',{who:e,from:raised(e,e.eye),to:goal,hit});
      e.cool=type==='Sentry'?.43:flying(e)?.54:--e.ammo%3?.22:1.42;
      if(e.ammo<=0){e.load=2.45;e.ammo=12;g.emit('reload',{who:e})}
    }
  }
  if(!e.speed||e.rest>0)return;
  let goal;
  if(p){
    if(type==='Bulwark'&&dist>1.42||type!=='Bulwark'&&dist>14)goal=e.last;
    else if(type!=='Bulwark'&&Math.sin(g.time*1.3+e.id)>.45){
      const side=Math.sin(2*g.time+e.id)>0?1:-1;
      g.nav.move(e,Math.cos(e.yaw)*side*dt*1.55,-Math.sin(e.yaw)*side*dt*1.55);
    }
  }else if(e.alert>0&&e.last)goal=e.last;
  else if(e.order)goal=e.order;
  else if(g.rail||g.assault||s.phase===4)goal=closest(e,g.party.filter(p=>p.hp));
  else if(g.rail)goal=closest(e,g.party.filter(p=>p.hp));
  else if(s.phase===2&&s.firstContact)goal=at(0,22);
  else if(s.phase===3&&s.connected)goal=at((e.id%2?1:-1)*3,-14);
  if(goal){
    if(!p)turn(e,goal,dt);
    g.nav.steer(e,goal,e.speed,dt,.55);
    if(e.order&&d(e,e.order)<1)e.order=null;
  }
  if(!flying(e))avoid(g,e);
  if(!e.perch)e.y=(g.nav.floor?.(e.x,e.z,0)??level(e.x,e.z,g.lift))+(flying(e)?2.72+.18*Math.sin(g.time*3+e.id):0);
}
function botGoal(g,p,lead){
  const s=g.s,i=p.id,side=i===2?-1:1;
  if(g.cleaning&&g.stragglers?.length){
    const target=closest(p,g.stragglers);
    if(target&&!canSee(g,p,target))return target;
  }
  if(g.liftTime||g.boarding)return at((i-2)*2,-27);
  if(s.phase===1){
    if(g.assault){
      const guard=closest(p,g.enemies.filter(e=>e.hp&&!e.retire&&e.z>38));
      if(guard&&!canSee(g,p,guard))return guard;
      return at(i===1?2:i===2?-6:6,i===1?42:47);
    }
    if(!s.route)return at(-2.65+(i-2)*1.04,73+Math.abs(i-2));
    if(s.route==='truck'&&g.nav.truck[1]>45&&p.z>51)return at(-2.6+(i-2)*1.09,g.nav.truck[1]+4.8+.43*Math.abs(i-2));
    return at(4+i*1.46,44+(i%2)*3);
  }
  if(s.phase===2){
    const solo=lead===p||!g.me.hp;
    const split=i>1||solo;
    const id=lead.x<0?'B':'A';
    const key=s.stations[id]?id:!g.me.hp?(id==='B'?'A':'B'):null;
    const safe=!g.enemies.some(e=>e.hp&&d(p,e)<6&&canSee(g,p,e));
    if(split&&key&&safe&&(lead.z<34||solo)){
      const goal=g.points[key];
      if(d(p,goal)<1.78&&(i===2||!g.party[2].hp||solo)){
        p.action=key;
        return p;
      }
      if(key==='A'&&p.z>30&&p.x>-15)return at(-19,33.2);
      return goal;
    }
    if(p.hp<28&&p.x< -15&&p.z>14&&p.z<28)return at(-19,33);
    if(!g.me.hp&&s.stations.A===false&&s.stations.B===false)return at(0,8);
  }
  if(s.phase===3){
    if(s.status==='intermission')return at((i-2)*1.4,-19);
    if(lead.z<4||!g.me.hp){
      // Clear blind spots behind the server desk instead of stacking on it.
      if(!s.connected&&!g.clean&&p.z<2&&(!g.me.hp||i!==1||!g.party.slice(2).some(b=>b.hp))){
        const guard=closest(p,g.enemies.filter(e=>e.hp&&e.z<2&&e.z> -22));
        if(guard&&!canSee(g,p,guard))return guard;
      }
      if(!s.connected||p===g.party.slice(1).find(q=>q.hp)){
        const goal=g.points.link;
        if(!g.me.hp&&g.clean&&d(p,goal)<1.75&&!s.connected)p.action='link';
        return goal;
      }
      return at(side*7.9,-13.1);
    }
  }
  if(s.phase===4&&g.lift===-4.5){
    if(!s.hp)return at((i-2)*1.85,-70);
    const evade=threat(g,p);if(evade)return evade;
    if(g.boss.lock?.target===p)return at(side*11,-46);
    if(i===1)return at(3,-40);
    return at(side*13.6,g.boss.clock>12?-61:-47);
  }
  const q=at(lead.x+(i===1?-1:1)*1.6,lead.z+1.95+i*.35);
  return g.nav.can(q.x,q.z,.5)?q:lead;
}
export function support(g,p,t){
  if(!t||p.utility>0||p.load>0)return;
  const boss=t===g.boss;
  if(g.campaign){
    const key=p.ultimate>=p.ultMax&&!p.boost?'X':({Myth:'C',Miro:'C',Scout:'C',Coda:'E',Bastion:'Q',Vitra:'Q',Suture:'Q',Speare:'Q',Amore:'Q',Warden:'Q',Dune:'C',Bruma:'C'})[p.hero];
    if(!boss||key==='Q'&&['Warden','Bastion','Vitra'].includes(p.hero)){
      cast(g,p,key,t);p.utility=key==='X'?4:g.rules.refill*(p.overclock?.8:1);
    }
    return;
  }
  if(p.hero==='Scout'){
    for(const e of g.enemies)if(d(e,t)<7)e.visible=5;
    g.emit('scan',{pos:center(t)});p.utility=14;
  }else if(p.hero==='Bastion'){
    if(!boss&&p.hp<50&&d(p,t)>7){
      const spot=aim(p,towards(p,t),0,4);spot.y=(g.nav.floor?.(spot.x,spot.z,0)??level(spot.x,spot.z))+1.28;
      g.smoke.push({...spot,life:5});g.emit('smoke',{pos:spot});
    }else p.armor=Math.min(50,p.armor+18);
    p.utility=19;
  }else if(p.hero==='Miro'){
    g.throwable(p,'grenade',t);p.utility=18;
  }
}
export function detectable(p,e){
  return !(e.hunt?.conceal>.65)||e.visible>0||d(p,e)<2;
}
export function squadAI(g,p,dt){
  const lead=g.me.hp?g.me:g.party.find(q=>q.hp),s=g.s,b=g.boss;
  p.think-=dt;p.utility-=dt;p.action=null;p.cool-=dt;p.load-=dt;
  if(g.liftTime||!lead)return;
  const quiet=s.phase===1&&!s.firstContact&&!g.assault;
  if(p.target?.knife&&!detectable(p,p.target))p.target=null;
  if(p.think<=0||p.target&&!p.target.hp){
    p.think=.19+g.rand()*.1;
    const scores=e=>d(p,e)-(e.type==='Sentry'||e.type==='Wasp'||e.type==='Engineer'?7:0)-(e.target?.action?8:0);
    const candidates=g.enemies.filter(e=>e.hp&&!e.retire&&detectable(p,e)&&d(p,e)<39&&canSee(g,p,e));
    p.target=quiet||s.phase===2&&!s.firstContact&&!g.cleaning?null:candidates.sort((a,b)=>scores(a)-scores(b))[0];
    if(!p.target&&g.engaged&&b.hp&&g.nav.sight(center(p),raised(b,1.9)))p.target=b;
  }
  const t=p.target,goal=botGoal(g,p,lead);
  if(p.action){
    p.hold=p.lastAction===p.action?p.hold+dt:dt;p.lastAction=p.action;
    if(p.hold>=g.points[p.action].time){g.use(p.action,p);p.hold=0}
    turn(p,g.points[p.action],dt);return;
  }
  p.lastAction=null;p.hold=0;
  if(t){
    turn(p,t,dt);
    const boss=t===b;
    if(p.cool<=0&&p.load<=0&&Math.abs(diff(towards(p,t),p.yaw))<.24){
      const socket=b.sockets(),part=boss&&Object.keys(b.parts).find(k=>b.parts[k]&&g.nav.sight(raised(p,p.eye),socket[k])&&
        (k==='Turret'?b.open>0:k.startsWith('Pod')?s.hp<=70:k.endsWith(p.x>b.x?'L':'R')));
      const target=boss?socket[part||'Hull']:center(t);
      if(g.nav.sight(raised(p,p.eye),target)){
        const hit=g.rand()<(boss?.8:clamp(.82-d(p,t)*.012,.4,.83));
        g.emit('shot',{who:p,from:raised(p,p.eye),to:target,hit});
        if(hit&&boss)g.bullet(b,part||'Hull',19,p,target);
        else if(hit)g.bullet(t,g.rand()<.16?'head':'body',31,p,target);
        p.cool=--p.ammo%4?.143:.65;
        if(g.campaign)p.cool/=(1+.1*p.upgrades.rapid)*(g.time<p.hasteFire?1.12:1);
  if(!p.ammo){p.load=(p.gun==='mp5'?2.4:2.5)*(g.time<p.hasteFire?.75:1);p.ammo=g.campaign?cap(p,1):25;g.emit('reload',{who:p})}
        if(t.hp)support(g,p,t);
      }
    }
  }
  if(goal){
    const x=p.x,z=p.z;
    g.nav.steer(p,goal,g.engaged?5.65:quiet?4.75:5.2,dt,.48);
    if(!t&&Math.hypot(p.x-x,p.z-z)>.001)turn(p,at(2*p.x-x,2*p.z-z),dt);
  }
  avoid(g,p);
  p.y=level(p.x,p.z,g.lift);
}
