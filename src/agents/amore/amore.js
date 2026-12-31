import {duration} from '../../effects/status-effects.js';
import {applyFlash} from '../../effects/flash.js';
import {reflected,fieldContact} from '../vitra/vitra.js';
import {Box3,Ray,Vector3} from '../../../vendor/three.module.min.js';
import {metre} from '../../effects/sand.js';
import {feet} from '../../maps/arena.js';
import {intersectCover} from '../../maps/wall-box.js';

export const wildDuration=20;
export const atomizerRange=12*metre,atomizerHalfAngle=50*Math.PI/180;
const range=atomizerRange,halfCone=Math.cos(atomizerHalfAngle);
const chest=q=>new Vector3(q.x,feet(q)+1.18-.34*q.duck,q.z);
const ray=new Ray(),hit=new Vector3(),box=new Box3();

export function perfumeDevices({onAbility,separated,roster,targets=()=>roster,objects,blocked,covered,wallHit,layout,arena,sound,reveal,remove,fx,onDetect}) {
  function scan(o) {
    const from=o.box.getCenter(new Vector3());
    o.locks??=new Map();
    for(const q of roster) {
      if(!q.hp || q.team===o.owner.team) {o.locks.delete(q);continue;}
      const to=chest(q),dx=to.x-o.x,dz=to.z-o.z;
      const lock=o.locks.get(q);
      if(lock && lock.next>o.age+1e-8) continue;
      const visible=from.distanceTo(to)<=range &&
        -dx*Math.sin(o.base)-dz*Math.cos(o.base)>=halfCone*Math.hypot(dx,dz) &&
        !covered(from,to) && !blocked(from,to);
      // A locked shot still fires at the last visible point after a dodge.
      // Never track through a wall. New arrivals get independent lock timers.
      if(!lock?.aim) {
        if(visible) {
          o.locks.set(q,{aim:to,fire:o.age+1.5});
          sound('beep',o);
        }
        continue;
      }
      if(visible) lock.aim=to;
      if(o.age+1e-8<lock.fire) continue;
      const dir=lock.aim.sub(from).normalize();
      objects.add({kind:'oilJet',emitter:o,owner:o.owner,key:'C',x:from.x,y:from.y,z:from.z,dir,age:0,left:range});
      sound('deploy',o);onAbility?.('device',o);
      o.locks.set(q,{next:lock.fire+3.5});
    }
  }
  function fly(o,dt) {
    const from=new Vector3(o.x,o.y,o.z),step=Math.min(o.left,18*metre*dt);
    const wall=wallHit(from,o.dir,step);
    let distance=wall?from.distanceTo(wall.pos):step+1e-8,victim;
    ray.set(from,o.dir);
    for(const q of targets()) if(q.hp) {
      const y=feet(q);
      box.min.set(q.x-.29,y,q.z-.29);
      box.max.set(q.x+.29,y+1.86-.44*q.duck,q.z+.29);
      const bounds=q.controlled?q.box:box;
      const d=bounds.containsPoint(from)?0:ray.intersectBox(bounds,hit)?hit.distanceTo(from):Infinity;
      if(d<distance) {distance=d;victim=q;}
    }
    const end=from.clone().addScaledVector(o.dir,Math.min(step,distance));
    if(separated?.(from,end) || layout.occludes?.(from,end) || end.y<arena.ground?.(end.x,end.z) ||
       end.y>arena.ceiling(end.x,end.z)) {remove(o);return;}
    o.x=end.x;o.y=end.y;o.z=end.z;o.left-=step;
    if(victim) {
      if(!reflected(victim,'flash')) applyFlash(victim.kit,'atomizer',duration.flash);
      if(!victim.controlled && victim.team!==o.owner.team) {
        reveal(victim,2);onAbility?.('control',o,victim);onAbility?.('detect',o,victim);
        // Staggered hits from a single volley share one detection call.
        const device=o.emitter;
        if(device && device.age>=(device.nextCall??0)) {
          device.nextCall=device.age+2;
          onDetect?.(o.owner,'c-detect');
        }
      }
      fx('splash',o,.34);
    }
    if(victim || wall || o.left<=1e-8) remove(o);
  }
  return {scan,fly};
}

// One radial profile drives both the smoke mesh and the gameplay checks.
// Sample the full height of each obstacle, including rotated Bastion panels.
export const segments=512;
const tau=Math.PI*2;
export function shapeWild(o,walls,arena) {
  const span=new Float32Array(segments).fill(o.radius);
  const origin=new Vector3(o.x,o.y,o.z);
  for(const b of walls) {
    if(b.max.y<=o.y+.03 || b.min.y>=o.y+o.h) continue;
    origin.y=Math.max(o.y,b.min.y)+.001;
    if(b.distanceToPoint(origin)>o.radius) continue;
    ray.origin.copy(origin);
    for(let i=0;i<segments;i++) {
      const theta=tau*i/segments;
      ray.direction.set(Math.cos(theta),0,Math.sin(theta));
      if(intersectCover(ray,b,hit)) span[i]=Math.min(span[i],Math.max(0,origin.distanceTo(hit)-.012));
    }
  }
  if(arena.ground) for(let i=0;i<segments;i++) {
    const theta=tau*i/segments,dx=Math.cos(theta),dz=Math.sin(theta);
    for(let d=.2;d<span[i];d+=.2) {
      const x=o.x+d*dx,z=o.z+d*dz;
      if(arena.ground(x,z)>o.y+o.h || arena.ceiling(x,z)<o.y+.05) {span[i]=d-.2;break;}
    }
  }
  // Inset silhouette corners so interpolation cannot leak past the wall.
  o.edges=span.map((r,i)=>Math.min(r,span[(i+1)%segments],span[(i+segments-1)%segments]));
}
export function inWild(o,x,y,z,reach=o.reach) {
  if(y<o.y || y>o.y+o.h) return false;
  const dx=x-o.x,dz=z-o.z,d2=dx*dx+dz*dz;
  if(d2>reach*reach) return false;
  const a=(Math.atan2(dz,dx)/tau+1)*segments,i=Math.floor(a);
  const a0=o.edges[i%segments],a1=o.edges[(i+1)%segments];
  return d2<=(a0+(a1-a0)*(a-i))**2;
}
export function crossesWild(a,b,o) {
  if(o.opacity<.5 || !o.reach) return false;
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  const start=inWild(o,a.x,a.y,a.z);
  if(start!==inWild(o,b.x,b.y,b.z)) return true;
  const n=Math.ceil(Math.hypot(dx,dy,dz)/.24);
  for(let i=1;i<n;i++) {
    const f=i/n;
    if(start!==inWild(o,a.x+dx*f,a.y+dy*f,a.z+dz*f)) return true;
  }
  return false;
}
// Allies are affected only while in contact. Leave timed effects from
// Bruma, Dune and hostile Wild Mist on their own clocks.
export function friendlyWildSight(objects,q) {
  if(q.hp) for(const o of objects) {
    if(o.kind==='wild' && o.owner.team===q.team && o.contacts?.nearsight?.get(q.kit))return 1;
  }
  return 0;
}
export function updateWild(o,dt,roster,remove) {
  if(o.age+1e-8>=wildDuration) return remove(o);
  if(!o.owner.hp || o.fading) {
    o.fading=true;
    o.opacity=Math.max(0,o.opacity-dt/2);
    if(o.opacity<=1e-8) {remove(o);return;}
  } else o.reach=o.radius*Math.min(1,o.age/4);
  for(const q of roster) {
    const inside=q.hp && feet(q)+(q.controlled?q.h:1.86-.44*q.duck)>=o.y &&
      inWild(o,q.x,Math.max(o.y,feet(q)),q.z);
    const enemy=q.team!==o.owner.team;
    if(fieldContact(o,q,'nearsight',inside) && enemy && q.kit.nearsight<=2)
      q.kit.nearsight=q.kit.nearsightDuration=2;
    if(fieldContact(o,q,'paranoia',inside && enemy)) q.kit.paranoia=2;
  }
}
