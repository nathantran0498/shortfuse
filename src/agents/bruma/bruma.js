import {metre,poolHeight} from '../../effects/sand.js';
import {feet,distance} from '../../maps/arena.js';
import {fieldContact,reflected} from '../vitra/vitra.js';

export const storm={eye:7*metre,outer:12*metre,form:1.5,life:16,fade:.4};
export const stormEnd=storm.form+storm.life;
const active=o=>o.kind==='cyclone' && o.age+1e-8>=storm.form && o.age+1e-8<stormEnd;

// First intersection with either cylindrical face, even when the endpoints
// are on the same side. Use the horizontal projection of a unit 3D ray.
export function stormDistance(objects,a,dir) {
  const l=dir.x**2+dir.z**2;
  if(!l) return Infinity;
  let nearest=Infinity;
  for(const o of objects) if(active(o)) {
    const x=a.x-o.x,z=a.z-o.z,b=x*dir.x+z*dir.z;
    for(const r of [storm.eye,storm.outer]) {
      const d=b*b-l*(x*x+z*z-r*r);
      if(d<=0) continue;
      const root=Math.sqrt(d),near=(-b-root)/l,far=(-b+root)/l;
      if(far>=0) nearest=Math.min(nearest,near>=0?near:far);
    }
  }
  return nearest;
}
export function inCyclone(objects,p) {
  let level=0;
  for(const o of objects) if(active(o)) {
    const d=distance(p,o);
    if(d>=storm.eye && d<=storm.outer) level=Math.max(level,o.owner.team===p.team ? .38 : 1);
  }
  return level;
}
function chill(q,seconds) {
  if(q.kit.chill<=seconds) q.kit.chill=q.kit.chillDuration=seconds;
}
export function pressureField(o,roster,arena,sound,alignDrone) {
  if(o.pulled) return;
  const pull=o.age+1e-8>=.8;
  for(const q of roster) {
    const floor=q.hp && q.kind!=='camera'?poolHeight(o,q.x,q.z,arena.ground):null;
    if(!fieldContact(o,q,'chill',floor!==null && Math.abs(feet(q)-floor)<.55)) continue;
    const d=distance(q,o);
    if(pull && d>0) {
      const f=Math.min(1,.65*metre/d);
      arena.move(q,(o.x-q.x)*f,(o.z-q.z)*f);
      if(q.kind==='drone') alignDrone(q);
    }
    if(pull) chill(q,2);
    else q.kit.pressure=Math.max(q.kit.pressure,.8-o.age);
  }
  if(pull) {o.pulled=true;sound('brPull',o);}
}
export function coldBoundary(o,roster) {
  for(const q of roster) {
    if(!q.hp || q.kind==='camera' || q.team===o.owner.team) {o.inside.delete(q.kit);continue;}
    const inside=distance(o,q)**2+(feet(q)+(q.controlled?q.h/2:.9-.44*q.duck)-o.y-.45)**2<=o.radius**2;
    if(inside===o.inside.has(q.kit)) continue;
    if(inside) o.inside.add(q.kit);else o.inside.delete(q.kit);
    if(!reflected(q,'chill')) chill(q,.75);
  }
}
