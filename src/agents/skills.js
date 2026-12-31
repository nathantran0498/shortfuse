import {wardenKit,gatePlacement,interceptorPlacement,wardenKeys} from './warden/warden.js';
import {wardenSpec} from './warden/warden-devices.js';
import {applyFlash} from '../effects/flash.js';
import {setupRanges,placementRange} from './setup-ranges.js';
import {installRoofCover,mountSurface,seamPoint,terrainHit} from '../maps/mount-surface.js';
import {advanceGesture,handsBusy} from './hand-actions.js';
import {opticsKit,optics,reflected,fieldContact} from './vitra/vitra.js';
import {aftershock} from './coda/coda-motion.js';
import {acousticKit,codaKinds} from './coda/coda.js';
import {perfumeDevices,shapeWild,crossesWild,updateWild,friendlyWildSight,wildDuration,atomizerRange,atomizerHalfAngle} from './amore/amore.js';
import {surge,interference,crossesStatic,inSurge,startDash,advanceDash,endDash} from './speare/speare.js';
import {launchThrow,advanceThrow,flightStep,throwRange} from './throw-motion.js';
import {wallHealth,wallBox,overlapsCover,intersectCover,faceYaw} from '../maps/wall-box.js';
import {beams,initBeam,hitsAgent,hitsDevice} from '../effects/beams.js';
import {cameraSees} from '../bots/spotting.js';
import {normalFov} from '../ui/scope.js';
import {duration} from '../effects/status-effects.js';
import {smokeRadius,centreHeight,obscured,smokeDuration,smokeWarningAt,perfumeDelay,perfumeDuration} from '../effects/smoke.js';
import {barrageDelay,barrageDuration,lockDelay,lockHealth,zoneState} from '../effects/zones.js';
import {PerspectiveCamera,Box3,Vector3,Ray,MathUtils} from '../../vendor/three.module.min.js';
import {lensY,limitedSight} from '../effects/remote-effects.js';
import {agents,full,useSkill,tickKit,pace} from './agents.js';
import {distance,feet} from '../maps/arena.js';
import {metre,sand,crossesWall,crossesStorm,inSand} from '../effects/sand.js';
import {gates} from '../modes/pvp/rounds.js';

import {releaseCue} from '../audio/bruma-audio.js';
import {stormEnd,stormDistance,inCyclone,coldBoundary,pressureField} from './bruma/bruma.js';

const setupSkills=new Set(['interceptor','gate','gateEnd','alarm','camera','trap','rift','atomizer','perfume','sensor']);
export const satchelFuse=5,droneTime=8,laserTime=10;
const lifetimes={
  magnet:wardenSpec.C.duration,disarm:wardenSpec.X.fuse,
  wild:wildDuration,cyclone:stormEnd,pressure:.8,wall:45,rift:6,grenade:5,lock:lockDelay,barrage:barrageDelay+barrageDuration,
  staticField:interference.duration,smoke:smokeDuration,
  sandwall:sand.wallTime,sandstorm:sand.stormTime,quicksand:sand.slowTime
};
// A travelling wall first shows the stop window. Once stopped, its original
// cast clock still determines when the curtain disappears.
export function effectWindow(o) {
  if(o.disabled || o.flying || o.moving || (o.kind==='rift' && !o.barrier)) return;
  if(o.kind==='interceptor' && o.activateAt!=null) {
    const seconds=wardenSpec.Q.duration-(o.age-o.activateAt);
    return {seconds,fraction:seconds/wardenSpec.Q.duration};
  }
  const total=lifetimes[o.kind];
  if(!total) return;
  const duration=o.duration??total;
  const seconds=duration-o.age;
  if(seconds>0) return {seconds,fraction:seconds/duration};
}
export const satchelReady=o=>!o.flying && o.age+1e-8>=.5 && o.age<satchelFuse;
export const canUseDuringBuy=kind=>setupSkills.has(kind);
const insideGate=(team,z)=>team?z<gates[team]:z>gates[team];

export {metre,throwRange};
const v=(x,y,z)=>new Vector3(x,y,z);
const clamp=MathUtils.clamp;
const type={
  Warden:{Q:'interceptor',C:'magnet',E:'gate',X:'disarm'},
  Vitra:{Q:'reflect',C:'prism',E:'anchor',X:'optic'},
  Coda:{Q:'footdisc',C:'interrupter',E:'sensor',X:'aftershock'},
  Amore:{Q:'calm',C:'atomizer',E:'perfume',X:'wild'},
  Speare:{Q:'shockorb',C:'scrambler',E:'dash',X:'surge'},
  Bruma:{Q:'mistJet',C:'pressure',E:'coldSmoke',X:'cyclone'},
  Dune:{Q:'sandwall',C:'quicksand',E:'sandorb',X:'sandstorm'},
  Suture:{Q:'warp',C:'rift',E:'tether',X:'echo'},
  Scout:{Q:'satchel',C:'drone',E:'trap',X:'laser'},
  Bastion:{Q:'armor',C:'wall',E:'smoke',X:'barrage'},
  Myth:{Q:'haste',C:'flash',E:'jump',X:'boost'},
  Miro:{Q:'alarm',C:'grenade',E:'camera',X:'lock'}
};
export const kindOf=(p,key)=>type[p.hero][key];
const castCue={surge:'surge',aftershock:'echoScan',optic:'opticCharge',smoke:'smokeDrop',warp:'warp'};
const strength={interceptor:wardenSpec.Q.hp,gate:wardenSpec.E.hp,disarm:wardenSpec.X.hp,atomizer:40,wall:wallHealth,lock:lockHealth,drone:40,camera:40,trap:40,alarm:40,echo:100};
export const bastionRange=21;
const deviceRange=6.5;
export const throwRanges={
  magnet:throwRange,disarm:throwRange,
  pressure:throwRange,prism:throwRange,
  shockorb:throwRange,scrambler:throwRange,satchel:throwRange,flash:throwRange,
  grenade:throwRange,quicksand:throwRange,sandorb:throwRange,trap:deviceRange
};
export const throwable=kind=>Object.hasOwn(throwRanges,kind);
export const radii={interceptor:wardenSpec.Q.radius,magnet:wardenSpec.C.radius,disarm:wardenSpec.X.radius,cyclone:12,coldSmoke:smokeRadius,pressure:3.6,optic:optics.range,perfume:smokeRadius,wild:15,shockorb:4.25,scrambler:interference.radius/metre,quicksand:4.75,sandorb:smokeRadius,sandstorm:10.5,smoke:smokeRadius,barrage:5.25,lock:12.5,alarm:setupRanges.alarm.effect,trap:setupRanges.trap.effect,satchel:4.5,grenade:4.5};
const vec=p=>v(p.x,p.y??0,p.z);
const eyes=p=>v(p.x,p.controlled?lensY(p):1.63+feet(p)-.44*p.duck,p.z);
const forward=(yaw,pitch=0)=>v(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
const angle=p=>p.group?.rotation.y??p.lookYaw??p.yaw??0;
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

export function createSkills({roster,arena,layout={},walls,architecture,objective,damage,alert,fx,sound,onCast,onDetect,onFollowUp,onInvalidPlacement,onPing,onDisabled,onAbility}) {
  const ground=arena.ground||(()=>0);
  const ceiling=installRoofCover(layout,walls);
  const ceilingField=ceiling?{ceiling}:null;
  const terrain={ground,ceiling:ceiling||(()=>Infinity)};
  const objects=new Set(),base=walls.length;
  // Keep controllable devices out of the player roster (damage, scoring,
  // targeting). Their own status timers run even between camera sessions.
  const remotes=new Set();
  function* targets(tickTimers=false) {
    yield* roster;
    for(const o of remotes) if(o.owner.hp && (tickTimers || !o.disabled)) yield o;
  }
  const owned=(p,kind)=>[...objects].find(o=>o.owner===p && o.kind===kind);
  const barrierDistance=(a,d)=>stormDistance(objects,a,d);
  const separated=(a,b)=>barrierDistance(a,{x:b.x-a.x,z:b.z-a.z})<=1;
  const blocked=(a,b,observer=a,ignore=null)=> {
    const start=a.y!==undefined?a:eyes(a),end=b.y!==undefined?b:eyes(b);
    if(separated(start,end) || layout.occludes?.(start,end)) return true;
    if(limitedSight(observer) && Math.hypot(end.x-start.x,end.y-start.y,end.z-start.z)>sand.sight) return true;
    return screened(start,end,ignore);
  };
  // Optical fields only. Solid cover, impaired eyesight and the bullet-
  // stopping cyclone require different responses from a smoke screen.
  function screened(a,end,ignore=null) {
    const start=a.y!==undefined?a:eyes(a);
    for(const e of objects) {
      if(e===ignore) continue;
      if(e.kind==='wild' && crossesWild(start,end,e)) return true;
      if(e.kind==='staticField' && crossesStatic(start,end,e)) return true;
      if(e.kind==='smoke' && obscured(start,end,e)) return true;
      if(e.kind==='sandwall' && crossesWall(start,end,e,ground)) return true;
      if(e.kind==='sandstorm' && crossesStorm(start,end,e)) return true;
    }
    return false;
  }
  // Physical cover only. The cyclone obscures sight via blocked(), and
  // intercepts bullets and flying projectiles during their own flight.
  function covered(a,b) {
    aimRay.origin.copy(a);
    aimRay.direction.subVectors(b,a);
    const length=aimRay.direction.lengthSq();
    aimRay.direction.normalize();
    return walls.some(box=>!box.transparent && intersectCover(aimRay,box,contact) && a.distanceToSquared(contact)<length);
  }
  const blasts=new Set();
  const surface=mountSurface(architecture,walls,base,ceilingField);
  const terrainSurface=mountSurface(null,walls,base,terrain);
  const dockSurface=architecture?surface:terrainSurface;
  // Look up from the lane, including thin beams that a fixed pitch misses.
  // A second trace from the bot's eyes still has to reach the mounting point.
  function ceilingAt(x,z) {
    const hit=terrainSurface.trace(v(x,ground(x,z)+.45,z),v(0,1,0),12*metre);
    if(hit && hit.normal.y<-.8 && !hit.box?.gate && !hit.box?.transparent) return hit.pos.y;
  }
  const dockProbe=architecture && ((p,yaw,pitch,buying)=>interceptorPlacement(terrainSurface,eyes(p),forward(yaw,pitch),
    buying,pos=>insideGate(p.team,pos.z)));
  const simpleSurface=architecture && mountSurface(null,walls,base);
  const gateProbe=simpleSurface && ((p,yaw,pitch,buying)=>gatePlacement(simpleSurface,eyes(p),forward(yaw,pitch),
    buying,pos=>insideGate(p.team,pos.z)));
  const warden=wardenKit({onAbility,objects,roster,remove,covered,separated,layout,arena,reveal,sound,alert,onFollowUp});
  const coda=acousticKit({onAbility,surface,separated,targets,roster,objects,blasts,arena:terrain,ground,walls,layout,covered,sound,fx,remove,onPing,onDisabled,onDetect});
  const light=opticsKit({onAbility,arena,blasts,roster,remove,pings:coda.pings,onPing,fx,sound});
  const scent=perfumeDevices({onAbility,separated,targets,roster,objects,blocked,covered,wallHit,layout,arena:terrain,sound,reveal,remove,fx,onDetect});
  let wildPreview;
  function rebuild() {
    wildPreview=null;
    const blocks=[...objects].filter(o=>o.kind==='wall' || o.barrier);
    walls.splice(base,Infinity,...blocks.map(o=>o.barrier||o.box));
    arena.setWalls(blocks.map(o=>[o.x,o.z,o.w,o.d,o.y+o.h,'fortification',o.y,o.yaw]));
    for(const o of objects) {
      if(o.kind==='wild') shapeWild(o,walls,arena);
      if(o.support && !walls.includes(o.support)) remove(o);
    }
    for(const p of roster) p.plan=0;
  }
  function remove(o,refund=false,retiring=false) {
    if(refund && o.kind==='gateEnd') o=o.main;
    if(!objects.delete(o)) return;
    remotes.delete(o);
    if(o.kind==='gateEnd'||wardenKeys[o.kind]) warden.detach(o);
    if(o.kind==='wild') for(const q of targets(true)) q.kit.wildSight=friendlyWildSight(objects,q);
    if(o.kind==='cyclone') for(const q of targets(true)) q.kit.cyclone=q.hp?inCyclone(objects,q):0;
    const p=o.owner;
    if(o.kind==='optic'||o.kind==='laser'||o.kind==='surge'||o.kind==='aftershock') o.kit.channel=0;
    if(p.remote===o) p.remote=null;
    if(o.kind==='wall' || o.barrier) rebuild();
    if(o.kind==='tether') {
      o.target.kit.tether=0;
      o.target.kit.pulling=false;
    }
    if(o.reserved) p.kit.placed[o.key]--;
    if(refund) p.kit[o.key]=Math.min(agents[p.hero][o.key].max,p.kit[o.key]+1);
    else if(o.kind==='gate' && !retiring) {
      // Removing either endpoint detaches the pair. Only the main emitter
      // starts the clock, including when it burns out after detection.
      if(p.kit.refills) p.kit.refills.E.push(p.kit.refillSeconds??20);
      else p.kit.cooldown=45;
    }
    else if(!p.kit.refills && (o.kind==='trap'||o.kind==='camera'||o.kind==='sensor'||o.kind==='perfume'||o.perfume)) p.kit.cooldown=45;
    if(!refund&&!retiring)onAbility?.('remove',o);
    if(o.hp!==undefined && !refund) fx('break',o,.48);
  }
  // Death is a permanent outage for this placement. A device still in flight
  // finishes travelling before its circuit becomes visible at the landing point.
  function disableSetup(o) {
    if(o.flying || (o.kind==='sensor' && !o.box) || o.disabled===Infinity) return;
    o.disabled=Infinity;
    o.active=false;
    o.trigger=false;
    o.locks?.clear();
    if(o.owner.remote===o) o.owner.remote=null;
    if(o.kind==='sensor') {
      o.age=o.path.impact;
      o.state=o.path.sample(o.age);
    }
    if(o.barrier) {
      o.barrier=null;
      rebuild();
    }
  }
  function onDeath(p) {
    for(const o of objects) if(o.owner===p && setupSkills.has(o.kind)) disableSetup(o);
  }
  function onRespawn(p) {
    // Retire old devices before equipping the new life.
    for(const o of objects) if(o.owner===p && (p.kit.refills || setupSkills.has(o.kind))) remove(o,false,true);
  }
  function endRound() {
    coda.pings.clear();blasts.clear();
    for(const o of objects) if(wardenKeys[o.kind]||o.kind==='anchor'||o.kind==='optic'||o.kind==='laser'||o.kind==='surge'||o.kind==='prism'||o.kind==='wild'||codaKinds.has(o.kind)) remove(o,false,true);
    for(const p of roster) {
      // Wild Mist affects both teams. Preserve any remaining sandstorm time.
      p.kit.nearsight=Math.min(p.kit.nearsight,p.kit.stormSight||0);
      if(p.kit.nearsight) p.kit.nearsightDuration=sand.nearTime;
      p.kit.paranoia=0;
    }
  }
  function clear() {
    for(const p of roster) {
      p.remote=null;
      endDash(p);
      if(p.kit) Object.assign(p.kit,{magnet:0,gateSlow:0,bindings:null,disarmed:0,disarmWarning:0,mythGesture:null,lightKey:null,lightAge:0,lightRecall:false,calm:0,channel:0,reflect:0,weak:0,tether:0,pulling:false,jammed:false,deaf:0,pressure:0,chill:0,cyclone:0,wildSight:0,mistSight:0});
    }
    coda.pings.clear();blasts.clear();
    objects.clear();remotes.clear();
    if(walls.length>base) rebuild();
  }
  // Cover still intercepts a friendly shot. Only hostile fire and damaging
  // abilities can reduce durability, regardless of paranoia or team colour.
  function hitObject(o,value,sourceTeam) {
    if(o.hp===undefined || !objects.has(o) || !(value>0) ||
       (sourceTeam!==0 && sourceTeam!==1) || sourceTeam===o.owner.team) return;
    o.hp-=value;
    if(o.hp<=0) {
      remove(o);
      if(o.kind==='echo') onFollowUp?.(o.owner,'x-destroyed');
    }
  }
  function intersect(ray,max) {
    let found;
    for(const o of objects) {
      // A caster may still be standing inside their own decoy.
      if(o.kind==='echo' && o.box.containsPoint(ray.origin)) continue;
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
    const endY=origin.y+dir.y*range,low=Math.min(origin.y,endY),high=Math.max(origin.y,endY);
    for(const box of walls) {
      if(high<box.min.y || low>box.max.y || !intersectCover(aimRay,box,contact)) continue;
      const d=origin.distanceTo(contact);
      if(d<=range) {
        range=d;
        const horizontal=Math.abs(contact.y-box.max.y)<.001;
        const yaw=faceYaw(box,contact);
        nearest={pos:contact.clone(),yaw,horizontal,ceiling:Math.abs(contact.y-box.min.y)<.001 && dir.y>0,box};
      }
    }
    const roof=ceilingField && terrainHit(origin,dir,range,ceilingField);
    if(roof) return {...roof,horizontal:false,ceiling:true};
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
    for(const o of objects) if(o.owner===p && !o.perfume && !o.trigger && o.kind!=='oilJet' && (o.kind!=='sensor'||o.box) && within(p,o.seam||o,8) && !o.flying) {
      const delta=(o.seam?seamPoint(o,new Vector3()):vec(o).add(v(0,o.h/2,0))).sub(view.position);
      const n=dir.dot(delta.clone().normalize())-.003*delta.length();
      if(n>score && (!gun || n>.96)) {best=o.main||o;score=n;}
    }
    return best;
  }
  // Resolve both the hologram and the real click against current obstacles.
  function placement(p,kind,yaw,pitch,buying,wallYaw=yaw) {
    if(kind==='interceptor') return interceptorPlacement(dockSurface,eyes(p),forward(yaw,pitch),buying,pos=>insideGate(p.team,pos.z));
    if(kind==='gate') return gatePlacement(surface,eyes(p),forward(yaw,pitch),buying,pos=>insideGate(p.team,pos.z));
    if(kind==='rift' || kind==='camera' || kind==='atomizer') {
      const start=eyes(p),hit=surface.trace(start,forward(yaw,pitch),placementRange*metre);
      const reason=`Chọn mặt tường đủ phẳng trong phạm vi ${placementRange} m`;
      if(!hit || hit.box?.gate || hit.box?.transparent || Math.abs(hit.normal.y)>.95 ||
         hit.pos.y>arena.ceiling(hit.pos.x,hit.pos.z)) return {valid:false,reason};
      const {pos,normal}=hit,base=Math.atan2(-normal.x,-normal.z),tilt=Math.asin(normal.y);
      const axis=forward(base),up=v(0,1,0).addScaledVector(normal,-normal.y).normalize();
      const flat=surface.supported(hit,kind==='rift'?.16:.12);
      const support=hit.box?.panel?hit.box:undefined;
      if(kind==='rift') {
        // Follow the plane down to its foot. Only the raised barrier is vertical.
        const seam=pos.clone();
        for(let i=0;i<2;i++) seam.addScaledVector(up,(ground(seam.x,seam.z)-seam.y)/up.y);
        seam.addScaledVector(axis,.04);
        seam.y+=.15;
        const edge=(bound,x,dx)=>Math.abs(dx)<1e-8?Infinity:(bound-Math.sign(dx)*x)/Math.abs(dx);
        const limit=Math.min(edge(layout.bounds[0],seam.x,axis.x),edge(layout.bounds[1],seam.z,axis.z),7*metre);
        const rayStart=seam.clone().addScaledVector(axis,Math.max(0,.15*Math.tan(tilt)));
        const next=surface.trace(rayStart,axis,limit-seam.distanceTo(rayStart));
        const length=next?seam.distanceTo(next.pos):limit;
        const mid=seam.clone().addScaledVector(axis,length/2);
        const high=Math.min((hit.box?.max.y??Infinity)-seam.y+.15,2.35*metre);
        const at={x:mid.x,z:mid.z,y:ground(mid.x,mid.z),h:2.35*metre,w:.11,d:length,yaw:base,support,seamUp:up,
          seam,seamYaw:base,seamTilt:tilt,seamHeight:high/up.y};
        const allowed=!buying || insideGate(p.team,seam.z);
        return {at,valid:flat && allowed && length>.7,reason:!flat?reason:allowed?'Chọn khoảng trống rộng hơn':'Ngoài khu vực mua đồ'};
      }
      const groundY=ground(pos.x,pos.z);
      const valid=flat && pos.y+.17<=arena.ceiling(pos.x,pos.z) && pos.y>=groundY+.22 &&
        pos.y<=groundY+(kind==='atomizer'?2.8:2.75)*metre && pos.y<=start.y+2.95;
      // Offset by the back plate in the device's local frame.
      const camera=kind==='camera';
      const pivot=pos.clone().addScaledVector(normal,camera?.222:.14).addScaledVector(up,camera?-.133:-.141);
      const allowed=!buying || insideGate(p.team,pivot.z);
      return {valid:valid && allowed,reason:!flat?reason:!allowed?'Ngoài khu vực mua đồ':camera?'Chọn mặt tường cao tối đa 2,75 m':'Chọn mặt tường cao tối đa 2,8 m',
        at:{x:pivot.x,y:pivot.y,z:pivot.z,yaw:base,base,tilt,pitch:tilt,support,w:.29,h:.3,d:.29}};
    }
    const pos=floor(p,yaw,pitch,kind==='alarm'?deviceRange*metre:kind==='perfume'?placementRange*metre:kind==='drone'?1:kind==='wall'?5:6);
    const at={x:pos.x,z:pos.z,y:pos.y};
    let valid=canPlace(pos,buying,p) && arena.open(p,pos,.14);
    if(kind==='wall') {
      Object.assign(at,{w:7*metre,h:2*metre,d:.34,y:ground(at.x,at.z),yaw:wallYaw});
      const box=wallBox(at);
      if(buying || walls.some(other=>overlapsCover(box,other)) || (objective && !objective.carrier && box.distanceToPoint(vec(objective.position))<.65) ||
        Math.max(-box.min.x,box.max.x)>layout.bounds[0] || Math.max(-box.min.z,box.max.z)>layout.bounds[1] ||
        roster.some(q=>q.hp && box.distanceToPoint(v(q.x,at.y,q.z))<.35)) valid=false;
    }
    if(kind==='lock') Object.assign(at,{y:ground(at.x,at.z),w:.65,h:1.05,d:.65});
    if(kind==='wall' && valid) {
      for(let i=-8;i<=8;i++){
        const dx=at.w*i/16,x=at.x+dx*Math.cos(at.yaw),z=at.z-dx*Math.sin(at.yaw);
        if(at.y+at.h>arena.ceiling(x,z) || Math.abs(ground(x,z)-at.y)>.35) {valid=false;break;}
      }
    }
    return {valid,at,reason:'Không thể đặt ở đây'};
  }
  function launch(p,kind,yaw,pitch,shortThrow) {
    return launchThrow(kind,eyes(p),yaw,pitch,throwRanges[kind]*metre,shortThrow);
  }
  // A ground projection follows the caster for self-centred deployments.
  // Cache the 512-ray silhouette while looking around at the same spot.
  function selfPreview(p,kind,yaw) {
    const at={x:p.x,y:ground(p.x,p.z)+.03,z:p.z,yaw};
    if(kind==='wild') {
      if(!wildPreview || wildPreview.x!==p.x || wildPreview.z!==p.z || wildPreview.y!==at.y) {
        wildPreview={...at,radius:radii.wild*metre,h:2.75*metre};
        shapeWild(wildPreview,walls,arena);
      }
      return {kind,valid:true,at,edges:wildPreview.edges,radius:wildPreview.radius};
    }
    if(kind==='cyclone' || kind==='sandstorm' || kind==='optic') {
      if(kind==='optic') at.y=feet(p)+.035;
      return {kind,valid:kind!=='optic' || !p.kit.pulling,at,radius:radii[kind]*metre};
    }
    if(kind==='sandwall') {
      const dir=forward(yaw);
      at.x+=dir.x*.55;at.z+=dir.z*.55;at.y=ground(at.x,at.z);
      return {valid:true,at,width:sand.wallWidth,travel:sand.wallTravel};
    }
    const valid=p.height<=.05 && arena.clear(p.x,p.z);
    if(kind==='tether') return {kind,valid:valid && !p.kit.tether,at,radius:placementRange*metre};
    return {valid,at,halfAngle:Math.atan(Math.tan(normalFov*Math.PI/360)*(p.eyes?.aspect||p.aspect||16/9)),range:24*metre};
  }
  // The hologram and live projectile share the same integration and collisions.
  function preview(p,kind,yaw,pitch,buying=false,shortThrow=false,wallYaw) {
    if(kind==='laser') {
      const at={...eyes(p),yaw},length=beams.laser.range*metre;
      return {kind,valid:!buying && !p.kit.pulling,at,pitch,length,
        width:beams.laser.width*metre,travel:length*Math.cos(pitch)};
    }
    if(kind==='surge') return {kind,valid:!buying && !p.kit.pulling,
      at:{x:p.x,y:feet(p)+.045,z:p.z,yaw},width:surge.width,travel:surge.range};
    if(['wild','echo','tether','sandwall','sandstorm','cyclone','optic'].includes(kind)) return selfPreview(p,kind,yaw);
    // Aim shows only the footprint, never the occupants behind cover.
    if(kind==='aftershock') return {valid:!buying && !p.kit.pulling,
      at:{x:p.x,y:feet(p),z:p.z,yaw},range:aftershock.range,halfAngle:aftershock.halfAngle};
    if(kind==='sensor'||kind==='footdisc') {
      // These two launch solvers only write to the probe, never to the roster.
      const probe={owner:p,kind,yaw};
      const valid=coda.init(probe,eyes(p),forward(yaw,pitch),pitch);
      if(kind==='footdisc') return {valid,at:probe.route.at(-1),path:probe.route};
      if(!valid) return {valid:false};
      const {mount,normal}=probe.path;
      return {valid:!buying || insideGate(p.team,mount.z),at:mount,normal};
    }
    if(!['trap','magnet','disarm'].includes(kind)) {
      const result=placement(p,kind,yaw,pitch,buying,wallYaw);
      if(kind==='atomizer') Object.assign(result,{range:atomizerRange,halfAngle:atomizerHalfAngle});
      if(kind==='perfume'||kind==='lock'||kind==='interceptor') return {...result,kind,radius:radii[kind]*metre};
      return result;
    }
    const probe={kind,owner:p,...launch(p,kind,yaw,pitch,shortThrow)};
    const path=[vec(probe)];
    for(let i=1;i<=480 && probe.flying;i++) {
      if(moveProjectile(probe,flightStep,buying,true)===false) return {kind,valid:false,at:vec(probe),path};
      if(i%9===0 || !probe.flying) path.push(vec(probe));
    }
    return {kind,radius:(radii[kind]||0)*metre,valid:!probe.flying,at:vec(probe),path,reason:'Không thể đặt ở đây'};
  }
  function rejectPlacement(p) {
    onInvalidPlacement?.(p);
    return false;
  }
  // One confirmation can spend both smoke charges. Speak once, after success.
  function cast(p,key,yaw,pitch,buying=false,target,shortThrow=false) {
    if(arena.inBase?.(p)) return false;
    if(p.hero==='Warden' && key==='Q') {
      const live=owned(p,'interceptor');
      if(live) return !!(p.hp && !buying && !p.kit.stun && !p.kit.suppressed && warden.activate(live));
    }
    if(p.hero==='Coda' && key==='Q') {
      const disc=owned(p,'footdisc');
      if(disc) {
        if(!p.hp || buying || p.kit.suppressed || p.kit.stun) return false;
        remove(disc);return true;
      }
    }
    let used=false;
    const targets=Array.isArray(target)?target:[target];
    for(const at of targets) {
      if(castOne(p,key,yaw,pitch,buying,at,shortThrow)) used=true;
    }
    if(used) {
      // A successful return consumes the anchor, even with a new E charge ready.
      const returned=p.hero==='Vitra' && key==='E' && !owned(p,'anchor');
      if(p.hero==='Vitra' && (key==='Q'||key==='E')) {
        Object.assign(p.kit,{lightKey:key,lightAge:0,lightRecall:returned});
      }
      onCast?.(p,key,returned?'e-recast':key);
    }
    return used;
  }
  function castOne(p,key,yaw,pitch,buying,target,shortThrow) {
    const k=p.kit,kind=kindOf(p,key);
    if(p.hero==='Amore' && handsBusy(p)) return false;
    if(!type[p.hero][key] || (key==='X' && k.boost && !k.refills?.X)) return false;
    if(!p.hp || k.suppressed || k.dash || k.stun || k.channel) return false;
    if(k.pulling && (kind==='aftershock'||kind==='anchor'||kind==='optic'||kind==='laser'||kind==='surge')) return false;
    if(kind==='anchor' && !buying) {
      const mark=owned(p,kind);
      if(mark) return light.recall(p,mark) || rejectPlacement(p);
    }
    if(kind==='perfume') {
      const device=owned(p,kind);
      if(device) {
        if(buying || device.disabled || device.trigger) return false;
        device.trigger=true;device.age=0;sound('confirm',device);
        return true;
      }
    }
    if(!k[key] || (key==='X' && k.X<full(p))) return false;
    if(buying && !canUseDuringBuy(kind)) return false;
    if(kind==='dash') {
      if(k.pulling) return false;
      startDash(p,yaw,target?.has?target:null);
      useSkill(p,key);onAbility?.('spend',{owner:p,key,kind});fx('dash',p,1);sound('dash',p);return true;
    }
    if(['reflect','calm','armor','haste','jump','boost'].includes(kind)) {
      if(p.hero==='Myth') k.mythGesture={kind,age:0};
      if(kind==='boost') k.boost=true;
      else if(kind==='jump') k.flight=duration.flight;
      else k[kind]=duration[kind];
      useSkill(p,key);onAbility?.('spend',{owner:p,key,kind});fx(kind,p,1);sound('confirm',p);return true;
    }
    const o={kind,key,owner:p,x:p.x,z:p.z,y:ground(p.x,p.z)+.03,yaw,pitch:0,age:0,radius:(radii[kind]||0)*metre,
      hp:strength[kind],w:.48,h:.34,d:.48};
    const start=eyes(p),dir=forward(yaw,pitch);
    if(kind==='anchor'||kind==='optic') {
      Object.assign(o,{y:feet(p)+.035,height:p.height,ground:p.ground||0,kit:k});
      if(kind==='optic') k.channel=k.channelDuration=duration.channel;
    } else if(codaKinds.has(kind)) {
      if(!coda.init(o,start,dir,pitch,shortThrow)) return rejectPlacement(p);
      if(buying && kind==='sensor' && !insideGate(p.team,o.path.mount.z)) return rejectPlacement(p);
    } else if(kind==='wild') {
      o.h=2.75*metre;o.reach=0;o.opacity=1;
      shapeWild(o,walls,arena);
    } else if(kind==='surge') {
      o.kit=k;
      k.channel=k.channelDuration=surge.delay;
      o.dir=forward(yaw);
      o.y=feet(p)+.045;
    } else if(kind==='sandwall') {
      o.dir=forward(yaw);
      o.x+=o.dir.x*.55;o.z+=o.dir.z*.55;
      o.w=sand.wallWidth;o.h=sand.wallHeight;
      o.moving=true;o.traveled=0;
      o.y=ground(o.x,o.z);
    } else if(kind==='cyclone') {
      o.releaseHeight=start.y-o.y-.23;
    } else if(kind==='mistJet') {
      initBeam(o,start,dir);
      const stop=wallHit(start,dir,o.length);
      if(stop) o.length=start.distanceTo(stop.pos);
      o.end.copy(start).addScaledVector(dir,o.length);
    } else if(kind==='sandstorm') {
      o.inside=new Set([...targets()].filter(q=>q.hp && distance(q,o)<=o.radius));
    } else if(kind==='warp' || kind==='laser') {
      o.pitch=pitch;
      initBeam(o,start,dir);
      if(kind==='laser') {
        o.kit=k;
        k.channel=k.channelDuration=beams.laser.delay;
      }
    } else if(kind==='tether') {
      const ally=target===p?p:aimedAlly(p,yaw,pitch);
      if(!ally || ally.kit.tether || p.height>.05 || !arena.clear(p.x,p.z)) return rejectPlacement(p);
      o.target=ally;
      ally.kit.tether=duration.tether;
    } else if(kind==='echo') {
      if(p.height>.05 || !arena.clear(p.x,p.z)) return rejectPlacement(p);
      // The projector is vulnerable before the full-size decoy appears.
      Object.assign(o,{w:.2,h:.18,d:.2});
      o.pitch=pitch;
      o.slot=p.guns?.[1]?1:2;
      o.weapon=p.guns?.[o.slot]?.id||'usp';
      o.weaponSkin=p.guns?.[o.slot]?.skin;
      o.lens=new PerspectiveCamera(normalFov,p.eyes?.aspect||p.aspect||16/9,.025,125);
      o.lens.position.copy(start);o.lens.position.y=ground(p.x,p.z)+1.63;
      o.lens.rotation.set(pitch,yaw,0,'YXZ');o.lens.updateMatrixWorld();
    } else if(['coldSmoke','smoke','barrage'].includes(kind)) {
      if(!target || !inCastRange(p,target) || !arena.clear(target.x,target.z)) return rejectPlacement(p);
      o.x=target.x;o.z=target.z;o.y=ground(o.x,o.z)+.03;o.ticks=0;
      if(kind==='coldSmoke') Object.assign(o,{kind:'smoke',cold:true,duration:13,inside:new Set()});
    } else if(throwable(kind)) {
      if(kind==='prism') o.bounce=!!target?.bounce;
      Object.assign(o,launch(p,kind,yaw,pitch,kind!=='prism' && shortThrow));
    } else {
      const {valid,at}=placement(p,kind,yaw,pitch,buying,target?.wallYaw);
      if(!valid) return rejectPlacement(p);
      Object.assign(o,at);
    }
    if(o.hp!==undefined && !o.flying && !o.box) o.box=kind==='wall'?wallBox(o):boxFor(o);
    useSkill(p,key);
    onAbility?.('spend',o);
    if(buying) {
      o.reserved=true;
      k.placed[key]=(k.placed[key]||0)+1;
    }
    objects.add(o);
    if(p.hero==='Warden') warden.mount(o);
    p.onSkill?.(kind);
    if(kind==='wall') rebuild();
    if(kind==='drone' || kind==='camera') {
      Object.assign(o,{controlled:true,team:p.team,ground:o.y,height:0,duck:0,
        kit:{stun:0,flash:0,deaf:0,nearsight:0,chill:0,slow:0,paranoia:0,cyclone:0,wildSight:0}});
      remotes.add(o);
      for(const field of objects) if(field.kind==='sandstorm' && distance(o,field)<=field.radius) field.inside.add(o);
      o.kit.cyclone=inCyclone(objects,o);
      if(kind==='drone') {
        p.remote=o;
        o.pilotHP=p.hp;
        if(Number.isFinite(target?.x) && Number.isFinite(target?.z))
          o.patrol={goal:{x:target.x,z:target.z}};
      }
    }
    if(p.hero==='Warden') sound(o.flying?'wd-throw':'wd-impact',o);
    else if(p.hero==='Bruma') {
      sound(releaseCue[kind],kind==='cyclone'?p:o);
      if(o.cold) coldBoundary(o,targets());
    } else sound(castCue[kind]??'deploy',o);
    return true;
  }
  function reveal(q,seconds) {
    if(reflected(q,'reveal')) return;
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
    return roster.filter(q=>q!==p && q.hp && q.team===p.team && within(p,q,placementRange) &&
      aimed(start,dir,q,placementRange*metre) && arena.open(p,q) && !blocked(p,q))
      .sort((a,b)=>distance(p,a)-distance(p,b))[0];
  }
  function tetherFor(p) {
    for(const o of objects) if(o.kind==='tether' && !o.from && (o.target===p || o.owner===p)) return o;
  }
  function pull(p) {
    const o=tetherFor(p);
    if(!o || !p.hp || p.kit.suppressed || !o.target.hp || !arena.clear(o.x,o.z)) return false;
    const q=o.target;
    if(q.kit.dash || q.kit.channel || arena.respectsBase?.(q,o.z)===false) return false;
    objective?.interrupt(q);
    q.remote=null;q.kit.pulling=true;
    o.from=vec(q);o.age=0;o.progress=0;
    sound('warp',q);
    onFollowUp?.(o.owner,'e-recast');
    return true;
  }
  function raiseRift(o) {
    o.age=0;
    o.barrier=wallBox(o);
    o.barrier.transparent=true;onAbility?.('device',o);
    rebuild();
    // Move straddling actors just outside the new collision plane.
    const side=v(Math.cos(o.yaw),0,-Math.sin(o.yaw));
    for(const q of roster) if(q.hp && !arena.clear(q.x,q.z,feet(q))) {
      const offset=(q.x-o.x)*side.x+(q.z-o.z)*side.z;
      for(const delta of [.41,-.41,.6,-.6]) {
        const shift=(Math.sign(offset)||1)*delta-offset;
        const x=q.x+side.x*shift,z=q.z+side.z*shift;
        if(arena.respectsBase?.(q,z)!==false && arena.clear(x,z,feet(q))) {q.x=x;q.z=z;break;}
      }
    }
    alert(o.owner.team,'Vết rách phát hiện địch',o);
    onDetect?.(o.owner,'c-detect');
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
    onDetect?.(o.owner,'x-first-detect');
    o.yaw=Math.atan2(o.x-target.x,o.z-target.z);
    o.pitch=Math.atan2(eyes(target).y-o.lens.position.y,range);
    reveal(target,2);onAbility?.('detect',o,target);
    const emitter={x:o.x,z:o.z,team:o.owner.team,slot:'echo',hp:1};
    sound(o.weapon==='usp'?'pistol':'rifle',emitter,o.weapon);
  }
  // Rebounds use the terrain gradient on ramps and an upright normal on props.
  function floorNormal(x,z) {
    const dx=ground(x-.025,z)-ground(x+.025,z);
    const dz=ground(x,z-.025)-ground(x,z+.025);
    return Math.abs(dx)+Math.abs(dz)>.08?v(0,1,0):v(dx,.05,dz).normalize();
  }
  // Probe the same flight, bounces and fuse as a real throw, without
  // spawning an object, spending a charge or emitting sounds.
  function predictThrow(p,kind,yaw,pitch) {
    if(kind==='interrupter') {
      const disc={kind,owner:p,yaw};
      if(!coda.init(disc,eyes(p),forward(yaw,pitch),pitch,false)) return;
      const time=disc.path.fuseAt;
      return {...disc.path.sample(time).position,time};
    }
    const probe={kind,owner:p,...launch(p,kind,yaw,pitch,false)};
    for(let i=1;i<=480;i++) {
      if(probe.fuse!==undefined) probe.fuse-=flightStep;
      if(probe.flying && moveProjectile(probe,flightStep,false,true)===false) return;
      if(fuseExpired(probe) || (!probe.flying && probe.fuse===undefined))
        return {x:probe.x,y:probe.y,z:probe.z,time:i*flightStep};
    }
  }
  function fuseExpired(o) {
    return o.fuse<=1e-8 || (o.kind==='flash' && o.fuse===undefined && o.flightTime>=2-1e-8);
  }
  function moveProjectile(o,dt,buying,probe=false) {
    const start=vec(o),vel=o.velocity,delta=advanceThrow(o,dt);
    let pos=start.clone().add(delta);
    const length=delta.length(),dir=delta.normalize();
    const hit=wallHit(start,dir,length);
    if(barrierDistance(start,dir)<= (hit?start.distanceTo(hit.pos):length)) {
      if(!probe) remove(o);
      return false;
    }
    const side=pos.z;
    if(buying) sideLimit(pos,o.owner.team);
    const edge=Math.abs(pos.x)>layout.bounds[0]-.2||Math.abs(pos.z)>layout.bounds[1]-.2||side!==pos.z;
    const baseY=ground(pos.x,pos.z);
    const bouncing=(o.kind==='prism' && o.bounce && !o.bounces) || ['flash','shockorb','scrambler'].includes(o.kind);
    if(hit || edge || pos.y<=baseY+(o.bounces ? .075 : .1)) {
      const floor=hit?.horizontal || (!hit && !edge && pos.y<=baseY+.1);
      const floorY=hit?.horizontal?hit.pos.y:baseY;
      const normal=hit?.normal??(floor && !hit?floorNormal(pos.x,pos.z):floor?v(0,1,0):hit?.ceiling?v(0,-1,0):
        hit?forward(hit.yaw):Math.abs(pos.x)>layout.bounds[0]-.2?v(-Math.sign(pos.x),0,0):v(0,0,-Math.sign(pos.z)));
      if(o.kind==='disarm') {
        o.normal=normal;
        if(hit) pos.copy(hit.pos).addScaledVector(o.normal,.01);
        else if(edge) pos.copy(start);
        else pos.y=baseY+.06;
        o.flying=false;vel.set(0,0,0);
      } else if(o.kind==='prism' && !bouncing) {
        if(hit) pos.copy(hit.pos).addScaledVector(dir,-.06);
        else if(edge) pos.copy(start);
        else pos.y=baseY+.08;
        o.flying=false;o.fuse=optics.fuse;vel.set(0,0,0);
        if(!probe) sound('confirm',pos);
      } else if(bouncing) {
        if(hit) pos.copy(hit.pos);
        if(floor) pos.y=floorY+.08;
        else if(edge) pos.copy(start);
        else pos.addScaledVector(normal,.066);
        const speed=vel.dot(normal);
        const impact=Math.abs(speed);
        vel.addScaledVector(normal,-speed).multiplyScalar(floor?.51:.76)
          .addScaledVector(normal,impact*(floor?.32:.46));
        o.bounces=(o.bounces||0)+1;
        o.spin*=.73;
        // The range cap governs the initial flight. A rebounding body still
        // has tangential momentum, even if it used the entire launch range.
        if(o.bounces===1) {
          o.firstContact=pos.clone();
          if(o.braking) {vel.x=0;vel.z=0;}
          o.braking=false;
          o.remaining=Infinity;
        }
        // Arm once. No subsequent impact can restart a live fuse.
        if(o.kind==='prism') {
          if(floor) vel.y=Math.max(1.4,vel.y);
        } else if(o.fuse===undefined && (floor || o.kind!=='scrambler')) {
          o.fuse=o.kind==='flash'?.85:o.kind==='shockorb'?.4:interference.delay;
        }
        if(!probe && impact>1.5) sound('ricochet',pos);
        if(floor && (vel.y<.68 || o.bounces>=5)) {
          o.flying=false;vel.set(0,0,0);
        }
      } else if(hit?.horizontal && hit.pos.y>=hit.box.max.y-.001) {
        if(o.kind==='quicksand' || o.kind==='pressure' || o.kind==='magnet') o.support=hit.box;
        pos=hit.pos;pos.y+=.055;o.flying=false;
      } else if(hit || edge) {
        pos=hit?hit.pos.addScaledVector(dir,-.06):start;
        if(['grenade','trap','quicksand','pressure','magnet'].includes(o.kind) && pos.y>baseY+.12) {
          // Soft pouches and floor devices shed energy against cover. Keep a
          // little tangential motion so a glancing impact slides down the face.
          if(hit && !edge && !hit.ceiling) {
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
    const amount=q=>{
      if(o.kind==='grenade' && Math.abs(feet(q)-o.y)>1.9) return 0;
      const value=q.team===o.owner.team?friendly:base;
      return falloff?value*Math.max(0,1-Math.hypot(distance(o,q),feet(q)-ground(o.x,o.z))/o.radius):value;
    };
    for(const q of roster) if(q.hp && distance(o,q)<=o.radius && amount(q)>0)
      damage(q,o.owner,amount(q),o.key);
    if(!deviceDamage) return;
    for(const other of objects) if(other!==o && other.box && other.box.distanceToPoint(vec(o))<=o.radius)
      hitObject(other,deviceDamage,o.owner.team);
  }
  function burst(o) {
    o.flying=false;
    const flash=o.kind==='flash'||o.kind==='prism';
    for(const p of targets()) {
      if(!p.hp) continue;
      const eye=eyes(p),to=vec(o).sub(eye),d=to.length();
      if(!flash) {
        const dy=o.y-MathUtils.clamp(o.y,feet(p),feet(p)+(p.controlled?p.h:1.86-.44*p.duck));
        if(Math.hypot(distance(p,o),dy)>o.radius) continue;
      }
      if(flash && (wallHit(eye,to.clone().normalize(),d-.12) || blocked(eye,o,p))) continue;
      const k=p.kit;
      if(flash) {
        const direct=forward(angle(p),p.lookPitch??p.pitch).dot(to.normalize())>.65;
        if((o.kind==='prism' && !direct) || reflected(p,'flash')) continue;
        const time=direct?duration.flash:duration.glance;
        applyFlash(k,o.kind,time);onAbility?.('control',o,p);
      } else {
        if(reflected(p,'stun')) continue;
        if(k.stun<=duration.stun) k.stun=k.stunDuration=duration.stun;
        onAbility?.('control',o,p);
        if(p.controlled || o.kind==='shockorb' || ((p.hero==='Scout'||p.hero==='Coda') && k.channel)) continue;
        k.push=v(p.x-o.x,0,p.z-o.z).normalize().multiplyScalar(12);
        p.rise=Math.max(p.rise,3.5);
      }
    }
    onAbility?.('burst',o);
    if(!flash) {
      const wave={kind:o.kind,owner:o.owner,x:o.x,y:o.y,z:o.z,radius:o.radius,age:0,sweep:.19,duration:.48};
      blasts.add(wave);
      fx('burst',wave,o.radius);
    } else fx('flash',o,o.radius||2);
    sound('boom',o);remove(o);
  }
  function detectable(o,team,eye) {
    const range=setupRanges[o.kind]?.detect;
    if(!range || o.owner.team===team || o.disabled) return true;
    if(o.kind==='gate' || o.kind==='gateEnd') {
      const main=o.main||o;
      return main.disabled || main.age<wardenSpec.E.link || main.trigger ||
        within(main,eye,range) || within(main.end,eye,range);
    }
    if(o.kind==='interceptor' && (o.activateAt!=null || o.age<wardenSpec.Q.arm)) return true;
    if(o.kind==='rift') {
      // Measure against the crack on the wall, never the centre of its trip line.
      if(o.barrier) return true;
      const y=eye.y??(eye.ground||0)+(eye.height||0)+1.63-.44*(eye.duck||0);
      const offset=v(eye.x,y,eye.z).sub(seamPoint(o,contact,0)),up=o.seamUp||v(0,1,0);
      const along=clamp(offset.dot(up),0,o.seamHeight);
      return offset.addScaledVector(up,-along).length()<=range*metre+1e-8;
    }
    if((o.kind==='alarm' || o.kind==='trap') && (o.age+1e-8<1.25 || o.trigger)) return true;
    if(o.kind==='camera' && (o.owner.remote===o || o.cameraGrace>1e-8)) return true;
    if(o.kind==='sensor' && !o.box) return true;
    return within(o,eye,range);
  }
  function alignDrone(o) {
    o.ground=ground(o.x,o.z);o.height=0;
    o.y=o.ground+.03;o.box=boxFor(o);
    o.kit.cyclone=inCyclone(objects,o);
  }
  function drive(o,dt,x,z) {
    if(o.kit.suppressed) return;
    const scale=dt*8*pace(o)/Math.max(1,Math.hypot(x,z)),y=o.yaw;
    const steps=Math.max(1,Math.ceil(Math.hypot(x,z)*scale/.1));
    for(let i=0;i<steps;i++)
      arena.move(o,(x*Math.cos(y)+z*Math.sin(y))*scale/steps,(z*Math.cos(y)-x*Math.sin(y))*scale/steps);
    alignDrone(o);
  }
  function updateField(o) {
    for(const q of targets()) if(fieldContact(o,q,'jammed',q.hp && q.team!==o.owner.team && distance(q,o)<=o.radius &&
      feet(q)+(q.controlled?q.h:1.5)>o.y && feet(q)<o.y+interference.height)) q.kit.jammed=true;
  }
  function updatePerfume(o) {
    for(const q of roster) {
      if(q.team===o.owner.team && q.hero==='Amore') continue;
      const dy=o.y+centreHeight-clamp(o.y+centreHeight,feet(q),feet(q)+1.86-.44*q.duck);
      if(!q.hp || Math.hypot(distance(q,o),dy)>o.radius) o.inside.delete(q);
      else if(!o.inside.has(q)) {
        if(!reflected(q,'intoxicated')) q.kit.intoxicated=duration.intoxicated;
        o.inside.add(q);
      }
    }
  }
  function breakAlloy(p) {
    if(p.hero!=='Bastion' || !p.kit.armor) return;
    p.kit.armor=0;
    fx('alloyBreak',p,1);
    sound('alloyBreak',p);
  }
  // The player retains weapon control during the round break. Keep the
  // short hand gesture and its shield clock running without ticking devices.
  function tickHandActions(dt) {
    for(const p of roster) {
      advanceGesture(p,dt);
      if(p.hero==='Amore' && p.kit.calm) p.kit.calm=Math.max(0,p.kit.calm-dt);
      if(p.hero!=='Bastion' || !p.kit.armor) continue;
      if(!p.hp || p.kit.armor<=dt+1e-8) breakAlloy(p);
      else p.kit.armor-=dt;
    }
  }
  function tick(dt,buying) {
    for(const p of targets(true)) {
      if(!p.controlled) advanceGesture(p,dt);
      if(p.kit.shattered) {
        p.kit.shattered=false;fx('shatter',p,1);sound('ricochet',p);
      }
      // Keep storm attribution separate from Amoré's renewable nearsight.
      if(p.kit.stormSight) {
        p.kit.stormSight=Math.max(0,p.kit.stormSight-dt);
        if(!p.hp || p.kit.stormSight<1e-8) {
          p.kit.stormSight=0;
          p.kit.stormSource=null;
        }
      }
      p.kit.pressure=0;
      p.kit.quicksand=0;
      p.kit.jammed=false;
      if(p.kit.dash) advanceDash(p,arena,dt);
      if(!buying && p.hp && p.kind!=='camera') for(const o of objects) {
        if(o.kind==='quicksand' && !o.flying && o.age+dt+1e-8<sand.slowTime && fieldContact(o,p,'quicksand',inSand(p,o,ground)))
          p.kit.quicksand=Math.max(p.kit.quicksand,sand.slowTime-o.age-dt);
      }
      const ticking=!buying || p.kit.cooldown || p.kit.intoxicated;
      if(p.kit.armor && (!p.hp || (ticking && p.kit.armor<=dt+1e-8))) breakAlloy(p);
      if(ticking) tickKit(p,dt);
      const force=p.kit.push;
      if(force && p.hp) {
        if(!p.kit.channel) arena.move(p,force.x*dt,force.z*dt);
        force.multiplyScalar(Math.exp(-5*dt));
        if(force.length()<.05) p.kit.push=null;
      }
    }
    // Advance the storm before all flight solvers, independent of cast order.
    if(!buying) for(const o of objects) if(o.kind==='cyclone') {
      o.age+=dt;
      if(!o.fading && o.age+1e-8>=stormEnd-.4) {o.fading=true;sound('brFade',o);}
      if(o.age+1e-8>=stormEnd) remove(o);
    }
    light.advance(dt);
    if(!buying) warden.intercept(dt);
    coda.advance(dt);
    for(const o of [...objects]) {
      if(!objects.has(o)) continue;
      if(o.kind==='gateEnd') {o.disabled=o.main.disabled;continue;}
      // Refresh while watching so all exit paths (including forced exits) share the same delay.
      if(o.kind==='camera') o.cameraGrace=o.owner.remote===o ? setupRanges.camera.linger : Math.max(0,(o.cameraGrace||0)-dt);
      if(!buying && o.reserved) {o.owner.kit.placed[o.key]--;o.reserved=false;}
      if(o.kind==='cyclone' || o.kind==='interrupter') continue; // already advanced with the other waves
      if(setupSkills.has(o.kind) && o.owner.hp<=0) disableSetup(o);
      if(o.disabled===Infinity) continue;
      let elapsed=dt;
      if(o.disabled) {
        // Suppression silences a live interceptor but never extends its eight seconds.
        if(o.kind==='interceptor' && o.activateAt!=null) {
          o.age+=Math.min(dt,o.disabled);
          warden.tick(o,buying);
          if(!objects.has(o)) continue;
        }
        elapsed=Math.max(0,dt-o.disabled);
        o.disabled=o.disabled<=dt+1e-8?0:o.disabled-dt;
        if(o.disabled) continue;
      }
      // Devices may arm during setup. Reserved sensors only listen once the barrier drops.
      if(!buying || o.flying || o.perfume || setupSkills.has(o.kind)) o.age+=elapsed;
      if(codaKinds.has(o.kind)) {
        coda.tick(o);
        if(o.kind==='sensor' && !o.owner.hp) disableSetup(o);
        continue;
      }
      if(o.flying || o.fuse!==undefined) {
        o.pending+=dt;
        const airborne=o.flying;
        while((o.flying || o.fuse!==undefined) && o.pending+1e-10>=flightStep) {
          o.pending-=flightStep;
          if(o.fuse!==undefined) o.fuse-=flightStep;
          if(o.flying) moveProjectile(o,flightStep,buying);
          if(!objects.has(o)) break;
          if(fuseExpired(o)) {
            if(o.kind!=='scrambler') burst(o);
            else {
              o.kind='staticField';o.flying=false;o.age=0;
              // A final rebound can take the device off a ledge. Project the
              // field onto the supporting surface below its actual position.
              const support=wallHit(vec(o),v(0,-1,0),Math.max(0,o.y-ground(o.x,o.z)+.1));
              o.y=support?.horizontal?support.pos.y:ground(o.x,o.z);
              delete o.fuse;
              sound('staticOpen',o);
            }
            break;
          }
        }
        if(!objects.has(o)) continue;
        if(o.kind==='staticField') {
          updateField(o);
          continue;
        }
        if(airborne && !o.flying) {
          o.age=0;
          if(['grenade','pressure','magnet'].includes(o.kind))onAbility?.('burst',o);
          if(o.kind==='quicksand') {
            for(const q of targets()) if(q.hp && q.kind!=='camera' && fieldContact(o,q,'quicksand',inSand(q,o,ground))) q.kit.quicksand=sand.slowTime;
          }
          if(o.kind==='trap') {
            o.h=.15;o.box=boxFor(o);
            if(!o.owner.hp) disableSetup(o);
          }
          if(o.kind==='magnet'||o.kind==='disarm') {
            if(o.kind==='magnet') {
              o.normal=o.support?v(0,1,0):floorNormal(o.x,o.z);
              o.y=(o.support?.max.y??ground(o.x,o.z))+.025;
            }
            warden.land(o);
          } else if(o.kind==='pressure') {pressureField(o,targets(),arena,sound,alignDrone);sound('brSuction',o);}
          else if(o.kind!=='prism') sound('catch',o);
        }

        continue;
      }
      if(wardenKeys[o.kind]) {warden.tick(o,buying);continue;}
      if(buying) continue;
      const p=o.owner,t=o.age+1e-8;
      switch(o.kind) {
        case 'anchor':case 'optic':light.update(o);break;
        case 'atomizer':
          if(t>=1) scent.scan(o);
          break;
        case 'oilJet':scent.fly(o,dt);break;
        case 'wild':updateWild(o,dt,targets(),remove);break;
        case 'perfume':
          if(!o.trigger || t<perfumeDelay) break;
          o.kind='smoke';o.perfume=true;o.duration=perfumeDuration;o.inside=new Set();
          o.age=Math.max(0,o.age-perfumeDelay);
          sound('smokeDrop',o);
          updatePerfume(o);
          break;
        case 'staticField':
          if(t>=interference.duration) remove(o);
          else updateField(o);
          break;
        case 'surge':
          if(!p.hp || p.kit!==o.kit) {remove(o);break;}
          o.kit.channel=Math.max(0,surge.delay-o.age);
          if(t>=surge.delay) {
            for(const q of targets()) if(q.hp && inSurge(q,o)) {
              if(!reflected(q,'stun')) q.kit.stun=q.kit.stunDuration=surge.duration;
              if(!reflected(q,'deaf')) q.kit.deaf=q.kit.deafDuration=surge.duration;
              onAbility?.('beam',o,q);onAbility?.('control',o,q);
            }
            fx('surge',o);
            sound('surgeBurst',o);remove(o);
          }
          break;
        case 'sandwall':
          if(o.moving) {
            // Clamp travel, never the lifetime. The same cast clock runs after a manual stop.
            const travel=Math.min(sand.wallTravel,o.age*sand.wallSpeed);
            const delta=travel-o.traveled;
            const x=o.x+o.dir.x*delta,z=o.z+o.dir.z*delta;
            if(Math.abs(x)>layout.bounds[0] || Math.abs(z)>layout.bounds[1]) o.moving=false;
            else {
              o.x=x;o.z=z;o.y=ground(x,z);o.traveled=travel;
              if(travel>=sand.wallTravel) o.moving=false;
            }
          }
          if(t>=sand.wallTime) {o.expired=true;remove(o);}
          break;
        case 'pressure':
          pressureField(o,targets(),arena,sound,alignDrone);
          if(t>=1.16) remove(o);
          break;
        case 'quicksand':
          if(t>=sand.slowTime) remove(o);
          break;
        case 'sandstorm':
          if(t>=sand.stormTime) {o.expired=true;remove(o);break;}
          if(!o.warned && t>=sand.stormTime-sand.stormWarning) {
            o.warned=true;
            sound('stormWarning',o);
          }
          for(const q of targets()) {
            if(!q.hp) {o.inside.delete(q);continue;}
            const inside=distance(q,o)<=o.radius;
            if(inside===o.inside.has(q)) continue;
            if(inside) o.inside.add(q); else o.inside.delete(q);
            if(reflected(q,'nearsight')) continue;
            q.kit.nearsight=q.kit.nearsightDuration=sand.nearTime;
            q.kit.stormSight=sand.nearTime;
            q.kit.stormSource=q.team!==p.team?p:null;
          }
          break;
        case 'sandorb':
          if(t>=sand.cloudDelay) {
            o.kind='smoke';o.sand=true;o.duration=sand.cloudTime;
            o.age=Math.max(0,o.age-sand.cloudDelay);
            sound('smokeDrop',o);
          }
          break;
        case 'mistJet':
        case 'warp': {
          const mist=o.kind==='mistJet',speed=beams[o.kind].range*metre/beams[o.kind].travel;
          // Suture Q and Bruma Q have moving fronts. Unlike Scout X they
          // can be intercepted, even if the cyclone forms during flight.
          const front=o.start.clone().addScaledVector(o.dir,o.traveled);
          const stop=o.traveled+barrierDistance(front,o.dir);
          const to=Math.min(o.length,t*speed,stop);
          for(const q of targets()) {
            if(q===p || !q.hp || o.hit.has(q) || separated(front,q)) continue;
            const hit=q.controlled?hitsDevice(o,q.box,o.traveled,to):hitsAgent(o,q,o.traveled,to);
            if(!hit) continue;
            o.hit.add(q);onAbility?.('beam',o,q);
            if(mist) {
              if(!reflected(q,'nearsight')) {
                q.kit.mistSight=2.5;
                if(q.kit.nearsight<=2.5) q.kit.nearsight=q.kit.nearsightDuration=2.5;
                if(q.kit.deaf<=2.5) q.kit.deaf=q.kit.deafDuration=2.5;
              }
              continue;
            }
            const resisted=reflected(q,'suppressed');
            if(!resisted) q.kit.suppressed=duration.suppressed;
            if(q.controlled) continue;
            if(q.team!==p.team){reveal(q,1);onAbility?.('detect',o,q);onAbility?.('control',o,q);}
            if(resisted) continue;
            if(q.remote?.kind==='drone') remove(q.remote);
            q.remote=null;
          }
          o.traveled=to;
          if(to>=stop || to>=o.length) remove(o);
          break;
        }
        case 'rift':
          if(o.barrier) {
            if(t>=lifetimes.rift) remove(o);
          } else if(roster.some(q=>{
            if(!q.hp || q.team===p.team || feet(q)>=o.y+o.h || feet(q)+1.82<=o.y) return false;
            const dx=q.x-o.x,dz=q.z-o.z,c=Math.cos(o.yaw),s=Math.sin(o.yaw);
            return Math.abs(dx*c-dz*s)<o.w/2+.33 && Math.abs(dx*s+dz*c)<o.d/2+.33;
          })) raiseRift(o);
          break;
        case 'tether': {
          const q=o.target;
          if(!q.hp || (!o.from && t>=duration.tether)) {remove(o);break;}
          if(o.from) {
            o.progress+=dt*(q.kit.quicksand?sand.slowFactor:1);
            const u=MathUtils.smoothstep(o.progress,0,.32);
            q.x=MathUtils.lerp(o.from.x,o.x,u);q.z=MathUtils.lerp(o.from.z,o.z,u);
            if(u>=1) {
              if(!arena.clear(q.x,q.z) && arena.respectsBase?.(q,o.from.z)!==false) {q.x=o.from.x;q.z=o.from.z;}
              else if(distance(q,o.from)>.01)onAbility?.('moved',o,q);
              q.height=q.rise=0;remove(o);
            }
          }
          if(o.from) q.ground=ground(q.x,q.z);
          break;
        }
        case 'echo':
          if(o.fired) {
            if(t>=o.fired+.26) {
              remove(o);
              onFollowUp?.(p,'x-destroyed');
            }
          }
          else if(t>=1.5) {
            if(!o.active) {
              Object.assign(o,{active:true,w:.62,h:1.86,d:.62});
              o.box=boxFor(o);
            }
            scanEcho(o);
          }
          break;
        case 'drone': if(t>=droneTime || !p.hp) remove(o);break;
        case 'wall': if(t>=lifetimes.wall) remove(o);break;
        case 'smoke':
          if(o.cold && t<o.duration) coldBoundary(o,targets());
          if(o.perfume && t<o.duration) updatePerfume(o);
          if(t>=(o.duration??smokeDuration)) remove(o);
          else if(t>=(o.duration?o.duration-2:smokeWarningAt) && !o.warned) {
            o.warned=true;
            sound('smokeWarning',o);
          }
          break;
        case 'satchel': if(t>=satchelFuse) burst(o);break;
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
          if(t>=lifetimes.grenade) remove(o);
          break;
        case 'trap':
        case 'alarm': {
          const trap=o.kind==='trap';
          const trigger=setupRanges[o.kind].trigger*metre+1e-8;
          if(!o.trigger && t>=1.25 && roster.some(q=>q.hp && q.team!==p.team && (trap
            ? distance(q,o)<=trigger && Math.abs(feet(q)-o.y)<.25
            : Math.hypot(feet(q)-ground(o.x,o.z),distance(q,o))<=trigger))) {
            o.trigger=t+(trap?.5:2.5);onAbility?.('device',o);
            sound('beep',o);alert(p.team,trap?'Bẫy Ảnh đã kích hoạt':'Robot phát hiện địch',o);
          }
          if(t>=o.trigger) {
            if(trap) {
              let detected=false;
              for(const q of roster) if(q.hp && q.team!==p.team && distance(q,o)<=o.radius+1e-8) {
                reveal(q,duration.reveal);onAbility?.('detect',o,q);
                detected=true;
              }
              if(detected) onDetect?.(p,'e-detect');
            } else area(o,75,35,true);
            fx(trap?'pulse':'burst',o,o.radius);sound(trap?'confirm':'boom',o);remove(o);
          }
          break;
        }
        case 'lock':
          if(t>=lockDelay) {
            for(const q of targets()) if(q.hp && q.kind!=='camera' && q.team!==p.team && zoneState(o,q).inside && !reflected(q,'slow')) {q.kit.slow=duration.slow;onAbility?.('snare',o,q);}
            fx('pulse',o,o.radius);sound('boom',o);remove(o);
          }
          break;
        case 'laser':
          if(!p.hp || p.kit!==o.kit) {remove(o);break;}
          o.kit.channel=Math.max(0,beams.laser.delay-o.age);
          if(t>=beams.laser.delay) {
            for(const q of roster) if(q.hp && q!==p && hitsAgent(o,q)) {
              if(q.team!==p.team){reveal(q,duration.reveal);onAbility?.('detect',o,q);onAbility?.('beam',o,q);}
              damage(q,p,q.team===p.team?65:100,o.key);
            }
            for(const other of objects) if(other.box && hitsDevice(o,other.box)) hitObject(other,100,p.team);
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
    warden.sync();
    for(const q of targets()){
      q.kit.cyclone=q.hp?inCyclone(objects,q):0;
      q.kit.wildSight=friendlyWildSight(objects,q);
    }
  }
  function stopWall(p) {
    const wall=owned(p,'sandwall');
    if(!p.hp || p.kit.suppressed || p.kit.stun || !wall?.moving) return false;
    wall.moving=false;
    sound('catch',wall);
    return true;
  }
  return {ground,ceilingAt,wallHit,canIntercept:warden.canIntercept,gateProbe,dockProbe,predictThrow,screened,separated,barrierDistance,onDeath,onRespawn,breakAlloy,tickHandActions,listen:coda.listen,pings:coda.pings,blasts,objects,endRound,covered,stopWall,pull,tetherFor,preview,detectable,owned,blocked,intersect,hitObject,cast,rejectPlacement,remove,clear,tick,burst,drive,recallable};
}
