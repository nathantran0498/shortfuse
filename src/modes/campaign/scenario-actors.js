import {trimEnemies,rigCounts} from './phase-assets.js';
import {cardEffects} from './scenario-card-effects.js';
import {infectedEffects} from './infected-effects.js';
import {infectedMotion} from './infected-motion.js';
import {concealed} from './scenario-hunters.js';
import * as T from 'three';
import {demolitionModel} from './scenario-grenade.js';
import {hiveSkin} from './scenario-hive-view.js';
import {hunterSkin,chargePaths} from './scenario-hunter-view.js';
import {types} from './scenario-stages.js';
import {cloneRig,createScout} from '../../agents/scout.js';
import {dress} from '../../agents/uniforms.js';
import {bindArsenal} from '../../weapons/armory-models.js';
import {localTravel} from '../../agents/locomotion.js';
import {adaptSkinning} from '../../core/game-assets.js';
import {createSparks} from '../../core/reactions.js';
import {holdDevice} from '../../effects/skill-view.js';
import {distance} from '../../maps/arena.js';

function enemy(asset,legacy,type,game){
  const root=cloneRig(asset.scene);
  // pose() updates all joints for traces and effects. The world root is
  // fixed, so the render traversal can reuse those same matrices.
  root.matrixWorldAutoUpdate=false;
  if(legacy)root.traverse(adaptSkinning);
  const nodes={};
  root.traverse(o=>{
    if(o.isBone)nodes[o.name]=o;
    if(o.isSkinnedMesh){
      // Outbreak bodies are rooted at the feet. Leave room for the full
      // attack and fall, including bosses. Keep posing bones for hits even
      // when the skinned surface is outside the camera frustum.
      o.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),types[type].boss?6:3.5);
      o.frustumCulled=true;
    }
  });
  const skin=type==='hive'?hiveSkin(root,nodes):types[type].cloak?hunterSkin(root,type==='alpha'):null;
  return {root,nodes,skin,...infectedMotion(root,nodes,asset,type,game)};
}
// Hit capsules follow the animated joints, including the Runner's airborne pose.
const A=new T.Vector3(),B=new T.Vector3(),P=new T.Vector3(),D=new T.Vector3(),sphere=new T.Sphere();
function target(ray,z,nodes,extra,limit){
  const factor=({hive:1.92,alpha:1.39,leap:.94,brute:1.5,butcher:1.39,runner:.90,screamer:.93,bloater:1.13})[z.type]||1;
  let nearest=limit,zone,limb=0;
  function segment(from,to,r,part){
    A.setFromMatrixPosition(nodes[from].matrixWorld);B.setFromMatrixPosition(nodes[to].matrixWorld);
    const r2=(r*factor+extra)**2;
    const d2=ray.distanceSqToSegment(A,B,P);
    if(d2>r2)return;
    const t=Math.max(.01,ray.origin.distanceTo(P)-Math.sqrt(r2-d2));
    if(t<nearest){nearest=t;zone=part;limb=from.startsWith('L_')?1:from.startsWith('R_')?-1:0;}
  }
  const head=nodes.Head;
  sphere.center.setFromMatrixPosition(head.matrixWorld);
  sphere.center.y+=.055*factor;sphere.radius=.164*factor+extra;
  if(ray.intersectSphere(sphere,P)){
    const dist=P.distanceTo(ray.origin);
    if(dist<nearest){zone='head';nearest=dist;}
  }
  if(nodes.core){
    sphere.center.setFromMatrixPosition(nodes.core.matrixWorld);
    sphere.radius=.23+extra;
    if(ray.intersectSphere(sphere,P)&&P.distanceTo(ray.origin)<nearest){
      zone='core';nearest=P.distanceTo(ray.origin);
    }
    segment('L_Upperarm','R_Upperarm',.19,'body');
  }
  segment('Spine02','Pelvis',z.type==='bloater'?.34:nodes.core?.285:.226,'body');
  for(const side of ['L_','R_']){
    segment(side+'Thigh',side+'Calf',.124,'legs');
    segment(side+'Calf',side+'Foot',.098,'legs');
    segment(side+'Upperarm',side+'Forearm',.101,'body');
    segment(side+'Forearm',side+'Hand',.09,'body');
  }
  return zone?{zone,d:nearest,z,side:limb}:null;
}
export function actors(scene,game,assets,library,audio,legacy){
  const sparks=createSparks(scene),live=new Map(),idle=new Map();
  const walls=()=>[
    ...game.arena.boxes.map(b=>new T.Box3(new T.Vector3(b.left,0,b.near),new T.Vector3(b.right,b.height,b.far))),
    ...(game.layout.overhangs||[]).map(([x,z,w,d,top,bottom])=>
      new T.Box3(new T.Vector3(x-w/2,bottom,z-d/2),new T.Vector3(x+w/2,top,z+d/2)))
  ];
  let bounds=walls();
  const fx=new T.Group();scene.add(fx);
  const cards=cardEffects(fx,game,audio),lastImpact=new WeakMap();
  const updateCharges=chargePaths(fx),effects=infectedEffects(fx,game);
  for(const p of game.bots){
    const model=p.model=createScout(assets.WeaponDriver);
    p.motion=model.motion;scene.add(model.scene);
    dress(model.scene,assets[p.hero],p.hero);
    p.pose=holdDevice(model.scene);p.grenadeModel=demolitionModel();
    bindArsenal(p,library,model.scene);audio.bind(p.motion,p);
  }
  function makeEnemy(type){
    return enemy(assets[types[type].model||type],legacy,type,game);
  }
  let compiled=false;
  async function prepare(compile){
    const counts=rigCounts(game.wavePlan);
    let slice=performance.now();
    for(const [type,count] of counts){
      if(!idle.has(type))idle.set(type,[]);
      const pool=idle.get(type);
      if(!pool.length)compiled=false;
      while(pool.length<count){
        pool.push(makeEnemy(type));
        if(performance.now()-slice>6){
          await new Promise(resolve=>setTimeout(resolve,0));
          slice=performance.now();
        }
      }
    }
    if(compiled)return;
    // A hidden preview can compile but never uploads its vertex buffers.
    // Exercise the first idle pose and one scissored draw per enemy type.
    const previews=new T.Group(),culled=[];
    for(const type of counts.keys()){
      const actor=idle.get(type).at(-1);
      actor.reset({id:0,life:0,hp:1,kit:{},x:0,z:0,height:0,yaw:0});
      previews.add(actor.root);
    }
    previews.traverse(o=>{
      if(o.isMesh&&o.frustumCulled){o.frustumCulled=false;culled.push(o);}
    });
    scene.add(previews);
    try {await compile();compiled=true;}
    finally {
      for(const o of culled)o.frustumCulled=true;
      previews.removeFromParent();previews.clear();
    }
  }
  function release(z){
    const entry=live.get(z);if(!entry)return;
    entry.root.removeFromParent();live.delete(z);
    idle.get(z.type).push(entry);
  }
  function receive(kind,p,who,zone){
    effects.receive(kind,p,who);
    cards.receive(kind,p,zone);
    if(kind==='spawn'){
      if(!idle.has(p.type))idle.set(p.type,[]);
      const actor=idle.get(p.type).pop()||makeEnemy(p.type);
      actor.reset(p);live.set(p,actor);scene.add(actor.root);
    }else if(kind==='travel'){
      bounds=walls();
    }else if(kind==='remove')release(p);
    else if(kind==='end'){
      for(const z of live.keys())release(z);
      fx.visible=false;sparks.clear();
    }else if(kind==='start'){
      bounds=walls();
      for(const b of game.bots){
        b.model.reaction.reset();b.motion.reset();b.motion.equip(1,true);
        b.lastX=b.x;b.lastZ=b.z;
      }
      fx.visible=true;
    }else if(kind==='weapon'||kind==='slash'){
      p.motion.equip(p.botSlot,true);
      if(kind==='slash')p.motion.play('Slash');
    }else if(kind==='shot'){
      if(p.motion.slot!==p.botSlot)p.motion.equip(p.botSlot,true);
      p.motion.play(p.botSlot===2?'Fire':'AKFire');
    }else if(kind==='reload')p.motion.play('AKReload');
    else if(kind==='save'&&p.slot){p.model.reaction.reset();p.motion.equip(1,true);}
    else if(kind==='hurt'&&p.slot)p.model.reaction.play('HitBody',p.hp?null:'Back');
    else if(kind==='hit'&&(zone==='card'||who?.slot)){
      const bone=live.get(p)?.nodes[zone==='head'?'Head':zone==='legs'?(p.wound?.side<0?'R_Calf':'L_Calf'):'Spine02'];
      if(bone){
        P.setFromMatrixPosition(bone.matrixWorld);
        if(zone==='card'){
          if(game.time-(lastImpact.get(p)??-1)<.1)return;
          lastImpact.set(p,game.time);
          sparks.burst(P,'body',p.yaw,1.15);
        }
        else sparks.burst(P,zone,p.yaw,.56);
      }
    }
  }
  function update(dt,eye=game.me){
    sparks.update(dt);updateCharges(game.mobs);
    for(const p of game.bots){
      const m=p.model,root=m.scene;
      root.position.set(p.x,p.height,p.z);root.rotation.y=p.yaw+Math.PI;
      if(p.hp){
        const dx=p.x-p.lastX,dz=p.z-p.lastZ;
        const saving=game.party.some(q=>q.reviver===p);
        const member=game.station?.boarding?.passengers.get(p);
        p.duck=T.MathUtils.damp(p.duck,member?.settled?member.mark.duck:saving?1:0,14,dt);
        // Combat advances weapons on simulation substeps. While boarding
        // the train, let the last pose settle on the animation clock.
        m.update(dt,Math.hypot(dx,dz)/Math.max(.001,dt),p.duck,!game.station?.boarding,localTravel(dx,dz,root.rotation.y));
        p.lastX=p.x;p.lastZ=p.z;
      }
      if(p.action&&!p.action.gesture.lowering){
        p.pose(p.action.kind,p.team,0,p.action.gesture.sample(),p.action.launch?p.grenadeModel:null);
      }
      m.reaction.update(dt);
      root.userData.deform.pose(dt,p.motion,p.duck);
    }
    for(const [z,actor] of live){
      actor.pose(z,dt);actor.skin?.(z,eye.remote||eye);
    }
    effects.update(dt,live);cards.update(eye);
  }
  function trace(ray,reach=75,knife=false,waterShot){
    let best=reach,hit;
    for(const b of bounds)if(ray.intersectBox(b,D))best=Math.min(best,D.distanceTo(ray.origin));
    for(const [z,actor] of live){
      if(!z.hp||concealed(z)||distance(ray.origin,z)>best+2)continue;
      const check=target(ray,z,actor.nodes,knife?.24:0,best);
      if(check){
        const point=ray.at(check.d,D);
        if(!game.arena.open(ray.origin,z,0,ray.origin.y,point.y))continue;
        hit=check;best=check.d;
      }
    }
    if(!knife&&game.uv?.active){
      const targets=game.nest?.lock?[game.nest.lock]:game.garden?.needsLight?game.garden.flowers:[];
      // The static bounds above predate Bastion panels and other temporary cover.
      const obstacle=targets.length&&game.skills.wallHit(ray.origin,ray.direction,best);
      if(obstacle){best=Math.min(best,ray.origin.distanceTo(obstacle.pos));hit=undefined;}
      for(const bloom of targets)if(bloom.hp){
        sphere.center.set(bloom.x,bloom.y,bloom.z);sphere.radius=bloom.radius;
        if(!ray.intersectSphere(sphere,D))continue;
        const d=D.distanceTo(ray.origin);
        if(d<best){hit={bloom,d};best=d;}
      }
    }
    if(hit||best<reach)sparks.burst(ray.at(best,D),hit?.bloom?'core':hit?.zone||'body',Math.atan2(-ray.direction.x,-ray.direction.z),hit?1:.45);
    else if(!knife)waterShot?.(ray,reach,game.time);
    return hit;
  }
  return {receive,update,trace,prepare,trim:keep=>trimEnemies(assets,idle,keep,keep&&rigCounts(game.wavePlan))};
}
