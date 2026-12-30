import {acidFootprint,contains} from './acid-footprint.js';
import {Vector3} from '../../../vendor/three.module.min.js';
import {distance} from '../../maps/arena.js';

// Release socket sampled from Spitter's AcidSpit at its authored contact frame.
// Offsets are in actor space, before turning toward the locked target.
export const travelTime=.78;
export const lifetime=3.2;
export function spit(z,target){
  const dx=Math.sin(z.yaw),dz=Math.cos(z.yaw);
  const sx=z.x+.49*dx+.01*dz,sz=z.z+.49*dz-.01*dx,sy=1.46+z.height+(z.ground||0);
  return {x:target.x,z:target.z,sx,sy,sz,age:0,r:2.5,tick:travelTime,
    point:new Vector3(sx,sy,sz),mouth:new Vector3(z.x,sy,z.z)};
}
export function acidAt(a,age,out=new Vector3()){
  const t=Math.min(1,Math.max(0,age/travelTime));
  return out.set(a.sx+(a.x-a.sx)*t,(1-t)*((a.sy??1.4)+5*t),a.sz+(a.z-a.sz)*t);
}
export function inAcid(arena,a,p,padding=0){
  const d=distance(p,a);
  if(d>a.r+padding+1e-7)return false;
  const floor=a.support?a.y:arena.ground(p.x,p.z);
  if(Math.abs((p.ground??floor)-(a.y??floor))>.25)return false;
  // Bots allow a little stopping distance outside the rim, but never
  // mistake a safe spot behind a wall for a hazard.
  let sample=p;
  if(padding&&d>=a.r){
    const k=(a.r-.001)/d;
    sample={x:a.x+(p.x-a.x)*k,z:a.z+(p.z-a.z)*k};
    if(!arena.open(sample,p,0,floor+.035,floor+.035))return false;
  }
  return acidFootprint(arena,a).some(poly=>contains(poly,sample));
}
const end=new Vector3(),dir=new Vector3(),up=new Vector3(0,1,0);
// Segment vs a standing/crouched player's vertical capsule body. The first
// obstruction wins, even if the target moved while the projectile was airborne.
function bodyDistance(p,start,axis,length){
  if(!p.hp)return Infinity;
  const x=start.x-p.x,z=start.z-p.z,r=.37;
  const base=(p.ground||0)+(p.height||0),top=base+1.8-.46*(p.duck||0);
  const k=axis.x**2+axis.z**2,b=x*axis.x+z*axis.z,c=x*x+z*z-r*r;
  const d=b*b-k*c;
  if(d<0||k<1e-9)return Infinity;
  let enter=Math.max(0,(-b-Math.sqrt(d))/k),exit=Math.min(length,(-b+Math.sqrt(d))/k);
  if(Math.abs(axis.y)>1e-7){
    const a=(base-start.y)/axis.y,t=(top-start.y)/axis.y;
    enter=Math.max(enter,Math.min(a,t));exit=Math.min(exit,Math.max(a,t));
  }else if(start.y<base||start.y>top)return Infinity;
  return enter<=exit?enter:Infinity;
}

function sweep(s,a,start,to,event){
  const length=dir.subVectors(to,start).length();
  if(length<1e-8)return true;
  dir.normalize();
  const wall=s.skills.wallHit(start,dir,length);
  let limit=wall?start.distanceTo(wall.pos):length,body;
  for(const p of s.party){
    const t=bodyDistance(p,start,dir,limit);
    if(t<limit){limit=t;body=p;}
  }
  const stop=s.skills.barrierDistance(start,dir);
  if(stop<=limit){
    a.point.copy(start).addScaledVector(dir,stop);
    event('acidBlocked',a);return false;
  }
  const y=s.arena.ground(to.x,to.z);
  if(!body&&!wall&&to.y>y+.000001){a.point.copy(to);return true;}
  const point=start.clone().addScaledVector(dir,limit);
  const normal=up.clone();
  if(body)normal.set(point.x-body.x,0,point.z-body.z).normalize();
  else if(wall){
    if(wall.horizontal)a.support=wall.box;
    else if(wall.ceiling)normal.negate();
    else if(wall.normal)normal.copy(wall.normal);
    else normal.set(Math.sin(wall.yaw),0,Math.cos(wall.yaw));
    if(normal.dot(dir)>0)normal.negate();
  }else point.y=y;
  a.point.copy(point);
  a.contact={at:a.age,normal,body:!!body,box:body?null:wall?.box};
  // Side impacts drain on the near face. Acid on a ledge stays on the ledge.
  const offset=body?.035:.0001;
  a.x=point.x+normal.x*offset;a.z=point.z+normal.z*offset;
  a.y=a.support?point.y:s.arena.ground(a.x,a.z);
  event('acidImpact',a);
  return true;
}
export function advanceAcid(s,a,dt,event,hurt){
  // A broken temporary wall takes its stain with it. Keep any liquid that
  // already drained to the ground, but never suspend a pool on a missing top.
  if(a.contact?.box?.panel&&!s.skills.hasSurface(a.contact.box)){
    if(a.support)return false;
    a.contact.box=null;
    a.contact.detached=true;
  }
  const until=a.age+dt;
  if(a.point&&!a.contact){
    if(a.mouth){
      const mouth=a.mouth;a.mouth=null;
      if(!sweep(s,a,mouth,a.point,event))return false;
    }
    while(!a.contact&&a.age<until&&a.age<travelTime){
      // Bound the curvature error on slow frames, testing interception at
      // the same positions as the rendered head, never on settled acid.
      if(s.skills.intercept(a)){event('acidBlocked',a);return false;}
      a.age=Math.min(until,travelTime,a.age+1/90);
      if(!sweep(s,a,a.point,acidAt(a,a.age,end),event))return false;
    }
  }
  a.age=until;
  while(a.tick<lifetime&&a.age>=a.tick){
    a.tick+=.5;
    for(const p of s.party)if(inAcid(s.arena,a,p))hurt(p,9,a);
  }
  return a.age<lifetime;
}
