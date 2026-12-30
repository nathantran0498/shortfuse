import {trait,hasTrait,pistolScale} from './scenario-kit.js';
import {concealed} from './scenario-hunters.js';
import {Vector3} from '../../../vendor/three.module.min.js';
import {distance} from '../../maps/arena.js';
import {launchThrow,advanceThrow,flightStep,throwRange,throwHeight} from '../../agents/throw-motion.js';

export const demolition={damage:150,radius:3.5,fuse:1.25};
const enhanced={damage:225,radius:4.5,fuse:0};
export const demolitionFor=p=>hasTrait(p,trait.demolition)?enhanced:demolition;
export const splashRadius=1.6;
const half=.072;
export function ammunition(s,event,hit){
  const grenades=[];
  function launch(p,yaw,pitch,aim){
    const start={x:p.x,y:s.arena.ground(p.x,p.z)+p.height+1.63-.44*p.duck,z:p.z};
    grenades.push({...launchThrow('grenade',start,yaw,pitch,throwRange,false),yaw,owner:p,aim,spec:demolitionFor(p)});
  }
  function travel(g,dt){
    const origin=new Vector3(g.x,g.y,g.z);
    const delta=advanceThrow(g,dt),length=delta.length();
    const dir=delta.normalize();
    const wall=s.skills.wallHit(origin,dir,length);
    if(s.skills.barrierDistance(origin,dir)<=(wall?origin.distanceTo(wall.pos):length))return false;
    const next=origin.clone().addScaledVector(dir,length);
    const [w,d]=s.layout.bounds;
    if(wall){
      next.copy(wall.pos);
      if(!wall.horizontal){
        const normal=wall.normal??(wall.ceiling?new Vector3(0,-1,0):new Vector3(Math.sin(wall.yaw),0,Math.cos(wall.yaw)));
        if(normal.dot(dir)>0)normal.negate();
        next.addScaledVector(normal,.05);
        g.velocity.reflect(normal).multiplyScalar(.38);
      }
    }
    for(const [axis,extent] of [['x',w],['z',d]])if(Math.abs(next[axis])>extent-.05){
      next[axis]=Math.sign(next[axis])*(extent-.05);
      g.velocity[axis]*=-.38;
    }
    const floor=wall?.horizontal?wall.pos.y:s.arena.ground(next.x,next.z);
    if(next.y<=floor+half){
      next.y=floor+half;g.flying=false;g.fuse=g.spec.fuse;
    }
    g.x=next.x;g.y=next.y;g.z=next.z;
    if(!g.flying)event('landGrenade',g);
    return true;
  }
  function blast(at,owner,damage,radius,large){
    event(large?'detonate':'splash',at,owner,radius);
    for(const q of s.mobs){
      if(!q.hp||distance(at,q)>radius)continue;
      const feet=s.arena.ground(q.x,q.z)+q.height;
      const y=at.y??feet+1;
      if(Math.hypot(distance(at,q),Math.max(0,feet-y,y-feet-1.8))>radius)continue;
      if(!s.arena.open(at,q,0,y,feet+1)||s.skills.separated(at,q))continue;
      hit(q,owner,damage,'body','area');
    }
  }
  function bullet(z,p,value,zone='body',side=0){
    if(concealed(z))return;
    if(s.station?.switches.some(q=>q.operator===p)||s.dock?.filling(p)||s.dock?.squad.mechanic===p&&s.dock.squad.progress>0)return;
    if(!p.hp||!z.hp||s.phase!=='wave'||s.collapse)return;
    const {fire,blast:power}=p.upgrades;
    const {multiplier,bonus}=s.perks.bullet(z,p,zone);
    const slot=p.slot?p.botSlot:p.motion?.slot;
    hit(z,p,value*multiplier*pistolScale(p,slot),zone,null,bonus,side);
    if(s.collapse)return;
    if(power)blast({x:z.x,z:z.z,y:z.height+1},p,5*power,splashRadius,false);
    if(fire&&z.hp){
      // Refresh this shooter's burn without deferring its next tick during automatic fire.
      const burns=z.burns??=new Map();
      const burn=burns.get(p)??{next:.5,damage:3*fire};
      burn.ticks=4;burns.set(p,burn);
    }
  }
  function advance(dt){
    for(let i=grenades.length-1;i>=0;i--){
      const g=grenades[i];
      g.pending+=dt;
      while(g.pending+1e-9>=flightStep){
        g.pending-=flightStep;
        if(g.flying){
          if(!travel(g,flightStep)){grenades.splice(i,1);break;}
          if(g.flying)continue;
        }else g.fuse-=flightStep;
        if(g.fuse>1e-8)continue;
        blast(g,g.owner,g.spec.damage,g.spec.radius,true);
        grenades.splice(i,1);break;
      }
    }
    for(const z of s.mobs)if(z.hp&&z.burns?.size){
      for(const [p,burn] of z.burns){
        burn.next-=dt;
        while(burn.next<1e-8&&burn.ticks&&z.hp){
          hit(z,p,burn.damage,'body','burn');
          burn.next+=.5;burn.ticks--;
        }
        if(!burn.ticks)z.burns.delete(p);
      }
    }
  }
  // Aim at where a visible pack will be after the draw, flight and ground fuse.
  function aim(p,visible){
    const demolition=demolitionFor(p);
    const lead=visible.map(z=>{
      const delay=.34+Math.min(.85,distance(p,z)/23)+demolition.fuse;
      const t=Math.min(delay,7/Math.max(.1,Math.hypot(z.vx||0,z.vz||0)));
      const at={x:z.x+(z.vx||0)*t,z:z.z+(z.vz||0)*t};
      const spot=s.arena.clear(at.x,at.z)&&s.arena.open(z,at)?at:z;
      return {x:spot.x,z:spot.z,hp:z.hp};
    });
    let best=null,value=0;
    for(const center of lead){
      const pack=lead.filter(z=>distance(center,z)<demolition.radius*1.35);
      if(pack.length<2)continue;
      const at={x:0,z:0};
      for(const z of pack){at.x+=z.x/pack.length;at.z+=z.z/pack.length;}
      const d=distance(at,p);
      if(d<2.8||d>throwRange-1||!s.arena.clear(at.x,at.z)||!s.arena.open(p,at,.1)||s.skills.separated(p,at))continue;
      const overlap=q=>q&&distance(at,q)<demolition.radius*1.65;
      if(s.bots.some(b=>overlap(b.action?.grenadeAt))||grenades.some(g=>overlap(g.flying?g.aim:g)))continue;
      const caught=lead.filter(z=>distance(at,z)<demolition.radius-.4&&s.arena.open(at,z));
      const score=caught.reduce((n,z)=>n+Math.min(z.hp,demolition.damage),0);
      if(caught.length<2||score<210||score<=value)continue;
      value=score;
      best={at,yaw:Math.atan2(p.x-at.x,p.z-at.z),pitch:-Math.atan2(throwHeight,d)};
    }
    return best;
  }
  return {bullet,grenades,launch,advance,aim};
}
