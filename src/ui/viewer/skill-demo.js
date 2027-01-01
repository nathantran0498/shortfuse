import * as T from '../../../vendor/three.module.min.js';
import {startKit,full} from '../../agents/agents.js';
import {createSkills,metre,radii,throwable,satchelReady} from '../../agents/skills.js';
import {reflected} from '../../agents/vitra/vitra.js';
import {createArena} from '../../maps/arena.js';
import {lensY} from '../../effects/remote-effects.js';
import {bodyEffects} from '../../effects/status-vfx.js';
import {faceEffects} from '../../effects/face-effects.js';
import {skillVisuals} from '../../effects/skill-view.js';
import {stormEnd} from '../../agents/bruma/bruma.js';
import {lockDelay,barrageDelay,barrageDuration} from '../../effects/zones.js';
import {floor,pillar,target,disposeSet} from './studio-set.js';

const v=(...a)=>new T.Vector3(...a),identity=new T.Quaternion(),S=T.MathUtils.smoothstep;
export const recallAt=1.05;
// Seconds to keep the camera on the result after release, including fuses,
// detection and return actions. Sustained fields need only a representative shot.
const lengths={
  alarm:5.8,lock:lockDelay+1.6,barrage:barrageDelay+barrageDuration+.6,atomizer:4.5,
  trap:4.4,perfume:4,drone:4.2,camera:4.2,optic:4.2,cocoon:8.4,cyclone:4.1,
  sandwall:4,armor:6.7,haste:3.4,boost:3,anchor:2.7,dash:2.3,jump:2.65,
  wild:5.4,grenade:5.9,interrupter:3.8,sensor:4.1,aftershock:3.4
};
export const shotLength=kind=>lengths[kind]??3.35;
const mapped=['coldSmoke','smoke','barrage'];
const mounted=['rift','camera','atomizer','sensor'];
const lanes=['mistJet','warp','surge','laser','aftershock'];
const wide=['lock','optic','wild','sandstorm','cyclone'];
const solo=['armor','jump','dash','boost','haste','calm','reflect','tether','anchor'];
function actor(hero,slot=0,x=0,z=0) {
  const p={hero,slot,team:slot?1:0,hp:100,x,z,height:0,rise:0,duck:0,ground:0,lookYaw:slot?Math.PI:0,lookPitch:0};
  startKit(p,true,true);
  Object.assign(p.kit,{Q:1,C:1,X:full(p),wait:0});
  return p;
}

function marks(kind,z) {
  if(solo.includes(kind)||kind==='interrupter'||kind==='footdisc') return [];
  if(kind==='surge'||kind==='aftershock') return [[-2,-6],[2,-10],[-1,-14]];
  if(lanes.includes(kind)) return [[-.42,-4],[.66,-8]];
  if(wide.includes(kind)) return [[-3,-4],[5,-6],[-7,-8],[9,3]];
  if(kind==='rift') return [[-3,-3.2]];
  if(kind==='camera'||kind==='atomizer'||kind==='sensor') return [[2,-1.8]];
  if(kind==='trap'||kind==='alarm') return [[4,z],[-1.4,z-1.1]];
  if(kind==='cocoon') return [[0,-6.7],[-2,-7.9],[2.1,-8.1]];
  if(kind==='drone') return [[1,-8.5]];
  if(kind==='wall'||kind==='sandwall') return [[-1.5,-8],[1.5,-10]];
  if(kind==='flash'||kind==='prism') return [[-1,z-2.6],[1.55,z-2.45]];
  if(kind==='coldSmoke'||kind==='smoke'||kind==='perfume'||kind==='sandorb') return [[4,z],[-1,z-3.8]];
  return [[-1.2,z-.84],[1.53,z+.4]];
}

// One disposable practice lane per take. No inventory, AI or live player state
// enters this world. Actors provide inputs, the match solver decides the result.
export function skillDemo(scene,action,first,rig) {
  const {hero,kind,key,perform}=action;
  const root=new T.Group(),set=new T.Group(),fx=new T.Group(),status=new T.Group();
  scene.add(root);root.add(set,fx,status);floor(set);
  const player=actor(hero),roster=[player];
  const layout={bounds:[40,40],walls:[],spawns:[]};
  const panel=(x,z,w,d,h)=>{
    layout.walls.push([x,z,w,d,h]);
    pillar(set,x,z,w,h,d);
  };
  if(perform) {
    if(mounted.includes(kind)) panel(0,-5.8,2.55,.45,2.58);
    if(['warp','laser','aftershock'].includes(kind)) panel(0,-5.66,2.67,.38,2.2);
    if(kind==='dash'||kind==='haste') for(const z of [-2,-6,-10]) panel(-1.55,z,.44,.44,1.28);
    if(kind==='jump') panel(1.4,0,1.12,1.1,2.05);
  }
  const arena=createArena(layout,roster);
  const walls=arena.boxes.map(b=>new T.Box3(v(b.left,0,b.near),v(b.right,b.height,b.far)));
  const visuals=skillVisuals(fx,player,arena,{socket:()=>{
    const core=rig?.getObjectByName(first?'CocoonCore':'Suture_X');
    if(core) return fx.worldToLocal(core.getWorldPosition(v()));
  }});
  const faces=faceEffects(status),bodies=bodyEffects(status);
  const report=(_,name)=>{action.reply??=name;};
  const skills=createSkills({roster,arena,layout,walls,fx:visuals.effect,
    alert(){},sound(name){if(hero!=='Bruma')action.sounds.push(name);},
    damage(p){p.hit=.3;},onDetect:report,onFollowUp:report,
    onPing(mark){roster[mark.slot].hit=1;}
  });
  skills.equipCue(player,kind);
  const pitch=kind==='interrupter'?-.46:throwable(kind)?-Math.atan2(1.53,kind==='trap'?4.4:5.6):0;
  const thrown=perform && (throwable(kind)||kind==='interrupter')?skills.predictThrow(player,kind,0,pitch):null;
  const at=v(0,0,mapped.includes(kind)?-8:mounted.includes(kind)?-5.5:kind==='wall'?-5:
    kind==='lock'?-6:kind==='alarm'?-6.5*metre:kind==='perfume'?-7*metre:thrown?.z??0);
  const targets=perform?marks(kind,at.z).map(([x,z],i)=>{
    const p=actor('Miro',i+1,x,z);
    p.draw=target(set);p.model={scene:p.draw.root};
    roster.push(p);
    return p;
  }):[];
  // The EMP needs a working piece of enemy electronics, not an enemy body.
  if(perform && kind==='interrupter') {
    const enemy=actor('Miro',1,1.1,at.z+3.5);
    skills.cast(enemy,'Q',0,-Math.atan2(1.63,3.5));
  }
  let started=false,tool,feed,previous=0;
  const camera=new T.PerspectiveCamera();
  function simulate(t,dt) {
    const q=targets[0];
    const once=threshold=>previous<threshold && t>=threshold;
    if(kind==='drone' && tool && t<2.7) skills.drive(tool,dt,.15*Math.sin(t*4),-.31);
    if(kind==='camera' && once(.55)) player.remote=tool;
    if(kind==='satchel' && skills.objects.has(tool) && satchelReady(tool) && t>=1.28) skills.burst(tool);
    if(kind==='perfume' && once(.94)) skills.cast(player,key,0,0);
    if(kind==='reflect' && once(1.64)) reflected(player,'stun');
    if(kind==='sensor' && once(2.2)) skills.listen('step',q);
    if(kind==='anchor' && once(recallAt)) {skills.cast(player,key,0,0);report(player,'e-recast');}
    if(kind==='tether' && once(1.78)) skills.pull(player);
    if(kind==='rift') q.x=-3+2.84*S(t,.4,1.72);
    if(kind==='alarm'||kind==='trap') q.x=4-3.8*S(t,.88,2.1);
    if(kind==='camera'||kind==='sensor') q.x=2-3.75*S(t,.6,3.2);
    if(kind==='coldSmoke') q.x=4-8*S(t,.2,2.95);
    if(kind==='sandstorm') q.x=-3-9*S(t,1,2.75);
    if(kind==='cyclone') {
      // Show formation and dissipation in real time, skipping the quiet middle.
      action.weatherAge=t<=1.5?t:t<3?1.5+(t-1.5)*10.4:17.1+t-3;
      tool.age=Math.min(stormEnd,action.weatherAge)-dt;
    }
    if(kind==='haste') player.z=-12*S(t,.38,2.92);
    if(kind==='anchor' && t<recallAt) player.x=2.42*S(t,.24,.98);
    if(kind==='tether' && t<1.78) player.x=-3.7*S(t,.25,1.47);
    if(kind==='jump') {
      const f=T.MathUtils.clamp((t-.33)/1.16,0,1);
      player.height=3*metre*4*f*(1-f);
    }
    skills.tick(dt,false);
    previous=t;
  }

  function update(dt) {
    const t=action.time;
    if(t>=0 && !started) {
      const aim=mapped.includes(kind)?at:kind==='tether'?player:undefined;
      started=skills.cast(player,key,0,pitch,false,aim);
      tool=[...skills.objects].find(o=>o.owner===player);
      if(!started) throw Error('Invalid studio cast '+hero+' '+key);
    }
    if(started) {
      if(hero==='Bruma' && kind!=='cyclone')action.weatherAge=t;
      while(t-previous>1e-7) {
        const delta=Math.min(t-previous,1/60);
        simulate(previous+delta,delta);
      }
    }
    for(const p of targets) {
      const k=p.kit;
      p.hit=Math.max(0,(p.hit||0)-dt);
      const hit=p.hit||k.cocoon||k.slow||k.stun||k.reveal||k.nearsight||k.suppressed||k.flash||k.chill||k.weak||k.quicksand||k.jammed||k.pressure;
      p.draw(p.x,p.z,hit,action.age);
    }
    if(!first)return;
    feed=t>.87 && t<3.04?player.remote:null;
    if(feed) {
      const scan=feed.kind==='camera';
      root.rotation.set(scan?.13:-.11,scan?Math.PI+.24*Math.sin(2*t):.07,0);
      root.position.set(-feed.x,-lensY(feed),-feed.z).applyQuaternion(root.quaternion);
    } else {
      const angle=kind==='cocoon'?.058:kind==='drone'?.32:kind==='trap'||kind==='alarm'?.28:kind==='jump'?.42:solo.includes(kind)?.14:.175;
      const returnShot=kind==='anchor'||kind==='tether';
      // Look back towards the mark as the operator moves away from it.
      const back=returnShot?Math.min(1,Math.abs(player.x)/2.1):0;
      const tilt=.43;
      root.rotation.set(angle*S(t,-.12,.46)+tilt*back,-Math.sign(player.x)*1.47*back,0);
      root.position.set(-player.x,-1.63-player.height,-player.z).applyQuaternion(root.quaternion);
    }
  }

  function place(lift) {
    lift.position.set(player.x,player.height,player.z);
    if(feed)lift.position.applyQuaternion(root.quaternion).add(root.position);
    lift.quaternion.copy(feed?root.quaternion:identity);
  }

  // Start on the grip. Move the lens to the landing point or the centre of
  // the actual swept volume, then give the targets time to show the result.
  function follow(view,focus) {
    const t=action.time;
    if(first || !perform || t<-.26) return;
    const aim=at.clone(),eye=v(4.85,4.8,6.1);
    let travel=S(t,-.18,.66);
    aim.y=.8;
    if(solo.includes(kind)) {
      aim.set(player.x,1+player.height*.64,player.z);
      eye.set(1.9,1.1,-3.1);
      if(kind==='jump') eye.set(4,1.9,-6);
      if(kind==='haste'||kind==='dash') {
        aim.z=kind==='dash'?-3.8:player.z;
        eye.set(kind==='dash'?9.5:5.2,2.2,-2.8);
        if(kind==='dash') travel=1;
      }
      if(kind==='tether'||kind==='anchor') {
        aim.x=kind==='tether'?-1.85:1.2;
        eye.set(1.6,2.1,-5.8);
      }
      if(['armor','boost','calm','reflect'].includes(kind))return;
    } else if(lanes.includes(kind)) {
      const long=kind==='laser'||kind==='surge'||kind==='aftershock';
      aim.set(0,1,long?-9:-5.6);
      eye.set(long?18:9,long?13:5,long?20:10);
      if(kind==='mistJet'||kind==='warp') travel=S(t,-.26,.22);
    } else if(wide.includes(kind)) {
      const delay=kind==='optic'?1.35:kind==='lock'?1.75:.18;
      const sweep=S(t,delay,delay+(kind==='optic'?.86:1.45));
      const radius=radii[kind]*metre;
      const storm=kind==='cyclone';
      const offset=storm?v(1.92,3.28,2.68):v(1.46,2.76,1.92);
      eye.set(2.8,1.36,3.4).lerp(offset.multiplyScalar(radius),sweep);
      aim.y=1.1+sweep*(storm?8.8:1.8);
    } else if(mounted.includes(kind)) {
      aim.y=1.33;
      eye.set(1.65,.66,2.8);
      const pan=S(t,.6,1.45);
      aim.z+=pan*1.85;eye.lerp(v(5.2,2.67,3.85),pan);
    } else if(kind==='drone'||kind==='footdisc') {
      aim.set(tool?.x||0,.38,(tool?.z||-1)-.58);
      eye.set(2.24,1.26,3.12);
    } else if(kind==='cocoon') {
      travel=S(t,-.48,.17);
      const zoom=S(t,.22,1.44);
      aim.set(0,1.25,-3.3-3.4*zoom);
      eye.set(-8.4,1.74,4.2).lerp(v(3.45*Math.sin(.44*t),1.04,5.25),zoom);
    } else if(kind==='wall'||kind==='sandwall') {
      aim.z=tool?.z??-1;aim.y=1.22;eye.set(6.8,4.72,10);
    } else {
      if(thrown && tool?.flying)aim.set(tool.x,Math.max(.4,tool.y),tool.z);
      const size=kind==='interrupter'?7.5:radii[kind]||3;
      const spread=S(t,(thrown?.time??.4)-.2,(thrown?.time??.4)+.32);
      eye.set(2.15,1.23,2.33).lerp(v(1.54,2.58,2.43).multiplyScalar(size),spread);
      if(kind==='trap'||kind==='alarm') eye.lerp(v(2.4,2.3,3.4),1-S(t,1.35,2.07));
    }
    eye.multiplyScalar(Math.max(1,1.17/view.aspect));
    view.position.lerp(eye.add(aim),travel);
    view.position.x+=Math.sin(travel*Math.PI)*2.2;
    view.lookAt(aim.lerp(focus,1-travel));
  }
  function draw(view,dt) {
    if(!started)return;
    camera.position.copy(view.position);
    camera.quaternion.copy(view.quaternion);
    if(first) {
      root.worldToLocal(camera.position);
      camera.quaternion.premultiply(root.quaternion.clone().invert());
    }
    visuals.update(skills,player,camera,dt,feed);
    if(typeof document!=='undefined') {
      bodies(targets,player,camera,dt,skills,false);
      faces(targets,player,camera,dt,skills,false);
    }
  }
  function dispose(){
    visuals.clear();skills.clear();
    root.removeFromParent();disposeSet(set);
    const maps=new Set();
    status.traverse(o=>{if(o.material?.map) maps.add(o.material.map);});
    disposeSet(status);
    for(const map of maps)map.dispose();
  }
  return {update,place,follow,draw,dispose,player,get feed(){return feed;}};
}
