import * as T from 'three';
import {demolitionModel} from './scenario-grenade.js';
import {hiveSkin} from './scenario-hive-view.js';
import {hunterSkin,chargePaths} from './scenario-hunter-view.js';
import {attacks,types} from './scenario-stages.js';
import {cloneRig,createScout} from '../../agents/scout.js';
import {dress} from '../../agents/uniforms.js';
import {bindArsenal} from '../../weapons/armory-models.js';
import {localTravel} from '../../agents/locomotion.js';
import {adaptSkinning} from '../../core/game-assets.js';
import {createSparks} from '../../core/reactions.js';
import {holdDevice} from '../../effects/skill-view.js';
import {distance} from '../../maps/arena.js';

function enemy(asset,legacy,type){
  const root=cloneRig(asset.scene),mixer=new T.AnimationMixer(root),actions={};
  if(legacy)root.traverse(adaptSkinning);
  const nodes={};root.traverse(o=>{if(o.isBone)nodes[o.name]=o;});
  for(const c of asset.animations){
    const a=actions[c.name]=mixer.clipAction(c);
    if(!['Idle','Walk','Run'].includes(c.name)){
      a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;
    }
  }
  const skin=type==='hive'?hiveSkin(root,nodes):types[type].cloak?hunterSkin(root,type==='alpha'):null;
  let current;
  function play(name,fade=.1,offset=0){
    const a=actions[name];if(current===a)return;
    if(current)current.fadeOut(fade);
    a.reset();a.time=offset;a.play();if(current)a.fadeIn(fade);
    current=a;
  }
  function reset(z){
    mixer.stopAllAction();current=null;play('Run',0,z.id*.19%actions.Run.getClip().duration);
    pose(z,0);
  }
  function pose(z,dt){
    const state=!z.hp?'Death':z.kit.stun||z.kit.flash||z.kit.disarmed?'Hit':z.action?.name||(z.flinch>1.05?'Hit':z.travel>.0001?'Run':'Idle');
    play(state,state==='Death'?.08:.11);
    if(state==='Run')current.timeScale=Math.max(.3,z.speed*(z.rage?1.45:z.enraged?1.2:1)/asset.userData.speed);
    if(z.action&&z.hp)current.time=z.action.age;
    // Match the attack pose to the simulation clock, including low frame rates.
    if(z.action&&z.hp)current.paused=true;
    mixer.update(dt);
    root.position.set(z.x,z.hp?z.height:Math.min(0,z.dead-.29)*5,z.z);
    root.rotation.y=z.yaw;root.updateMatrixWorld(true);
  }
  return {root,nodes,reset,pose,skin};
}
// Hit capsules follow the animated joints, including the Runner's airborne pose.
const A=new T.Vector3(),B=new T.Vector3(),P=new T.Vector3(),D=new T.Vector3(),sphere=new T.Sphere();
function target(ray,z,nodes,extra,limit){
  const factor=({hive:1.92,alpha:1.39,leap:.94,brute:1.5,butcher:1.39,runner:.90,screamer:.93,bloater:1.13})[z.type]||1;
  let nearest=limit,zone;
  function segment(from,to,r,part){
    A.setFromMatrixPosition(nodes[from].matrixWorld);B.setFromMatrixPosition(nodes[to].matrixWorld);
    const r2=(r*factor+extra)**2;
    const d2=ray.distanceSqToSegment(A,B,P);
    if(d2>r2)return;
    const t=Math.max(.01,ray.origin.distanceTo(P)-Math.sqrt(r2-d2));
    if(t<nearest){nearest=t;zone=part;}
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
  return zone?{zone,d:nearest,z}:null;
}
export function actors(scene,game,assets,library,audio,legacy){
  const sparks=createSparks(scene),live=new Map(),idle=new Map();
  const walls=()=>[
    ...game.arena.boxes.map(b=>new T.Box3(new T.Vector3(b.left,0,b.near),new T.Vector3(b.right,b.height,b.far))),
    ...(game.stage.layout.overhangs||[]).map(([x,z,w,d,top,bottom])=>
      new T.Box3(new T.Vector3(x-w/2,bottom,z-d/2),new T.Vector3(x+w/2,top,z+d/2)))
  ];
  let bounds=walls();
  const half=attacks.Cleave.halfAngle;
  const fan=new T.CircleGeometry(1,42,-Math.PI/2-half,2*half);
  const edge=new T.RingGeometry(.947,1,42,1,-Math.PI/2-half,2*half);
  const warnings=[],ring=new T.RingGeometry(.94,1,56),circle=new T.CircleGeometry(1,56);
  const blob=new T.SphereGeometry(.145,9,7);
  const fx=new T.Group();scene.add(fx);
  const updateCharges=chargePaths(fx);
  function warning(i,x,z,r,c,strength,fraction=0,yaw=null){
    if(!warnings[i]){
      const group=new T.Group();
      const shape=g=>new T.Mesh(g,new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}));
      const rim=shape(ring),base=shape(circle),ball=shape(blob),front=shape(ring);
      rim.rotation.x=base.rotation.x=-Math.PI/2;rim.position.y=.008;
      front.rotation.x=-Math.PI/2;front.position.y=.013;
      group.add(base,rim,front);fx.add(group,ball);
      warnings.push({group,base,rim,ball,front});
    }
    const {group,rim,ball,base,front}=warnings[i];
    group.visible=true;group.position.set(x,.018,z);group.scale.setScalar(r);
    group.rotation.y=yaw??0;
    base.geometry=yaw===null?circle:fan;
    front.geometry=rim.geometry=yaw===null?ring:edge;
    front.visible=fraction>0;
    front.scale.setScalar(Math.min(fraction,1));front.material.color.set(c);
    front.material.opacity=.85;
    rim.material.color.set(c);base.material.color.set(c);ball.material.color.set(c);
    base.material.opacity=strength;rim.material.opacity=.91;ball.visible=false;
    return ball;
  }
  // Keep the effect pool bounded by simultaneous attacks. Audio ripples follow
  // the animated jaw, while poison and blade impacts stay in world space.
  const pulses=[],arc=new T.RingGeometry(.9,1,32,1,-Math.PI/2-half,2*half);
  function burst(i,z,actor,a,spec){
    if(!pulses[i]){
      const root=new T.Group();fx.add(root);
      for(let j=0;j<3;j++)root.add(new T.Mesh(ring,new T.MeshBasicMaterial({
        color:0xffffff,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})));
      const points=new T.BufferGeometry();
      points.setAttribute('position',new T.BufferAttribute(new Float32Array(48*3),3));
      const spray=new T.Points(points,new T.PointsMaterial({size:.064,transparent:true,depthWrite:false,color:0xeaff7b}));
      spray.frustumCulled=false;root.add(spray);
      pulses.push({root,spray});
    }
    const {root,spray}=pulses[i],delay=a.age-a.impact;
    const voice=a.name==='Shriek'||a.name==='Roar',chop=a.name==='Cleave';
    root.visible=true;
    if(voice)root.position.setFromMatrixPosition(actor.nodes.Head.matrixWorld);
    else root.position.set(z.x,0,z.z);
    root.rotation.y=z.yaw;
    for(let j=0;j<3;j++){
      const m=root.children[j];
      const t=voice?(delay+.56-j*.18)/.79:(delay+.09-j*.057)/.35;
      m.visible=t>0&&t<1;
      if(!m.visible)continue;
      m.geometry=chop?arc:ring;
      m.material.color.set(spec.color);m.material.opacity=(1-t)*.82;
      m.scale.setScalar(.08+t*(voice?1.9:spec.radius-.08));
      m.rotation.x=voice?0:-Math.PI/2;
      m.position.set(0,voice?0:chop?.25+j*.13:.08+j*.13,voice?.27+t*2:0);
    }
    spray.visible=a.name==='Rupture'&&delay>=0;
    if(!spray.visible)return;
    const v=spray.geometry.attributes.position;
    spray.material.opacity=1-delay/.72;
    for(let j=0;j<v.count;j++){
      const r=Math.min(spec.radius,delay*(4+j%9));
      v.setXYZ(j,Math.cos(j*2.4)*r,.83+delay*(j%7*.65-1)-5*delay**2,Math.sin(j*2.4)*r);
    }
    v.needsUpdate=true;
  }
  for(const p of game.bots){
    const model=p.model=createScout(assets.WeaponDriver);
    p.motion=model.motion;scene.add(model.scene);
    dress(model.scene,assets[p.hero],p.hero);
    p.pose=holdDevice(model.scene);p.grenadeModel=demolitionModel();
    bindArsenal(p,library,model.scene);audio.bind(p.motion,p);
  }
  function release(z){
    const entry=live.get(z);if(!entry)return;
    entry.root.removeFromParent();live.delete(z);
    idle.get(z.type).push(entry);
  }
  function receive(kind,p,who){
    if(kind==='spawn'){
      if(!idle.has(p.type))idle.set(p.type,[]);
      const actor=idle.get(p.type).pop()||enemy(assets[types[p.type].model||p.type],legacy,p.type);
      actor.reset(p);live.set(p,actor);scene.add(actor.root);
    }else if(kind==='travel'){
      bounds=walls();
      // The next map has a different pool of enemies.
      for(const [id,pool] of idle)if(!game.stage.enemies.includes(id)){
        for(const actor of pool)actor.root.traverse(o=>o.skeleton?.dispose());
        idle.delete(id);
      }
    }else if(kind==='remove')release(p);
    else if(kind==='end'){
      for(const z of live.keys())release(z);
      fx.visible=false;sparks.clear();
    }else if(kind==='start'){
      for(const b of game.bots){
        b.model.reaction.reset();b.motion.reset();b.motion.equip(1,true);
        b.lastX=b.x;b.lastZ=b.z;
      }
      fx.visible=true;
    }else if(kind==='shot'){
      p.motion.play('AKFire');
    }else if(kind==='reload')p.motion.play('AKReload');
    else if(kind==='save'&&p.slot){p.model.reaction.reset();p.motion.equip(1,true);}
    else if(kind==='hurt'&&p.slot)p.model.reaction.play('HitBody',p.hp?null:'Back');
    else if(kind==='hit'&&who?.slot)sparks.burst(new T.Vector3(p.x,1.22,p.z),'body',p.yaw,.56);
  }
  function update(dt,eye=game.me){
    sparks.update(dt);updateCharges(game.mobs);
    for(const p of game.bots){
      const m=p.model,root=m.scene;
      root.position.set(p.x,p.height,p.z);root.rotation.y=p.yaw+Math.PI;
      if(p.hp){
        const dx=p.x-p.lastX,dz=p.z-p.lastZ;
        const saving=game.party.some(q=>q.reviver===p);
        p.duck=T.MathUtils.damp(p.duck,saving?1:0,14,dt);
        m.update(dt,Math.hypot(dx,dz)/Math.max(.001,dt),p.duck,!!p.action,localTravel(dx,dz,root.rotation.y));
        p.lastX=p.x;p.lastZ=p.z;
      }
      if(p.action&&!p.action.gesture.lowering){
        p.pose(p.action.kind,p.team,0,p.action.gesture.sample(),p.action.launch?p.grenadeModel:null);
      }
      m.reaction.update(dt);
      root.userData.deform.pose(dt,p.motion,p.duck);
    }
    let used=0,burstCount=0;
    for(const [z,actor] of live){
      actor.pose(z,dt);actor.skin?.(z,eye.remote||eye);
      const a=z.action,spec=a&&attacks[a.name];
      if(a?.name==='Leap'&&a.age<a.impact+.18){
        warning(used++,a.x,a.z,spec.reach,spec.color,a.fired?.48:.19,a.age/a.impact);
      }
      if(spec?.radius&&!['GroundSlam','Quake'].includes(a.name))burst(burstCount++,z,actor,a,spec);
      if(spec?.radius&&a.age<a.impact+.24){
        const f=a.age/a.impact;
        const opacity=(spec.radius>8?.055:.13)*(a.fired?2.6:1+f*.75);
        warning(used++,z.x,z.z,spec.radius,spec.color,opacity,f,spec.halfAngle?z.yaw:null);
      }
    }
    for(let j=burstCount;j<pulses.length;j++)pulses[j].root.visible=false;
    for(const a of game.pools){
      const t=Math.min(1,a.age/.78),ball=warning(used++,a.x,a.z,a.r,0xbaff44,t<1?.12:.38);
      if(t<1){
        ball.visible=true;
        ball.position.set(a.sx+(a.x-a.sx)*t,1.4*(1-t)+5*t*(1-t),a.sz+(a.z-a.sz)*t);
      }
    }
    for(let i=used;i<warnings.length;i++)warnings[i].group.visible=warnings[i].ball.visible=false;
  }
  function trace(ray,reach=75,knife=false){
    let best=reach,hit;
    for(const b of bounds)if(ray.intersectBox(b,D))best=Math.min(best,D.distanceTo(ray.origin));
    for(const [z,actor] of live){
      if(!z.hp||distance(ray.origin,z)>best+2)continue;
      const check=target(ray,z,actor.nodes,knife?.24:0,best);
      if(check){
        const point=ray.at(check.d,D);
        if(!game.arena.open(ray.origin,z,0,ray.origin.y,point.y))continue;
        hit=check;best=check.d;
      }
    }
    if(hit||best<reach)sparks.burst(ray.at(best,D),hit?.zone||'body',Math.atan2(-ray.direction.x,-ray.direction.z),hit?1:.45);
    return hit;
  }
  return {receive,update,trace};
}
