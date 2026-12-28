import {Box3,Vector3} from '../../../vendor/three.module.min.js';
import {wardenSpec} from './warden-devices.js';
import {distance,feet} from '../../maps/arena.js';
import {metre} from '../../effects/sand.js';
import {reflected} from '../vitra/vitra.js';
import {setupRanges} from '../setup-ranges.js';

const {Q,C,E,X}=wardenSpec;
const v=(...xyz)=>new Vector3(...xyz);
const point=o=>v(o.x,o.y??0,o.z);
const eps=1e-8;
export const wardenKeys={interceptor:'Q',magnet:'C',gate:'E',disarm:'X'};
export const readyToIntercept=o=>o && !o.disabled && o.activateAt==null && o.age+eps>=Q.arm;
export function interceptPoint(o) {
  // A moving front is still a projectile until it reaches its end. A smoke
  // carrier is vulnerable only in flight. Warp, beams and fields are exempt.
  if(o.kind==='mistJet') return o.start.clone().addScaledVector(o.dir,o.traveled);
  if(o.kind==='warp'||o.kind==='laser'||o.kind==='reflect'||o.kind==='perfume') return;
  if(o.flying || o.kind==='footdisc' || o.kind==='interrupter' || o.kind==='oilJet' ||
      (o.kind==='sensor' && !o.box)) return point(o);
  if((o.kind==='camera'||o.kind==='drone') && o.hp>0 && !o.disabled)
    return o.box?.getCenter(v())??point(o);
}
function box(center,size) {return new Box3().setFromCenterAndSize(center,v(size,size,size));}
export function interceptorPlacement(surface,start,dir,buying,allowed) {
  const range=setupRanges.interceptor.place;
  const hit=surface.trace(start,dir,range*metre+eps);
  const reason=`Chọn mặt phẳng trên sàn, tường hoặc trần trong phạm vi ${range} m`;
  if(!hit) return {valid:false,reason};
  const {pos,normal,box}=hit;
  const at={...pos,normal,support:box?.panel?box:null};
  if(box?.gate || box?.transparent || normal.dot(dir)>=0 || !surface.supported(hit,.16))
    return {valid:false,reason,at};
  if(buying && !allowed(pos)) return {valid:false,reason:'Ngoài khu vực mua đồ',at};
  return {valid:true,at};
}

export function gatePlacement(surface,start,dir,buying,allowed) {
  const reason=`Chọn tường trong ${setupRanges.gate.place} m, đối diện tường song song cách tối đa ${E.span} m`;
  const a=surface.trace(start,dir,setupRanges.gate.place*metre+eps);
  const solid=h=>h && !h.box?.gate && !h.box?.transparent && Math.abs(h.normal.y)<.35;
  if(!solid(a)) return {valid:false,reason};
  const fail={valid:false,reason,at:a.pos};
  const b=surface.trace(a.pos.clone().addScaledVector(a.normal,.03),a.normal,E.span*metre-.03+eps);
  if(!solid(b) || b.normal.dot(a.normal)>-.9986 || a.pos.distanceTo(b.pos)<.55 ||
     !surface.supported(a,.115) || !surface.supported(b,.115)) return fail;
  if(buying && (!allowed(a.pos)||!allowed(b.pos))) return {...fail,reason:'Ngoài khu vực mua đồ'};
  return {valid:true,at:{...a.pos,normal:a.normal,end:b.pos,support:a.box?.panel?a.box:null,
    otherSupport:b.box?.panel?b.box:null},kind:'gate'};
}

export function wardenKit({onAbility,objects,roster,remove,covered,separated,layout,arena,reveal,sound,alert,onFollowUp}) {
  const hostile=(o,p)=>p.hp>0 && p.team!==o.owner.team;
  function activate(o) {
    if(!readyToIntercept(o)) return false;
    o.activateAt=o.age;o.hits=[];sound('wd-switch',o);
    return true;
  }
  // The bot tests hypothetical flight paths with the same emitter, 3D
  // reach and obstruction rules as the live device.
  function canIntercept(o,hit,start=point(o).addScaledVector(o.normal,.14)) {
    return Math.hypot(hit.x-o.x,hit.y-o.y,hit.z-o.z)<=Q.radius*metre+eps &&
      !covered(start,hit) && !separated(start,hit) && !layout.occludes?.(start,hit);
  }
  function intercept(dt) {
    // Run before any of the flight solvers can apply a payload.
    for(const o of objects) {
      if(o.kind!=='interceptor'||o.disabled||!o.owner.hp||o.activateAt==null ||
         o.age-o.activateAt>=Q.duration || o.hits.length>=Q.capacity) continue;
      const next=(o.hits.at(-1)?.at??-Infinity)+Q.interval;
      if(next>o.age+dt+eps || next>=o.activateAt+Q.duration) continue;
      const center=point(o),start=center.clone().addScaledVector(o.normal,.14);
      let chosen,spot,best=Infinity;
      for(const item of objects) {
        if(item.owner.team===o.owner.team) continue;
        const hit=interceptPoint(item);
        if(!hit) continue;
        const cost=hit.distanceTo(start)+(item.controlled?Q.radius*metre:0);
        if(cost>=best || !canIntercept(o,hit,start)) continue;
        chosen=item;spot=hit;best=cost;
      }
      if(!chosen) continue;
      o.hits.push({at:Math.max(o.age,next),to:spot.clone().sub(center).divideScalar(metre)});
      remove(chosen);sound('wd-zap',o);
      if(o.hits.length===1) onFollowUp?.(o.owner,'q-first-intercept');
    }
  }
  function mount(o) {
    if(o.kind==='interceptor') {
      o.box=box(point(o).addScaledVector(o.normal,.14),.32);
      sound('wd-servo',o);
    } else if(o.kind==='gate') {
      const a=point(o),axis=o.normal;
      o.box=box(a.clone().addScaledVector(axis,.065),.23);
      // The trace allows epsilon at the exact range limit. Keep that
      // rounding error out of the renderer's strict span check.
      o.span=Math.min(E.span,a.distanceTo(o.end)/metre);
      o.previous=new Map();
      const end=o.partner={kind:'gateEnd',key:'E',owner:o.owner,main:o,...o.end,age:0,
        hp:E.hp,h:.19,box:box(o.end.clone().addScaledVector(axis,-.065),.23)};
      objects.add(end);sound('wd-bridge',o);
    }
  }
  function land(o) {
    if(o.kind==='magnet') {
      o.bound=new Set();
      for(const p of roster) if(hostile(o,p) && distance(o,p)<=o.radius+eps && Math.abs(feet(p)-o.y)<2.1) {
        if(reflected(p,'magnet')) continue;
        o.bound.add(p);
        (p.kit.bindings??=new Set()).add(o);
        p.kit.magnet=C.duration;onAbility?.('snare',o,p);
      }
      sound('wd-bind',o);
    } else if(o.kind==='disarm') {
      o.box=box(point(o).addScaledVector(o.normal,.08),.38);
      o.scanned=new Set();o.beat=-1;
      sound('wd-impact',o);
    }
  }
  function detach(o) {
    if(o.partner) remove(o.partner);
    if(o.main) remove(o.main);
    if(o.kind==='disarm') sync();
    if(o.bound) for(const p of o.bound) {
      p.kit.bindings?.delete(o);
      if(!p.kit.bindings?.size) p.kit.magnet=0;
    }
  }
  function gate(o,buying) {
    if(o.support && ![...objects].some(item=>item.box===o.support) ||
       o.otherSupport && ![...objects].some(item=>item.box===o.otherSupport)) return remove(o);
    const t=o.age;
    if(t+eps<E.link || buying) return;
    if(o.target) {
      if(t+eps>=o.triggerAt+E.delay) {
        if(hostile(o,o.target)) {
          reveal(o.target,E.reveal);onAbility?.('detect',o,o.target);
          alert?.(o.owner.team,'Cổng Từ phát hiện địch',o.target);
          sound('wd-scan',o);
          onFollowUp?.(o.owner,'e-detect');
        }
        remove(o);
      }
      return;
    }
    const dx=o.end.x-o.x,dz=o.end.z-o.z,len=Math.hypot(dx,dz);
    for(const p of roster) {
      if(!hostile(o,p)) {o.previous.delete(p);continue;}
      const foot=feet(p),along=((p.x-o.x)*dx+(p.z-o.z)*dz)/len;
      const side=((p.z-o.z)*dx-(p.x-o.x)*dz)/len;
      const prev=o.previous.get(p);
      o.previous.set(p,{side,along,foot});
      const crosses=prev && side*prev.side<0;
      if(!crosses && Math.abs(side)>.25) continue;
      const u=crosses?side/(side-prev.side):0;
      const at=crosses?along+(prev.along-along)*u:along;
      const base=crosses?foot+(prev.foot-foot)*u:foot;
      const y=o.y+(o.end.y-o.y)*at/len;
      if(at<0||at>len||y<base-.05||y>base+1.8-.44*(p.duck||0)) continue;
      o.target=p;o.triggerAt=t;o.trigger=o.partner.trigger=true;
      if(!reflected(p,'gateSlow')) p.kit.gateSlow=E.slow;
      onAbility?.('snare',o,p);onAbility?.('device',o,p);
      sound('wd-trip',o);
      break;
    }
  }
  function sweep(o) {
    const t=o.age-X.fuse;
    if(t < -eps) {
      const beat=o.age<4?Math.floor(o.age):Math.floor(o.age*4);
      if(o.beat!==beat){o.beat=beat;sound(o.age<4?'wd-tick':'wd-alarm',o);}
      return;
    }
    if(o.box) {delete o.box;delete o.hp;sound('wd-pulse',o);}
    const before=o.front??-1;
    o.front=Math.min(1,Math.max(0,t)/X.sweep)*o.radius;
    for(const p of roster) {
      if(!hostile(o,p)||o.scanned.has(p)) continue;
      const d=Math.hypot(p.x-o.x,feet(p)-o.y,p.z-o.z);
      if(d>o.front+eps || d<before-eps) continue;
      o.scanned.add(p);
      if(!reflected(p,'disarmed')) {
        p.kit.disarmed=X.lock;
        if(p.motion?.slot===1) p.motion.equip(p.guns?.[2]?2:3,true);
      }
      reveal(p,X.reveal);onAbility?.('detect',o,p);onAbility?.('control',o,p);onAbility?.('beam',o,p);
    }
    if(t+eps>=X.sweep) remove(o);
  }
  function tick(o,buying) {
    if(o.kind==='gate') gate(o,buying);
    if(o.kind==='interceptor' && o.activateAt!=null && o.age-o.activateAt+eps>=Q.duration) {
      sound('wd-collapse',o);remove(o);
    }
    if(o.kind==='magnet' && o.age+eps>=C.duration) remove(o);
    if(o.kind==='disarm') sweep(o);
  }
  function sync() {
    for(const p of roster) {
      p.kit.disarmWarning=0;
      if(p.kit.bindings) for(const field of p.kit.bindings) {
        if(!p.hp) {field.bound.delete(p);p.kit.bindings.delete(field);continue;}
        // Catch direct relocations as well as movement through the arena.
        const d=distance(field,p);
        if(d>field.radius) {
          p.x=field.x+(p.x-field.x)*field.radius/d;
          const z=field.z+(p.z-field.z)*field.radius/d;
          if(arena?.respectsBase?.(p,z)!==false)p.z=z;
        }
      }
    }
    for(const o of objects) if(o.kind==='disarm' && !o.flying && o.age<X.fuse) {
      for(const p of roster) if(hostile(o,p) && Math.hypot(p.x-o.x,feet(p)-o.y,p.z-o.z)<=o.radius+eps)
        p.kit.disarmWarning=Math.max(p.kit.disarmWarning,X.fuse-o.age);
    }
  }
  return {activate,canIntercept,intercept,mount,land,detach,tick,sync};
}
