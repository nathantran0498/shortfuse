import {reflected} from '../vitra/vitra.js';
import {Box3,Vector3} from '../../../vendor/three.module.min.js';
import {metre} from '../../effects/sand.js';
import {feet,distance} from '../../maps/arena.js';
import {fireSensor,throwInterrupter,interrupter,sensor,aftershock} from './coda-motion.js';

export const codaKinds=new Set(['footdisc','interrupter','sensor','aftershock']);
const electronics=new Set(['interceptor','gate','gateEnd','alarm','trap','camera','atomizer','sensor']);
const noises=new Set(['step','land','shot','suppressed']);
const pos=o=>new Vector3(o.x,o.y,o.z);
const feetAt=p=>new Vector3(p.x,feet(p),p.z);
const move=(o,{x,y,z})=>Object.assign(o,{x,y,z});
const discRange=18*metre,discSteps=120,rollSpeed=6.45*metre;
const cone=Math.cos(aftershock.halfAngle);

// Marks stay where the enemies were at cast time, even if Coda turns.
export const inAftershock=(o,p)=>o.marks.some(m=>distance(p,m)<=o.radius && Math.abs(feet(p)-m.y)<=aftershock.height);

export function acousticKit({onAbility,surface,separated,objects,blasts,roster,targets=()=>roster,walls,arena,ground,covered,layout,remove,sound,fx,onPing,onDisabled,onDetect}) {
  const pings=new Set();
  function listen(kind,p) {
    if(!noises.has(kind) || !roster.includes(p) || !p.hp) return;
    const at=feetAt(p),source=at.clone();
    if(kind==='shot'||kind==='suppressed') source.y+=1.45-.44*p.duck;
    for(const o of objects) {
      if(o.kind!=='sensor'||!o.owner.hp||!o.active||o.reserved||o.disabled||o.owner.team===p.team||source.distanceTo(o)>sensor.range||separated?.(source,o)) continue;
      if([...pings].some(mark=>mark.team===o.owner.team && mark.slot===p.slot)) continue;
      const ping={x:at.x,y:at.y,z:at.z,team:o.owner.team,slot:p.slot,life:1};
      pings.add(ping);onPing?.(ping);onAbility?.('device',o);onAbility?.('detect',o,p);
      if(!o.reported) {
        o.reported=true;
        onDetect?.(o.owner,'e-first-detect');
      }
    }
  }
  function advance(dt) {
    for(const ping of pings) if((ping.life-=dt)<=1e-8) pings.delete(ping);
    // Resolve the front before any device gets to scan, regardless of insertion order.
    for(const o of objects) if(o.kind==='interrupter') {
      o.age+=dt;
      tick(o,dt);
    }
    for(const wave of blasts) {
      const before=wave.age;
      wave.age+=dt;
      if(wave.kind==='interrupter' && before<interrupter.sweep) sweep(wave,before);
      if(wave.age>=wave.duration) blasts.delete(wave);
    }
  }
  function sweep(wave,before) {
    const from=pos(wave);
    for(const e of objects) {
      if(!electronics.has(e.kind)||!e.owner.hp||e.owner.team===wave.owner.team||e.trigger||e.flying||!e.box||wave.seen.has(e)) continue;
      const at=e.box.getCenter(new Vector3());
      const arrival=from.distanceTo(at)*interrupter.sweep/interrupter.radius;
      if(arrival>interrupter.sweep+1e-8 || arrival<before-1e-8 || arrival>wave.age+1e-8) continue;
      wave.seen.add(e);
      if(covered(from,at) || layout.occludes?.(from,at)) continue;
      // The normal device tick deducts the whole frame. Credit the time before contact.
      const offset=Math.max(0,arrival-before);
      if(e.kind==='gateEnd' || e.kind==='gate' || e.kind==='interceptor') {
        const main=e.main||e;
        main.disabled=Math.max(main.disabled||0,interrupter.disable+offset);
        if(main.partner) {wave.seen.add(main.partner);wave.seen.add(main);}
        onDisabled?.(main.owner,main);
        continue;
      }
      if(e.kind==='sensor') {
        // Re-arm in place after the outage without replaying the flight.
        e.age=e.path.impact;
        e.state=e.path.sample(e.age);
        e.active=false;
      } else if(e.kind!=='camera') e.age=0;
      e.disabled=Math.max(e.disabled||0,interrupter.disable+offset);
      e.locks?.clear();
      if(e.owner.remote===e) e.owner.remote=null;
      onDisabled?.(e.owner,e);
    }
  }
  function discPoint(o,d) {
    const at=o.origin.clone().addScaledVector(o.dir,d);
    at.y=ground(at.x,at.z)+.105;
    return at;
  }
  function init(o,start,dir,pitch,short) {
    const p=o.owner;
    if(o.kind==='sensor') {
      o.path=fireSensor(start,dir,walls,arena,surface);
      if(!o.path) return false;
      o.support=o.path.support;
      o.state=o.path.sample(0);
      move(o,start);
    } else if(o.kind==='interrupter') {
      o.path=throwInterrupter(start,o.yaw,pitch,short,walls,arena);
      if(!Number.isFinite(o.path.fuseAt)) return false;
      o.state=o.path.sample(0);
      o.bounces=0;move(o,o.state.position);
    } else {
      o.origin=feetAt(p);
      o.dir=new Vector3(-Math.sin(o.yaw),0,-Math.cos(o.yaw));
      if(o.kind==='footdisc') {
        o.team=p.team;o.slot='footdisc:'+p.slot;o.hp=1;
        o.travel=0;o.nextStep=0;
        move(o,discPoint(o,0));
        o.route=[pos(o)];
        for(let i=1;i<=discSteps;i++) {
          const at=discPoint(o,i*discRange/discSteps),prev=o.route.at(-1);
          if(Math.abs(at.y-prev.y)>.23||covered(prev,at)) break;
          o.route.push(at);
        }
        o.limit=(o.route.length-1)*discRange/discSteps;
        if(o.limit<.15) return false;
        o.box=new Box3().setFromCenterAndSize(pos(o),new Vector3(.22,.21,.22));
      } else {
        move(o,o.origin);
        o.kit=p.kit;
        o.kit.channel=o.kit.channelDuration=aftershock.delay;
        o.radius=aftershock.radius;o.marks=[];
        for(const q of targets()) {
          if(!q.hp || q.team===p.team) continue;
          const d=distance(o,q),at=feetAt(q);
          if(d<=aftershock.range && Math.abs(at.y-o.y)<=aftershock.height &&
             (at.x-o.x)*o.dir.x+(at.z-o.z)*o.dir.z>=d*cone) o.marks.push(at);
        }
      }
    }
    return true;
  }
  function tick(o,dt) {
    const t=o.age+1e-8;
    if(o.kind==='footdisc') {
      const next=Math.min(o.limit,t*rollSpeed);
      const at=discPoint(o,next);
      if(separated?.(o,at) || covered(pos(o),at)) return remove(o);
      o.box.translate(at.clone().sub(o));move(o,at);o.travel=next;
      if(t>=o.nextStep) {sound('step',o);o.nextStep+=1.66/rollSpeed;}
      if(next>=o.limit) remove(o);
    } else if(o.kind==='interrupter') {
      o.state=o.path.sample(t);
      if(separated?.(o,o.state.position)) return remove(o);
      move(o,o.state.position);
      while(o.path.hits[o.bounces]?.time<=t) {
        const hit=o.path.hits[o.bounces++];
        if(hit.impact>1) sound('tap',hit.position);
      }
      if(t>=o.path.fuseAt) {
        const wave={kind:o.kind,owner:o.owner,x:o.x,y:o.y,z:o.z,seen:new Set(),
          age:o.age-dt-o.path.fuseAt,radius:interrupter.radius,sweep:interrupter.sweep,duration:interrupter.sweep+.2};
        blasts.add(wave);onAbility?.('burst',o);
        fx('pulse',wave,wave.radius);sound('boom',o);remove(o);
      }
    } else if(o.kind==='sensor') {
      const state=o.state=o.path.sample(t);
      if(!o.box && separated?.(o,state.position)) return remove(o);
      move(o,state.position);
      if(state.age>=0 && !o.box) {
        o.hp=40;
        const center=pos(o).addScaledVector(o.path.normal,.09);
        o.box=new Box3().setFromCenterAndSize(center,new Vector3(.31,.31,.31));
        sound('tap',o);
      }
      if(state.active && !o.active && !o.disabled) sound('confirm',o);
      o.active=state.active && !o.disabled;
    } else {
      if(!o.owner.hp || o.owner.kit!==o.kit) return remove(o);
      o.kit.channel=Math.max(0,aftershock.delay-o.age);
      if(t>=aftershock.delay/2 && t<aftershock.delay && !o.beat) {o.beat=true;sound('echoBeat',o);}
      if(t<aftershock.delay) return;
      for(const q of targets()) {
        // Only enemies emit marks, but anyone still on a mark takes the shock.
        if(!q.hp) continue;
        if(inAftershock(o,q) && q.kit.stun<2.25 && !reflected(q,'stun'))
          {q.kit.stun=q.kit.stunDuration=2.25;onAbility?.('control',o,q);onAbility?.('beam',o,q);}
      }
      for(const mark of o.marks) fx('pulse',{kind:'aftershock',x:mark.x,y:mark.y+.06,z:mark.z},o.radius);
      // A single pulse at the cast origin even when several circles overlap.
      sound('echoBurst',o);remove(o);
    }
  }
  return {init,tick,listen,pings,advance};
}
