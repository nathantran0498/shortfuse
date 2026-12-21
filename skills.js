import {launchThrow,advanceThrow,flightStep} from './throw-motion.js';
import {wallHealth,wallBox,intersectCover,faceYaw} from './wall-box.js';
import {beams,initBeam,hitsAgent,hitsDevice} from './beams.js?v=fort1';
import {cameraSees} from './spotting.js?v=fort1';
import {normalFov} from './scope.js';
import {duration} from './status-effects.js?v=dune1';
import {obscured,smokeDuration,smokeWarningAt} from './smoke.js?v=shell1';
import {barrageDelay,barrageDuration,lockDelay,lockHealth,zoneState} from './zones.js?v=sphere1';
import {PerspectiveCamera,Box3,Vector3,Ray,MathUtils} from './vendor/three.module.min.js';
import {agents,full,useSkill,tickKit} from './agents.js?v=fort1';
import {distance,feet} from './arena.js?v=fort1';
import {gates} from './rounds.js?v=setup1';

const setupSkills=new Set(['alarm','camera','trap','rift']);
export const satchelFuse=5;
export const satchelReady=o=>!o.flying && o.age+1e-8>=.5 && o.age<satchelFuse;
export const canUseDuringBuy=kind=>setupSkills.has(kind);
const insideGate=(team,z)=>team?z<gates[team]:z>gates[team];

import {metre,sand,crossesWall,crossesStorm,inSand} from './sand.js';
export {metre};
const v=(x,y,z)=>new Vector3(x,y,z);
const clamp=MathUtils.clamp;
const type={
  Dune:{Q:'sandwall',C:'quicksand',E:'sandorb',X:'sandstorm'},
  Suture:{Q:'warp',C:'rift',E:'tether',X:'echo'},
  Scout:{Q:'satchel',C:'drone',E:'trap',X:'laser'},
  Bastion:{Q:'armor',C:'wall',E:'smoke',X:'barrage'},
  Myth:{Q:'haste',C:'flash',E:'jump',X:'boost'},
  Miro:{Q:'alarm',C:'grenade',E:'camera',X:'lock'}
};
export const kindOf=(p,key)=>type[p.hero][key];
const strength={wall:wallHealth,lock:lockHealth,drone:40,camera:30,trap:20,alarm:35};
export const bastionRange=16;
const deviceRange=6.5;
export const throwRanges={satchel:12,flash:13.5,grenade:13.5,quicksand:12.5,sandorb:14,trap:deviceRange};
export const throwable=kind=>Object.hasOwn(throwRanges,kind);
export const radii={quicksand:4.75,sandorb:4.65,sandstorm:15,smoke:3.75,barrage:5.25,lock:24,alarm:3.75,trap:5,satchel:4.5,grenade:4.5};
const vec=p=>v(p.x,p.y??0,p.z);
const eyes=p=>v(p.x,1.63+feet(p)-.44*p.duck,p.z);
const forward=(yaw,pitch=0)=>v(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
const angle=p=>p.group?.rotation.y??p.lookYaw??0;
const within=(p,e,r)=>distance(p,e)<=r*metre+1e-8;
export const inCastRange=(player,target)=>within(player,target,bastionRange);
export function pruneTargets(player,targets) {
  for(let i=targets.length-1;i>=0;i--) {
    if(!inCastRange(player,targets[i])) targets.splice(i,1);
  }
}
const aimRay=new Ray(),contact=new Vector3();
function boxFor(e) {
  const w=e.w/2,d=e.d/2;
  return new Box3(v(e.x-w,e.y,e.z-d),v(e.x+w,e.y+e.h,e.z+d));
}

export function createSkills({roster,arena,layout,walls,objective,damage,alert,fx,sound,onCast,onInvalidPlacement}) {
  const ground=arena.ground||(()=>0);
  const objects=new Set(),base=walls.length;
  const owned=(p,kind)=>[...objects].find(o=>o.owner===p && o.kind===kind);
  const blocked=(a,b,observer=a)=> {
    const start=a.y!==undefined?a:eyes(a),end=b.y!==undefined?b:eyes(b);
    if(layout.occludes?.(start,end)) return true;
    if(observer.kit?.nearsight && Math.hypot(end.x-start.x,end.y-start.y,end.z-start.z)>sand.sight) return true;
    for(const e of objects) {
      if(e.kind==='smoke' && obscured(start,end,e)) return true;
      if(e.kind==='sandwall' && crossesWall(start,end,e)) return true;
      if(e.kind==='sandstorm' && crossesStorm(start,end,e)) return true;
    }
    return false;
  };
  function rebuild() {
    const blocks=[...objects].filter(o=>o.kind==='wall' || o.barrier);
    walls.splice(base,Infinity,...blocks.map(o=>o.barrier||o.box));
    arena.setWalls(blocks.map(o=>o.kind==='wall'?[o.x,o.z,o.w,o.d,o.h,'fortification',o.y,o.yaw]:[o.x,o.z,o.w,o.d,o.h]));
    for(const p of roster) p.plan=0;
  }
  function remove(o,refund=false) {
    if(!objects.delete(o)) return;
    const p=o.owner;
    if(p.remote===o) p.remote=null;
    if(o.kind==='wall' || o.barrier) rebuild();
    if(o.kind==='tether') {
      o.target.kit.tether=0;
      o.target.kit.pulling=false;
    }
    if(o.reserved) p.kit.placed[o.key]--;
    if(refund) p.kit[o.key]=Math.min(agents[p.hero][o.key].max,p.kit[o.key]+1);
    else if(o.kind==='trap'||o.kind==='camera') p.kit.cooldown=45;
    if(o.hp!==undefined && !refund) fx('break',o,.48);
  }
  function clear() {
    for(const p of roster) {p.remote=null;if(p.kit) {p.kit.tether=0;p.kit.pulling=false;}}
    objects.clear();
    if(walls.length>base) rebuild();
  }
  function hitObject(o,value) {
    if(o.hp===undefined || !objects.has(o)) return;
    o.hp-=value;
    if(o.hp<=0) remove(o);
  }
  function intersect(ray,max) {
    let found;
    for(const o of objects) {
      if(o.box && intersectCover(ray,o.box,contact)) {
        const d=ray.origin.distanceTo(contact);
        if(d<=max+.0001) {max=d;found={o,d};}
      }
    }
    return found;
  }
  function wallHit(origin,dir,range) {
    aimRay.set(origin,dir);
    let nearest=null;
    for(const box of walls) if(intersectCover(aimRay,box,contact)) {
      const d=origin.distanceTo(contact);
      if(d<=range) {
        range=d;
        const horizontal=Math.abs(contact.y-box.max.y)<.001;
        const yaw=faceYaw(box,contact);
        nearest={pos:contact.clone(),yaw,horizontal,box};
      }
    }
    return nearest;
  }
  function floor(p,yaw,pitch,range) {
    const d=clamp((1.63+p.height-.44*p.duck)/Math.tan(Math.max(.01,-pitch)),.5,range);
    const pos=eyes(p).addScaledVector(forward(yaw),d);
    pos.y=ground(pos.x,pos.z)+.03;
    return pos;
  }
  function canPlace(pos,buying,p) {
    return arena.clear(pos.x,pos.z) && (!buying || insideGate(p.team,pos.z));
  }
  function recallable(p,view,gun=false) {
    let best,score=-Infinity;
    const dir=view.getWorldDirection(new Vector3());
    for(const o of objects) if(o.owner===p && within(p,o.seam||o,8) && !o.flying) {
      const delta=vec(o.seam||o).add(v(0,(o.seamHeight||o.h)/2,0)).sub(view.position);
      const n=dir.dot(delta.clone().normalize())-.003*delta.length();
      if(n>score && (!gun || n>.96)) {best=o;score=n;}
    }
    return best;
  }
  // Resolve both the hologram and the real click against current obstacles.
  function placement(p,kind,yaw,pitch,buying,wallYaw=yaw) {
    if(kind==='rift') {
      const hit=wallHit(eyes(p),forward(yaw,pitch),12*metre);
      const reason='Ngắm vào mặt tường trong 12 m';
      if(!hit || hit.horizontal || hit.box.transparent) return {valid:false,reason};
      // Rift barriers span a map axis even on a rotated anchor surface.
      const axis=forward(Math.round(hit.yaw/(Math.PI/2))*Math.PI/2);
      const seam=hit.pos.addScaledVector(forward(hit.yaw),.04);
      seam.y=ground(seam.x,seam.z)+.15;
      const alongX=Math.abs(axis.x)>.5;
      const edge=alongX?layout.bounds[0]-axis.x*seam.x:layout.bounds[1]-axis.z*seam.z;
      const limit=Math.min(edge,7*metre),next=wallHit(seam,axis,limit);
      const length=next?seam.distanceTo(next.pos):limit;
      const mid=seam.clone().addScaledVector(axis,length/2);
      const at={x:mid.x,z:mid.z,y:ground(mid.x,mid.z),h:2.35*metre,w:alongX?length:.11,d:alongX?.11:length,
        seam,seamHeight:Math.min(hit.box.max.y-ground(seam.x,seam.z),2.35*metre)};
      const allowed=!buying || insideGate(p.team,seam.z);
      return {at,valid:allowed && length>.7,reason:allowed?'Chọn khoảng trống rộng hơn':'Ngoài khu vực mua đồ'};
    }
    if(kind==='camera') {
      const start=eyes(p),hit=wallHit(start,forward(yaw,pitch),12*metre);
      if(!hit) return {valid:false,reason:'Ngắm vào tường trong phạm vi 12 m'};
      const valid=!hit.horizontal && hit.pos.y>=ground(hit.pos.x,hit.pos.z)+.22 && hit.pos.y<=ground(hit.pos.x,hit.pos.z)+2.75*metre && hit.pos.y<=start.y+2.95;
      const pos=hit.pos.addScaledVector(forward(hit.yaw),.18);
      const allowed=!buying || insideGate(p.team,pos.z);
      return {valid:valid && allowed,reason:!allowed?'Ngoài khu vực mua đồ':'Chọn mặt tường cao tối đa 2,75 m',
        at:{x:pos.x,y:pos.y-.13,z:pos.z,yaw:hit.yaw,base:hit.yaw,w:.29,h:.3,d:.29}};
    }
    const pos=floor(p,yaw,pitch,kind==='alarm'?deviceRange*metre:kind==='drone'?1:kind==='wall'?5:6);
    const at={x:pos.x,z:pos.z,y:pos.y};
    let valid=canPlace(pos,buying,p) && arena.open(p,pos,.14);
    if(kind==='wall') {
      Object.assign(at,{w:7*metre,h:2*metre,d:.34,y:ground(at.x,at.z),yaw:wallYaw});
      const box=wallBox(at);
      if(buying || (objective && !objective.carrier && box.distanceToPoint(vec(objective.position))<.65) ||
        Math.max(-box.min.x,box.max.x)>layout.bounds[0] || Math.max(-box.min.z,box.max.z)>layout.bounds[1] ||
        roster.some(q=>q.hp && box.distanceToPoint(v(q.x,at.y,q.z))<.35)) valid=false;
    }
    if(kind==='lock') Object.assign(at,{y:ground(at.x,at.z),w:.65,h:1.05,d:.65});
    return {valid,at,reason:'Không thể đặt ở đây'};
  }
  function launch(p,kind,yaw,pitch,shortThrow) {
    return launchThrow(kind,eyes(p),yaw,pitch,throwRanges[kind]*metre,shortThrow);
  }
  // The hologram and live projectile share the same integration and collisions.
  function preview(p,kind,yaw,pitch,buying=false,shortThrow=false,wallYaw) {
    if(kind!=='trap') return placement(p,kind,yaw,pitch,buying,wallYaw);
    const probe={kind,owner:p,...launch(p,kind,yaw,pitch,shortThrow)};
    const path=[vec(probe)];
    for(let i=1;i<=480 && probe.flying;i++) {
      moveProjectile(probe,flightStep,buying);
      if(i%9===0 || !probe.flying) path.push(vec(probe));
    }
    return {valid:!probe.flying,at:vec(probe),path,reason:'Không thể đặt ở đây'};
  }
  function rejectPlacement(p) {
    onInvalidPlacement?.(p);
    return false;
  }
  // One confirmation can spend both smoke charges. Speak once, after success.
  function cast(p,key,yaw,pitch,buying=false,target,shortThrow=false) {
    let used=false;
    const targets=Array.isArray(target)?target:[target];
    for(const at of targets) {
      if(castOne(p,key,yaw,pitch,buying,at,shortThrow)) used=true;
    }
    if(used) onCast?.(p,key);
    return used;
  }
  function castOne(p,key,yaw,pitch,buying,target,shortThrow) {
    const k=p.kit,kind=kindOf(p,key);
    if(!type[p.hero][key] || (key==='X' && k.boost)) return false;
    if(!p.hp || k.suppressed || k.stun || !k[key] || (key==='X' && k.X<full(p))) return false;
    if(buying && !canUseDuringBuy(kind)) return false;
    if(['armor','haste','jump','boost'].includes(kind)) {
      if(kind==='boost') k.boost=true;
      else if(kind==='jump') k.flight=duration.flight;
      else k[kind]=duration[kind];
      useSkill(p,key);fx(kind,p,1);sound('confirm',p);return true;
    }
    const o={kind,key,owner:p,x:p.x,z:p.z,y:ground(p.x,p.z)+.03,yaw,pitch:0,age:0,radius:(radii[kind]||0)*metre,
      hp:strength[kind],w:.48,h:.34,d:.48};
    const start=eyes(p),dir=forward(yaw,pitch);
    if(kind==='sandwall') {
      o.dir=forward(yaw);
      o.x+=o.dir.x*.55;o.z+=o.dir.z*.55;
      o.w=sand.wallWidth;o.h=sand.wallHeight;
      o.moving=true;
      o.y=ground(o.x,o.z);
    } else if(kind==='sandstorm') {
      o.inside=new Set(roster.filter(q=>q.hp && distance(q,o)<=o.radius));
    } else if(kind==='warp' || kind==='laser') {
      o.pitch=pitch;
      initBeam(o,start,dir);
    } else if(kind==='tether') {
      const ally=target===p?p:aimedAlly(p,yaw,pitch);
      if(!ally || ally.kit.tether || p.height>.05 || !arena.clear(p.x,p.z)) return rejectPlacement(p);
      o.target=ally;
      ally.kit.tether=duration.tether;
    } else if(kind==='echo') {
      if(p.height>.05 || !arena.clear(p.x,p.z)) return rejectPlacement(p);
      o.pitch=pitch;
      o.slot=p.guns?.[1]?1:2;
      o.weapon=p.guns?.[o.slot]?.id||'usp';
      o.lens=new PerspectiveCamera(normalFov,p.eyes?.aspect||p.aspect||16/9,.025,125);
      o.lens.position.copy(start);o.lens.position.y=ground(p.x,p.z)+1.63;
      o.lens.rotation.set(pitch,yaw,0,'YXZ');o.lens.updateMatrixWorld();
    } else if(['smoke','barrage'].includes(kind)) {
      if(!target || !inCastRange(p,target) || !arena.clear(target.x,target.z)) return rejectPlacement(p);
      o.x=target.x;o.z=target.z;o.y=ground(o.x,o.z)+.03;o.ticks=0;
    } else if(throwable(kind)) {
      Object.assign(o,launch(p,kind,yaw,pitch,shortThrow));
    } else {
      const {valid,at}=placement(p,kind,yaw,pitch,buying,target?.wallYaw);
      if(!valid) return rejectPlacement(p);
      Object.assign(o,at);
    }
    if(o.hp!==undefined && !o.flying) o.box=kind==='wall'?wallBox(o):boxFor(o);
    useSkill(p,key);
    if(buying) {
      o.reserved=true;
      k.placed[key]=(k.placed[key]||0)+1;
    }
    objects.add(o);
    p.onSkill?.(kind);
    if(kind==='wall') rebuild();
    if(kind==='drone') p.remote=o;
    sound(kind==='smoke'?'smokeDrop':kind==='warp'?'warp':'deploy',o);
    return true;
  }
  function reveal(q,seconds) {
    if(!q.kit.reveal) sound('revealed',q);
    if(q.kit.reveal>seconds) return;
    q.kit.reveal=q.kit.revealDuration=seconds;
  }
  function aimed(start,dir,q,range) {
    const box=boxFor({...q,y:feet(q),w:.62,d:.62,h:1.86-.44*q.duck});
    return aimRay.set(start,dir).intersectBox(box,contact) && start.distanceTo(contact)<=range+1e-8;
  }
  function aimedAlly(p,yaw,pitch) {
    const start=eyes(p),dir=forward(yaw,pitch);
    return roster.filter(q=>q!==p && q.hp && q.team===p.team && within(p,q,5) &&
      aimed(start,dir,q,5*metre) && arena.open(p,q) && !blocked(p,q))
      .sort((a,b)=>distance(p,a)-distance(p,b))[0];
  }
  function tetherFor(p) {
    for(const o of objects) if(o.kind==='tether' && !o.from && (o.target===p || o.owner===p)) return o;
  }
  function pull(p) {
    const o=tetherFor(p);
    if(!o || !p.hp || p.kit.suppressed || !o.target.hp || !arena.clear(o.x,o.z)) return false;
    const q=o.target;
    objective?.interrupt(q);
    q.remote=null;q.kit.pulling=true;
    o.from=vec(q);o.age=0;o.progress=0;
    sound('warp',q);
    return true;
  }
  function raiseRift(o) {
    o.age=0;
    o.barrier=boxFor(o);
    o.barrier.transparent=true;
    rebuild();
    // Move straddling actors just outside the new collision plane.
    const axis=o.w>o.d?'z':'x';
    for(const q of roster) if(q.hp && !arena.clear(q.x,q.z,feet(q))) {
      const sign=Math.sign(q[axis]-o[axis])||1;
      for(const delta of [.41,-.41,.6,-.6]) {
        const test={x:q.x,z:q.z};
        test[axis]=o[axis]+sign*delta;
        if(arena.clear(test.x,test.z)) {q[axis]=test[axis];break;}
      }
    }
    alert(o.owner.team,'Vết rách phát hiện địch',o);
    sound('beep',o);
  }
  function scanEcho(o) {
    let target,range=24*metre;
    for(const q of roster) {
      const d=distance(o,q);
      if(q.hp && q.team!==o.owner.team && d<=range && cameraSees(o.lens,false,walls,q,blocked)) {
        range=d;target=q;
      }
    }
    if(!target) return;
    o.fired=o.age;
    o.yaw=Math.atan2(o.x-target.x,o.z-target.z);
    o.pitch=Math.atan2(eyes(target).y-o.lens.position.y,range);
    reveal(target,2);
    const emitter={x:o.x,z:o.z,team:o.owner.team,slot:'echo',hp:1};
    sound(o.weapon==='usp'?'pistol':'rifle',emitter,o.weapon);
  }
  function moveProjectile(o,dt,buying) {
    const start=vec(o),vel=o.velocity,delta=advanceThrow(o,dt);
    let pos=start.clone().add(delta);
    const length=delta.length(),dir=delta.normalize();
    const hit=wallHit(start,dir,length);
    const side=pos.z;
    if(buying) sideLimit(pos,o.owner.team);
    const edge=Math.abs(pos.x)>layout.bounds[0]-.2||Math.abs(pos.z)>layout.bounds[1]-.2||side!==pos.z;
    const baseY=ground(pos.x,pos.z);
    if(hit || edge || pos.y<=baseY+.1) {
      if(hit?.horizontal && hit.pos.y>=hit.box.max.y-.001) {pos=hit.pos;pos.y+=.055;o.flying=false;}
      else if(hit || edge) {
        pos=hit?hit.pos.addScaledVector(dir,-.06):start;
        if(['grenade','trap','quicksand'].includes(o.kind) && pos.y>baseY+.12) {
          // Soft pouches and floor devices shed energy against cover. Keep a
          // little tangential motion so a glancing impact slides down the face.
          if(hit && !edge) {
            const normal=forward(hit.yaw);
            pos.addScaledVector(normal,.09);
            const vertical=vel.y;
            vel.addScaledVector(normal,-vel.dot(normal)).multiplyScalar(.14);
            vel.y=Math.min(vertical*.45,0);
          } else vel.set(0,Math.min(vel.y,0),0);
          pos.y=Math.max(baseY+.1,pos.y-.04);
        } else o.flying=false;
      } else {
        // Align aimed floor hits across frame rates, including sloping floors.
        const above=start.y-ground(start.x,start.z)-.1;
        const below=baseY+.1-pos.y;
        if(above>0 && o.remaining>0) pos.lerp(start,below/(above+below));
        pos.y=ground(pos.x,pos.z)+.08;
        o.flying=false;
      }
    }
    o.x=pos.x;o.y=Math.max(ground(pos.x,pos.z)+.06,pos.y);o.z=pos.z;
  }
  function sideLimit(pos,team) {pos.z=team?Math.min(gates[team]-.2,pos.z):Math.max(gates[team]+.2,pos.z);}
  function area(o,base,friendly,falloff=false,deviceDamage=base) {
    const amount=q=>(q.team===o.owner.team?friendly:base)*(falloff?Math.max(0,1-distance(o,q)/o.radius):1);
    for(const q of roster) if(q.hp && distance(o,q)<=o.radius && amount(q)>0)
      damage(q,o.owner,amount(q),o.key);
    if(!deviceDamage) return;
    for(const other of objects) if(other!==o && other.box && other.box.distanceToPoint(vec(o))<=o.radius)
      hitObject(other,deviceDamage);
  }
  function burst(o) {
    const flash=o.kind==='flash';
    for(const p of roster) {
      if(!p.hp) continue;
      const to=vec(o).sub(eyes(p)),d=to.length();
      if(!flash && distance(p,o)>o.radius) continue;
      if(flash && (wallHit(eyes(p),to.clone().normalize(),d-.12) || blocked(p,o))) continue;
      const k=p.kit;
      if(flash) {
        const direct=forward(angle(p),p.lookPitch??p.pitch).dot(to.normalize())>.65;
        const time=direct?duration.flash:duration.glance;
        if(time>=k.flash) k.flash=k.flashDuration=time;
      } else {
        k.stun=duration.stun;
        k.push=v(p.x-o.x,0,p.z-o.z).normalize().multiplyScalar(12);
        p.rise=Math.max(p.rise,3.5);
      }
    }
    fx(flash?'flash':'burst',o,o.radius||2);
    sound('boom',o);remove(o);
  }
  function detectable(o,team,eye) {
    if(o.owner.team===team || o.age<1.25 || o.trigger) return true;
    const range=o.kind==='trap'?4.5:o.kind==='alarm'?5.25:0;
    return !range || within(o,eye,range);
  }
  function drive(o,dt,x,z) {
    const scale=dt*8/Math.max(1,Math.hypot(x,z)),y=o.yaw;
    arena.move(o,(x*Math.cos(y)+z*Math.sin(y))*scale,(z*Math.cos(y)-x*Math.sin(y))*scale);
    o.y=ground(o.x,o.z)+.03;
    o.box=boxFor(o);
  }
  function tick(dt,buying) {
    for(const p of roster) {
      p.kit.quicksand=0;
      if(!buying && p.hp) for(const o of objects) {
        if(o.kind==='quicksand' && !o.flying && o.age+dt+1e-8<sand.slowTime && inSand(p,o))
          p.kit.quicksand=Math.max(p.kit.quicksand,sand.slowTime-o.age-dt);
      }
      if(!buying) tickKit(p,dt);
      const force=p.kit.push;
      if(force && p.hp) {
        arena.move(p,force.x*dt,force.z*dt);
        force.multiplyScalar(Math.exp(-5*dt));
        if(force.length()<.05) p.kit.push=null;
      }
    }
    for(const o of [...objects]) {
      if(!objects.has(o)) continue;
      if(!buying && o.reserved) {o.owner.kit.placed[o.key]--;o.reserved=false;}
      if(!buying || o.flying || ['alarm','trap'].includes(o.kind)) o.age+=dt;
      if(o.flying) {
        o.pending+=dt;
        while(o.flying && o.pending+1e-10>=flightStep) {
          moveProjectile(o,flightStep,buying);
          o.pending-=flightStep;
        }
        if(!o.flying) {
          o.age=0;
          if(o.kind==='quicksand') {
            for(const q of roster) if(q.hp && inSand(q,o)) q.kit.quicksand=sand.slowTime;
          }
          if(o.kind==='trap') {o.h=.15;o.box=boxFor(o);}
          sound('catch',o);
        }
        if(o.kind==='flash' && o.flying && o.age>=2 && !buying) burst(o);
        continue;
      }
      if(buying) continue;
      const p=o.owner,t=o.age+1e-8;
      switch(o.kind) {
        case 'sandwall':
          if(t>=sand.wallTime) {remove(o);break;}
          if(o.moving) {
            const x=o.x+o.dir.x*dt*sand.wallSpeed,z=o.z+o.dir.z*dt*sand.wallSpeed;
            if(Math.abs(x)>layout.bounds[0] || Math.abs(z)>layout.bounds[1]) o.moving=false;
            else {o.x=x;o.z=z;o.y=ground(x,z);}
          }
          break;
        case 'quicksand':
          if(t>=sand.slowTime) remove(o);
          break;
        case 'sandstorm':
          if(t>=sand.stormTime) {remove(o);break;}
          for(const q of roster) {
            if(!q.hp) {o.inside.delete(q);continue;}
            const inside=distance(q,o)<=o.radius;
            if(inside===o.inside.has(q)) continue;
            if(inside) o.inside.add(q); else o.inside.delete(q);
            q.kit.nearsight=sand.nearTime;
          }
          break;
        case 'sandorb':
          if(t>=sand.cloudDelay) {
            o.kind='smoke';o.sand=true;o.duration=sand.cloudTime;
            o.age=Math.max(0,o.age-sand.cloudDelay);
            sound('smokeDrop',o);
          }
          break;
        case 'warp': {
          const to=o.length*Math.min(1,t/beams.warp.travel);
          for(const q of roster) {
            if(q===p || !q.hp || o.hit.has(q) || !hitsAgent(o,q,o.traveled,to)) continue;
            o.hit.add(q);
            q.kit.suppressed=duration.suppressed;
            if(q.team!==p.team) reveal(q,1);
            if(q.remote?.kind==='drone') remove(q.remote);
            q.remote=null;
          }
          o.traveled=to;
          if(t>=beams.warp.travel) remove(o);
          break;
        }
        case 'rift':
          if(o.barrier) {
            if(t>=6) remove(o);
          } else if(roster.some(q=>q.hp && q.team!==p.team && Math.abs(q.x-o.x)<o.w/2+.33 &&
            Math.abs(q.z-o.z)<o.d/2+.33 && q.height<o.h)) raiseRift(o);
          break;
        case 'tether': {
          const q=o.target;
          if(!q.hp || (!o.from && t>=duration.tether)) {remove(o);break;}
          if(o.from) {
            o.progress+=dt*(q.kit.quicksand?sand.slowFactor:1);
            const u=MathUtils.smoothstep(o.progress,0,.32);
            q.x=MathUtils.lerp(o.from.x,o.x,u);q.z=MathUtils.lerp(o.from.z,o.z,u);
            if(u>=1) {
              if(!arena.clear(q.x,q.z)) {q.x=o.from.x;q.z=o.from.z;}
              q.height=q.rise=0;remove(o);
            }
          }
          if(o.from) q.ground=ground(q.x,q.z);
          break;
        }
        case 'echo':
          if(o.fired) {if(t>=o.fired+.26) remove(o);}
          else if(t>=1.5) {o.active=true;scanEcho(o);}
          break;
        case 'drone': if(t>=8 || !p.hp) remove(o);break;
        case 'wall': if(t>=45) remove(o);break;
        case 'smoke':
          if(t>=(o.duration??smokeDuration)) remove(o);
          else if(t>=(o.duration?o.duration-2:smokeWarningAt) && !o.warned) {
            o.warned=true;
            sound('smokeWarning',o);
          }
          break;
        case 'satchel': if(t>=satchelFuse) burst(o);break;
        case 'flash': if(t>=.85) burst(o);break;
        case 'grenade':
          o.enemyTicks??=0;
          o.allyTicks??=0;
          // Catch up missed ticks without extending the five-second damage window.
          while(o.enemyTicks<50 && t>=(o.enemyTicks+1)*.1) {
            const pulse=++o.enemyTicks%5===0;
            // Device damage keeps its original 0.5 s cadence.
            area(o,2,0,false,pulse?2:0);
          }
          while(o.allyTicks<20 && t>=(o.allyTicks+1)*.25) {
            o.allyTicks++;
            area(o,0,1,false,0);
          }
          if(t>=5) remove(o);
          break;
        case 'trap':
        case 'alarm': {
          const trap=o.kind==='trap';
          if(!o.trigger && t>=1.25 && roster.some(q=>q.hp && q.team!==p.team && within(q,o,trap?.7:4.5) && (!trap || q.height<.25))) {
            o.trigger=t+(trap?.5:2.5);
            sound('beep',o);alert(p.team,trap?'Bẫy Ảnh đã kích hoạt':'Robot phát hiện địch',o);
          }
          if(t>=o.trigger) {
            if(trap) {
              for(const q of roster) if(q.hp && q.team!==p.team && within(q,o,5)) reveal(q,duration.reveal);
            } else area(o,75,35,true);
            fx(trap?'pulse':'burst',o,o.radius);sound(trap?'confirm':'boom',o);remove(o);
          }
          break;
        }
        case 'lock':
          if(t>=lockDelay) {
            for(const q of roster) if(q.hp && q.team!==p.team && zoneState(o,q).inside) q.kit.slow=duration.slow;
            fx('pulse',o,o.radius);sound('boom',o);remove(o);
          }
          break;
        case 'laser':
          if(t>=beams.laser.delay) {
            for(const q of roster) if(q.hp && q!==p && hitsAgent(o,q)) {
              if(q.team!==p.team) reveal(q,duration.reveal);
              damage(q,p,q.team===p.team?65:100,o.key);
            }
            for(const other of objects) if(other.box && hitsDevice(o,other.box)) hitObject(other,100);
            sound('boom',o);fx('laser',o,o.radius);remove(o);
          }
          break;
        case 'barrage':
          while(o.ticks<barrageDuration*3 && t>=barrageDelay+o.ticks/3) {
            o.ticks++;area(o,30,15);fx('strike',o,o.radius);sound('boom',o);
          }
          if(t>=barrageDelay+barrageDuration) remove(o);
          break;
      }
    }
  }
  function stopWall(p) {
    const wall=owned(p,'sandwall');
    if(!p.hp || p.kit.suppressed || p.kit.stun || !wall?.moving) return false;
    wall.moving=false;
    sound('catch',wall);
    return true;
  }
  return {objects,stopWall,pull,tetherFor,preview,detectable,owned,blocked,intersect,hitObject,cast,rejectPlacement,remove,clear,tick,burst,drive,recallable};
}
