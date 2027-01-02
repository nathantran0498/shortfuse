import {sentinel as stats} from './echo-balance.js';
import {yard,overhead} from '../../maps/breach-layout.js';
import {at,d,aim,raised,lerp,clamp,ball,diff,towards} from './breach-path.js';
export const names={Turret:'Pháo chính',Sensor_L:'Cảm biến trái',Sensor_R:'Cảm biến phải',Pod_L:'Bệ trái',Pod_R:'Bệ phải',Vent:'Tản nhiệt',Hull:'Thân xe'};
// Independent roof mount. The bearing and receiver are part of the hull.
export const gunHeight=4.13, barrelLength=1.05;
const pattern=[0,.012,-.009,.017];
function machineGun(){
  const mg={yaw:0,pitch:0,cool:1.25,target:null,round:0,next:0,nextTarget:0,aimPoint:null,fired:-1};
  function cancel(){
    mg.target=null;mg.round=0;mg.aimPoint=null;mg.next=0;
  }
  function tick(g,b,alive,dt){
    const pivot=raised(b,gunHeight);
    const visible=p=>p.hp&&d(b,p)<44&&g.nav.sight(pivot,raised(p,p.eye*.8))&&
      !g.smoke.some(m=>ball(pivot,raised(p,p.eye*.8),m,2.75)<1||d(m,p)<2.75);
    // Never start a burst during the cannon warning. Losing sight breaks tracking.
    mg.cool-=dt;
    if(mg.cool>0)return;
    if(!mg.target){
      if(b.lock)return;
      const choices=alive.filter(visible);
      if(!choices.length)return;
      mg.target=choices[mg.nextTarget%choices.length];
      mg.nextTarget++;mg.next=.6;
    }
    if(!visible(mg.target)){cancel();mg.cool=.35;return}
    // Commit to a point when the burst starts so strafing works, even at close range.
    const point=mg.aimPoint||raised(mg.target,mg.target.eye*.8);
    const delta=diff(towards(pivot,point),mg.yaw);
    mg.yaw+=clamp(delta,-dt*3.8,dt*3.8);
    mg.pitch=Math.atan2(point.y-pivot.y,d(pivot,point));
    mg.next-=dt;
    if(Math.abs(delta)>.035){mg.next=Math.max(.24,mg.next);return}
    if(mg.next>0)return;
    mg.aimPoint=point;
    const from=aim(pivot,mg.yaw,mg.pitch,barrelLength);
    const end=aim(from,mg.yaw+pattern[mg.round],mg.pitch,45);
    let limit=g.nav.line(from,end),victim=null;
    if(end.y<yard)limit=Math.min(limit,(from.y-yard)/(from.y-end.y));
    for(const p of alive){
      const hit=ball(from,end,raised(p,p.eye*.8),.36);
      if(hit<limit){limit=hit;victim=p}
    }
    mg.fired=b.clock;
    g.emit('shot',{id:'sentinelMG',who:b,from,to:lerp(from,end,limit),hit:!!victim});
    if(victim)g.damage(victim,stats.bullet,b);
    mg.next+=.14;
    if(++mg.round===pattern.length){
      cancel();
      const heavy=b.parts.Turret||(b.hp<=b.max*.7&&(b.parts.Pod_L||b.parts.Pod_R));
      mg.cool=heavy?3.25:1.65;
    }
  }
  return Object.assign(mg,{cancel,tick});
}
export function sentinel(){
  const max=stats.hp;
  const b={...at(0,-54,yard),yaw:0,turn:0,turret:0,max,hp:max,parts:{...stats.parts},
    cannon:3.4,rocket:2.6,pivot:0,sweep:0,lock:null,markers:[],open:0,clock:0,focus:0,mg:machineGun()};
  function loc(x,y,z,turret=false){
    const q=turret?b.turret:b.yaw;
    return at(b.x+x*Math.cos(q)+z*Math.sin(q),b.z+z*Math.cos(q)-.12*(+turret)-x*Math.sin(q),yard+y);
  }
  function sockets(){
    const a={Turret:loc(0,2.8,1.27,true),Vent:loc(0,1.83,-3.52),Hull:loc(0,1.62,0),Muzzle:loc(0,2.8,3.31,true)};
    for(const s of [-1,1]){
      const k=s>0?'L':'R';
      a['Pod_'+k]=loc(1.81*s,3.18,-.2,true);
      a['Sensor_'+k]=loc(1.51*s,2.33,1.35);
    }
    return a;
  }
  function trace(from,to){
    if(!b.hp)return;
    const a=sockets();let best=1,zone;
    function test(k,p,r){
      const t=ball(from,to,p,r);
      if(t<best){best=t;zone=k}
    }
    for(const k in b.parts)if(b.parts[k])test(k,a[k],k==='Turret'?(b.open>0?.81:.55):k.startsWith('Pod')?.69:.5);
    if(b.vent)test('Vent',a.Vent,1.14);
    // The hull follows the chassis, independent of the azimuth of the turret.
    for(const x of [-1.13,0,1.13])for(const z of [-2.41,0,2.41])test('Hull',loc(x,1.21,z),1.24);
    test('Hull',loc(0,2.42,0),1.13);
    test('Hull',raised(b,gunHeight-.13),.48);
    return zone&&{target:b,zone,t:best};
  }
  function hurt(game,zone,n,who){
    if(who?.empRounds)n*=1.35;
    if(!b.hp)return;
    if(b.parts[zone]){
      const amount=zone==='Turret'&&b.open<=0?n*.35:n;
      b.parts[zone]=Math.max(0,b.parts[zone]-amount);
      if(!b.parts[zone]){
        if(zone==='Turret')b.lock=null;
        game.mission.signal('break',zone);
      }
      n*=.52;
    }
    if(zone==='Vent'&&b.vent)n*=2;
    who.damage+=Math.min(n,b.hp);
    b.hp=Math.max(0,b.hp-n);
    game.mission.signal('hull',100*b.hp/b.max);
    if(!b.hp){if(game.campaign){who.kills++;game.bossCredit(who,80)}b.markers=[];b.lock=null;b.mg.cancel()}
  }
  function intercept(game,p){
    if(!b.hp||d(b,p)>7.2||game.s.phase!==4)return false;
    const key=diff(towards(b,p),b.yaw)>0?'Sensor_L':'Sensor_R';
    if(!b.parts[key]||!game.nav.sight(sockets()[key],p))return false;
    game.emit('intercept',{from:sockets()[key],to:{...p}});return true;
  }
  function tick(g,dt){
    if(!b.hp)return;
    const s=g.s;
    b.clock+=dt;b.open=Math.max(0,b.open-dt);b.vent=s.vent;
    if(s.hp<=70){
      b.x=4.35*Math.sin((b.clock-(b.start??=b.clock))*.39);
      if(s.hp<35){
        if(!b.pivot&&s.vent<=0){
          b.pivot=1.65;b.turn=b.yaw+Math.PI*(b.yaw>0?-1:1);
        }
        if(b.pivot){
          b.yaw+=(b.turn-b.yaw)*Math.min(1,dt/b.pivot);
          b.pivot=Math.max(0,b.pivot-dt);
          if(!b.pivot)g.mission.signal('pivot-complete');
        }
      }
    }
    const points=sockets(),alive=g.party.filter(p=>p.hp);
    const seen=alive.filter(p=>g.nav.sight(raised(b,2.78),raised(p,p.eye)));
    if(b.parts.Turret){
      if(!b.lock){
        b.cannon-=dt;
        const p=seen.includes(g.me)&&b.focus%2===0?g.me:seen[b.focus%seen.length];
        if(p){
          const delta=diff(towards(b,p),b.turret);
          b.turret+=clamp(delta,-dt*2,dt*2);
          if(b.cannon<=0&&Math.abs(delta)<.09){
            b.lock={target:p,point:raised(p,p.eye*.75),wait:1.75};b.focus++;
            g.emit('lock',{target:p});
          }
        }
      }else{
        const l=b.lock;l.wait-=dt;
        if(l.wait>.68&&l.target.hp&&seen.includes(l.target)){
          l.point=raised(l.target,l.target.eye*.75);b.turret=towards(b,l.point);
        }
        const a=raised(b,2.79),end=lerp(a,l.point,1.04);
        l.end=lerp(a,end,g.nav.line(a,end));
        if(l.wait<=0){
          g.emit('cannon',{from:points.Muzzle,to:l.end});
          for(const p of alive){
            if(!g.nav.sight(a,raised(p,p.eye)))continue;
            const u=ball(a,l.end,raised(p,p.eye*.75),.74);
            const dist=d(p,l.end);
            if(u<=1||dist<2.7)g.damage(p,u<=1?stats.direct:stats.splash*(1-dist/2.7),b);
          }
          b.lock=null;b.open=1.95;b.cannon=s.hp<35?2.5:3.65;
        }
      }
    }
    b.mg.tick(g,b,alive,dt);
    if(s.hp<=70&&(b.rocket-=dt)<=0){
      const targets=alive.filter(p=>!Number.isFinite(overhead(p.x,p.z)));
      for(const k of ['Pod_L','Pod_R']){
        if(!b.parts[k]||!targets.length)continue;
        const p=targets[b.sweep++%targets.length];
        let goal=at(p.x+clamp(p.vx*.6,-2,2),p.z+clamp(p.vz*.6,-2,2),yard);
        if(Number.isFinite(overhead(goal.x,goal.z))||!g.nav.can(goal.x,goal.z))goal=at(p.x,p.z,yard);
        b.markers.push({from:points[k],pos:goal,key:k,wait:2.2,r:3.35});
        g.emit('rocket',{from:points[k]});
      }
      b.rocket=s.hp<35?4.4:6.7;
    }
    b.markers=b.markers.filter(m=>{
      m.wait-=dt;if(m.wait>0)return true;
      g.emit('blast',{pos:m.pos,r:m.r});
      for(const p of alive)if(d(p,m.pos)<m.r&&overhead(p.x,p.z)===Infinity&&g.nav.sight(raised(m.pos,.3),raised(p,1)))
        g.damage(p,stats.rocket*(1-.52*d(p,m.pos)/m.r),b);
      return false;
    });
  }
  return Object.assign(b,{tick,hurt,intercept,trace,sockets});
}
