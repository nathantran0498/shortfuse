import {Box3,Vector3} from './vendor/three.module.min.js';
import {metre} from './sand.js';
import {feet,distance} from './arena.js';
import {fireSensor,throwInterrupter,interrupter} from './coda-motion.js?v=throw21';

export const codaKinds=new Set(['footdisc','interrupter','sensor','aftershock']);
const electronics=new Set(['alarm','trap','camera','atomizer','sensor']);
const noises=new Set(['step','land','shot','suppressed']);
const pos=o=>new Vector3(o.x,o.y,o.z);
const feetAt=p=>new Vector3(p.x,feet(p),p.z);
const move=(o,{x,y,z})=>Object.assign(o,{x,y,z});
const range=12*metre,rollSpeed=6.45*metre;
const cone=Math.cos(35*Math.PI/180);

export function acousticKit({objects,roster,walls,arena,ground,covered,layout,remove,sound,fx,onPing,onDisabled,onDetect}) {
  const pings=new Set();
  function listen(kind,p) {
    if(!noises.has(kind) || !roster.includes(p) || !p.hp) return;
    const at=feetAt(p),source=at.clone();
    if(kind==='shot'||kind==='suppressed') source.y+=1.45-.44*p.duck;
    for(const o of objects) {
      if(o.kind!=='sensor'||!o.active||o.reserved||o.disabled||o.owner.team===p.team||source.distanceTo(o)>range) continue;
      if([...pings].some(mark=>mark.team===o.owner.team && mark.slot===p.slot)) continue;
      const ping={x:at.x,y:at.y,z:at.z,team:o.owner.team,slot:p.slot,life:1};
      pings.add(ping);onPing?.(ping);
      if(!o.reported) {
        o.reported=true;
        onDetect?.(o.owner,'e-first-detect');
      }
    }
  }
  function advance(dt) {
    for(const ping of pings) if((ping.life-=dt)<=1e-8) pings.delete(ping);
    for(const o of objects) if(o.disabled) o.disabled=o.disabled<=dt+1e-8?0:o.disabled-dt;
  }
  function disable(o) {
    const from=pos(o);
    for(const e of objects) {
      if(!electronics.has(e.kind)||e.owner.team===o.owner.team||e.trigger||e.flying||!e.box) continue;
      const at=e.box.getCenter(new Vector3());
      if(from.distanceTo(at)>interrupter.radius || covered(from,at) || layout.occludes?.(from,at)) continue;
      e.disabled=interrupter.disable;
      e.locks?.clear();
      if(e.owner.remote===e) e.owner.remote=null;
      onDisabled?.(e.owner,e);
    }
    fx('pulse',o,interrupter.radius);sound('boom',o);remove(o);
  }
  function discPoint(o,d) {
    const at=o.origin.clone().addScaledVector(o.dir,d);
    at.y=ground(at.x,at.z)+.105;
    return at;
  }
  function init(o,start,dir,pitch,short) {
    const p=o.owner;
    if(o.kind==='sensor') {
      o.path=fireSensor(start,dir,walls,arena);
      if(!o.path) return false;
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
        for(let i=1;i<=80;i++) {
          const at=discPoint(o,i*range/80),prev=o.route.at(-1);
          if(Math.abs(at.y-prev.y)>.23||covered(prev,at)) break;
          o.route.push(at);
        }
        o.limit=(o.route.length-1)*range/80;
        if(o.limit<.15) return false;
        o.box=new Box3().setFromCenterAndSize(pos(o),new Vector3(.22,.21,.22));
      } else {
        move(o,o.origin);
        o.radius=2.5*metre;o.marks=[];
        for(const q of roster) {
          if(!q.hp || q.team===p.team) continue;
          const d=distance(o,q),at=feetAt(q);
          if(d<=18*metre && Math.abs(at.y-o.y)<=2*metre &&
             (at.x-o.x)*o.dir.x+(at.z-o.z)*o.dir.z>=d*cone) o.marks.push(at);
        }
        sound('beep',o);
      }
    }
    return true;
  }
  function tick(o) {
    const t=o.age+1e-8;
    if(o.kind==='footdisc') {
      const next=Math.min(o.limit,t*rollSpeed);
      const at=discPoint(o,next);
      if(covered(pos(o),at)) return remove(o);
      o.box.translate(at.clone().sub(o));move(o,at);o.travel=next;
      if(t>=o.nextStep) {sound('step',o);o.nextStep+=1.66/rollSpeed;}
      if(next>=o.limit) remove(o);
    } else if(o.kind==='interrupter') {
      o.state=o.path.sample(t);move(o,o.state.position);
      while(o.path.hits[o.bounces]?.time<=t) {
        const hit=o.path.hits[o.bounces++];
        if(hit.impact>1) sound('tap',hit.position);
      }
      if(t>=o.path.fuseAt) disable(o);
    } else if(o.kind==='sensor') {
      const state=o.state=o.path.sample(t);
      move(o,state.position);
      if(state.expired) return remove(o);
      if(state.age>=0 && !o.box) {
        o.hp=20;
        const center=pos(o).addScaledVector(o.path.normal,.09);
        o.box=new Box3().setFromCenterAndSize(center,new Vector3(.31,.31,.31));
        sound('tap',o);
      }
      if(state.active && !o.active && !o.disabled) sound('confirm',o);
      o.active=state.active && !o.disabled;
    } else {
      if(t>=.75 && !o.beat) {o.beat=true;sound('beep',o);}
      if(t<1.5) return;
      for(const q of roster) {
        if(!q.hp||q.team===o.owner.team) continue;
        if(o.marks.some(m=>distance(q,m)<=o.radius && Math.abs(feet(q)-m.y)<=2*metre) && q.kit.stun<2.25)
          q.kit.stun=q.kit.stunDuration=2.25;
      }
      for(const mark of o.marks) fx('pulse',mark,o.radius);
      sound('boom',o);remove(o);
    }
  }
  return {init,tick,listen,pings,advance};
}
