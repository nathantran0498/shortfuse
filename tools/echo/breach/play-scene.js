import {holdDevice} from '../../../src/effects/skill-view.js';
import {castMotion} from '../../../src/agents/cast-motion.js';
import {demolitionModel} from '../../../src/modes/campaign/scenario-grenade.js';
import {ordnanceView} from '../../../src/modes/campaign/scenario-ordnance-view.js';
import * as T from '../../../vendor/three.module.min.js';
import {GLTFLoader} from '../../../vendor/GLTFLoader.js';
import {paint} from '../../../src/maps/breach-geometry.js';
import {slide} from '../../../src/maps/breach-shutters.js';
import {buildBreach} from '../../../src/maps/breach.js';
import {doors,gateBase,level,yard} from '../../../src/maps/breach-layout.js';
import {createSparks} from '../../../src/core/reactions.js';
import {createSentinelEffects} from '../../../src/modes/campaign/echo-sentinel.js';
import {gunHeight,barrelLength} from '../../../src/modes/campaign/breach-sentinel.js';
import {createHandMotion} from '../../../src/agents/hand-motion.js';
import {createScout,cloneRig} from '../../../src/agents/scout.js';
import {dress,sleeves} from '../../../src/agents/uniforms.js';
import {localTravel,swayWeapon} from '../../../src/agents/locomotion.js';
import {updateGloves} from '../../../src/agents/myth/myth-motion.js';
import {finish} from '../../../src/weapons/finishes.js';
import {bindArsenal} from '../../../src/weapons/armory-models.js';
import {d,at,raised,lerp,clamp} from '../../../src/modes/campaign/breach-path.js';
import {bayDoors} from '../../../src/modes/campaign/breach-waves.js';
import {createShadowknifeTrail} from '../../../src/modes/campaign/echo-slash.js';
import sweeps from './shadowknives.json';
import {sound} from './play-sound.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),vec=p=>V(p.x,p.y,p.z),up=V(0,1,0);
// This mount belongs to the vehicle, not the destructible cannon's animation.
function roofGun(root){
  const base=new T.Group(),pivot=new T.Group(),barrel=new T.Group();
  base.name='HELIOS / MG';base.position.y=gunHeight;root.add(base);base.add(pivot);pivot.add(barrel);
  const armor=new T.MeshStandardMaterial({color:0x485485,metalness:.58,roughness:.4});
  const metal=new T.MeshStandardMaterial({color:0x263245,metalness:.71,roughness:.36});
  const trim=new T.MeshStandardMaterial({color:0xa8b8cf,metalness:.64,roughness:.32});
  const diode=new T.MeshBasicMaterial({color:0xff9838,toneMapped:false});
  function part(parent,shape,mat,x,y,z){
    const mesh=new T.Mesh(shape,mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  const box=(parent,mat,x,y,z,w,h,l)=>part(parent,new T.BoxGeometry(w,h,l),mat,x,y,z);
  const disk=(r,h)=>new T.CylinderGeometry(r,r,h,12);
  part(base,disk(.39,.24),metal,0,-.41,0);
  part(base,disk(.32,.1),trim,0,-.27,0);
  for(const sign of [-1,1]){
    box(base,armor,sign*.22,-.135,0,.105,.39,.39);
    part(base,disk(.12,.06),trim,sign*.276,0,0).rotation.z=Math.PI/2;
  }
  box(pivot,metal,0,0,-.11,.337,.29,.81);
  box(pivot,armor,0,.142,-.09,.4,.115,.58);
  box(pivot,trim,0,-.012,.265,.34,.25,.085);
  box(pivot,metal,-.34,.095,-.19,.29,.32,.46);
  const light=box(pivot,diode,0,.148,.211,.24,.052,.03);
  const muzzle=part(barrel,disk(.065,barrelLength-.3),metal,0,0,(barrelLength+.3)/2);
  muzzle.rotation.x=Math.PI/2;
  for(const z of [.37,.46,.55,barrelLength-.083]){
    part(barrel,disk(.088,z>.8?.166:.043),z>.8?metal:trim,0,0,z).rotation.x=Math.PI/2;
  }
  return b=>{
    const mg=b.mg;
    base.rotation.y=mg.yaw-b.yaw;
    pivot.rotation.x=b.hp?-mg.pitch:.53;
    barrel.position.z=-.072*clamp(1-(b.clock-mg.fired)/.115,0,1);
    light.visible=!!mg.target;
    diode.color.setHex(mg.round?0xff3c16:0xffb136);
  };
}
export async function playScene(canvas,progress,stage=null,roster=['Myth','Scout','Bastion','Miro']){
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:true});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;renderer.autoClear=false;
  const world=new T.Scene(),view=new T.Scene(),cam=new T.PerspectiveCamera(69,1,.045,410),handCam=new T.PerspectiveCamera(60,1,.02,3);
  const audio=sound(cam);
  function resize(){
    const aspect=innerWidth/innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.35,Math.sqrt(1650000/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
    cam.aspect=handCam.aspect=aspect;cam.updateProjectionMatrix();handCam.updateProjectionMatrix();
  }
  resize();window.addEventListener('resize',resize);
  const assets={},loader=new GLTFLoader(),names=Object.keys(PACK),total=names.length;
  const build=(stage?.build||buildBreach)(world,k=>MEDIA[k]);
  let n=0;
  async function decode(){
    while(names.length){
      const k=names.shift(),live=typeof ECHO_LIVE!=='undefined'&&ECHO_LIVE;
      let data;
      if(live){
        const response=await fetch(PACK[k]);
        if(!response.ok)throw Error('Không tải được '+k+' ('+response.status+')');
        data=PACK[k].endsWith('.bin')?await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():await response.arrayBuffer();
      }else{
        const bytes=Uint8Array.from(atob(PACK[k]),c=>c.charCodeAt(0));
        const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        data=await new Response(stream).arrayBuffer();
      }
      delete PACK[k];
      const asset=await loader.parseAsync(data,'');
      asset.scene.traverse(o=>{
        if(o.isSkinnedMesh)o.frustumCulled=false;
        if(['Hands','WeaponDriver','Arsenal'].includes(k))finish(o.material);
      });
      assets[k]=asset;progress(++n,k,total);
    }
  }
  await Promise.all([decode(),decode(),build]);
  const map=await build,library=assets.Arsenal.scene;
  const key=new T.DirectionalLight(0xffecdb,1.68);key.position.set(-3,4,1);
  view.add(new T.HemisphereLight(0xcceaff,0x847286,1.4),key);
  const hands=assets.Hands.scene,motion=createHandMotion(assets.Hands),holder={motion,guns:{1:{id:'ak'},2:{id:'usp'}}};
  view.add(hands);sleeves(hands,roster[0],assets[roster[0]+'Arms']);bindArsenal(holder,library,hands);audio.bind(motion);
  let gesture,pose,grenade;
  function restoreHands(slot){
    if(!gesture)return;
    gesture.restore();gesture=null;pose(null);motion.equip(slot,true);
  }
  function throwable(g,dt){
    if(g.me.armed&&!gesture){
      pose??=holdDevice(hands,assets.Hands.animations);
      grenade??=demolitionModel();
      gesture=castMotion('grenade',{motion,model:{motion}});
    }
    if(!gesture)return;
    if(!g.me.armed&&!gesture.spent){restoreHands(g.me.slot);return}
    const lowering=gesture.lowering;
    if(!gesture.advance(dt,()=>true)){restoreHands(g.me.slot);return}
    if(gesture.lowering)return;
    if(lowering){motion.reset();motion.onEquip(2)}
    pose('grenade',0,dt,gesture.sample(),grenade);
  }
  const mates=roster.slice(1).map(hero=>{
    const m=createScout(assets.WeaponDriver);
    dress(m.scene,assets[hero],hero);
    m.guns={1:{id:'ak'}};bindArsenal(m,library,m.scene);
    world.add(m.scene);return m;
  });
  function animate(asset){
    const root=cloneRig(asset.scene),mixer=new T.AnimationMixer(root);
    world.add(root);
    const actions=new Map(asset.animations.map(a=>[a.name,mixer.clipAction(a)]));
    let current;
    function play(name,dt,restart=false,sync){
      const a=actions.get(name);
      if(a&&(current!==a||restart)){
        current?.fadeOut(.095);a.reset();
        if(['Fall','Destroyed','Deploy','Hit_Head','Hit_Body','Hit_Leg','Bash'].includes(name)){
          a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;
        }
        a.fadeIn(.085).play();current=a;
      }
      // Sync blade contact without freezing the crossfade into the combo.
      if(a&&Number.isFinite(sync))a.time=sync-dt;
      mixer.update(dt);
    }
    if(asset!==assets.Specter)return {root,play,mixer};
    // Instances cloak independently, including any two attacking on the same frame.
    const surfaces=new Map();
    root.traverse(o=>{
      if(!o.isMesh)return;
      const mat=o.material;
      if(!surfaces.has(mat)){
        const copy=mat.clone();copy.transparent=true;
        surfaces.set(mat,copy);
      }
      o.material=surfaces.get(mat);
    });
    const trail=createShadowknifeTrail(root);
    function ghost(e,name){
      const hunt=e.hunt,fade=e.hp&&hunt?hunt.conceal:0;
      for(const [original,m] of surfaces){
        m.opacity=original.opacity*(1-fade*(e.visible>0?.46:.94));
        m.depthWrite=original.depthWrite&&fade<.66;
      }
      trail.sample(sweeps[name],hunt?.clipTime,actions.get(name)?.getClip().duration,!!hunt?.cloaked);
    }
    return {root,play,mixer,ghost};
  }
  const tank=stage?null:animate(assets.Sentinel),get=k=>tank.root.getObjectByName(k);
  const updateGun=stage?null:roofGun(tank.root);
  const fx=stage?null:createSentinelEffects(world,tank.root,{}),sparks=createSparks(world);
  // Additional airlock shutter only used by the playable mission.
  const security=stage?new T.Group():map.shutters.main.clone();
  security.position.set(0,0,38);security.scale.x=11/7.8;world.add(security);
  const bays=(stage?[]:bayDoors).map(pos=>{
    const shutter=map.shutters.side.clone(),side=Math.sign(pos.x);
    shutter.position.set(14.08*side,0,pos.z);shutter.scale.x=.72;
    shutter.rotation.y=-side*Math.PI/2;world.add(shutter);
    const interior=new T.Mesh(new T.BoxGeometry(.06,3.46,2.42),new T.MeshBasicMaterial({color:0x090f17}));
    interior.position.set(13.93*side,1.73,pos.z);world.add(interior);
    return {shutter,pos,side};
  });
  // Distant tail lights must recede faster than the camera and disappear in
  // the unlit last bays. Reuse a pair of soft sprites for every replay.
  const lens=paint(64,64,c=>{
    const gradient=c.createRadialGradient(32,32,0,32,32,32);
    for(const [t,color] of [[0,'#fff0be'],[.106,'#ff5b25'],[.18,'#ff261488'],[.45,'#ff1a0932'],[1,'#f0000000']])
      gradient.addColorStop(t,color);
    c.fillStyle=gradient;c.fillRect(0,0,64,64);
  });
  const tailMaterial=new T.SpriteMaterial({map:lens,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false});
  const train=new T.Group();world.add(train);
  for(const side of [-1,1]){
    const light=new T.Sprite(tailMaterial);light.position.x=side*.875;light.scale.setScalar(1.92);train.add(light);
  }
  const live=new Map(),pool={},traces=[],bursts=[];
  const tube=new T.CylinderGeometry(1,1,1,7),ball=new T.SphereGeometry(1,12,10),ring=new T.RingGeometry(.94,1,72),cube=new T.BoxGeometry(1,1,1);
  const buffer=[];
  let allocated=0;
  function draw(geo,pos,color,opacity=1,glow=false){
    if(!buffer[allocated]){
      const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide}));
      world.add(mesh);buffer.push(mesh);
    }
    const m=buffer[allocated++];m.visible=true;m.geometry=geo;m.position.copy(pos);
    m.quaternion.identity();m.material.color.setHex(color);m.material.opacity=opacity;
    m.material.blending=glow?T.AdditiveBlending:T.NormalBlending;return m;
  }
  function circle(pos,r,color,opacity=.9){
    const m=draw(ring,pos,color,opacity);m.scale.setScalar(r);m.rotation.x=-Math.PI/2;
  }
  function beam(a,b,r,color,opacity=1){
    const v=vec(b).sub(a),m=draw(tube,lerp(a,b,.5),color,opacity);
    m.scale.set(r,v.length(),r);m.quaternion.setFromUnitVectors(up,v.normalize());
  }
  function shine(p,r,color=0xffad32,alpha=.98){
    draw(ball,p,color,alpha,true).scale.setScalar(r);
    draw(ball,p,color,alpha*.22,true).scale.setScalar(r*2.2);
  }
  const glow=0x57ffef,warning=0xff3622;
  let game,kick=0,walk=0,transition=0;
  const extra=stage?.scene({map,roster,assets,world,mates,animate,cam,audio,renderer,beam,shine,circle,draw,cube,ball,ring});
  let companions;
  const companionRoot=new T.Group();world.add(companionRoot);
  function reset(g){
    companionRoot.clear();companions=g.campaign?ordnanceView(companionRoot,g.droneState):null;
    restoreHands(g.me.slot);game=g;holder.guns[2].id=g.me.sidearm||'usp';holder.guns[1].id=g.me.gun;motion.reset();motion.equip(g.me.slot,true);
    for(const m of mates){m.reaction.reset();m.motion.equip(1,true)}
    for(const e of live.keys())release(e);
    sparks.clear();
    if(extra)extra.reset(g);
    else{fx.resetDamage();tank.mixer.stopAllAction();tank.play('Watch',.2,true);tank.last=tank.rocket=-5}
    traces.length=bursts.length=0;kick=walk=transition=0;
  }
  function release(e){
    const m=live.get(e);m.root.visible=false;m.mixer.stopAllAction();m.first=true;
    (pool[e.type]??=[]).push(m);live.delete(e);
  }
  function event(e){
    const g=game;
    if(!g)return;
    if(e.type==='toss')gesture?.launched(false);
    if(e.type==='equip')restoreHands(e.slot);
    audio.event(e);extra?.event(e,g);
    const ally=e.who?.hero?mates[e.who.id-1]:null;
    if(e.type==='equip'){holder.guns[2].id=g.me.sidearm||'usp';holder.guns[1].id=g.me.gun;motion.equip(e.slot,true)}
    if(e.type==='shot'){
      if(e.who===g.me){motion.play(g.me.slot===2?'Fire':'AKFire');kick=.082}
      else if(ally)ally.motion.play('AKFire');
      else if(e.id!=='sentinelMG')e.who.fired=g.time;
      if(e.id==='sentinelMG'&&!e.hit)sparks.burst(vec(e.to),'body',g.boss.mg.yaw,.48);
      traces.push({...e,life:.078});
    }
    if(e.type==='slash')motion.attack(e.heavy);
    if(e.type==='reload'){
      if(e.who===g.me)motion.play(g.me.slot===2?'Reload':'AKReload');
      else if(ally)ally.motion.play('AKReload');
    }
    if(e.type==='hurt'&&e.p.id)mates[e.p.id-1].reaction.play('HitBody',e.p.hp?null:'Back');
    if(e.type==='revive'&&e.p.id){const m=mates[e.p.id-1];m.reaction.reset();m.motion.equip(1,true)}
    if(e.type==='impact'){sparks.burst(vec(e.pos),e.zone,g.me.yaw,.87);e.e&&(e.e.zone=e.zone)}
    if(e.type==='break-module')fx?.breakModule(e.id,g.time);
    if(e.type==='sentinel-defeated')fx.defeat(g.time);
    if(e.type==='cannon'||e.type==='intercept'){
      traces.push({...e,life:.16});bursts.push({pos:e.to,life:.54,r:1.7});
      if(tank&&e.type==='cannon')tank.last=g.time;
    }
    if(tank&&e.type==='rocket')tank.rocket=g.time;
    if(companions&&(e.type==='splash'||e.type==='blast'&&e.pos.kind==='grenade'))companions.burst(e.pos,e.r,e.type==='blast');
    else if(e.type==='blast'||e.type==='scan')bursts.push({...e,life:.54});
  }
  function actors(g,dt){
    const p=g.me;
    for(const m of mates){
      const o=g.party[mates.indexOf(m)+1],root=m.scene;
      if(o.gun&&m.guns[1].id!==o.gun){m.guns[1].id=o.gun;m.motion.equip(1,true)}
      root.visible=true;root.position.copy(o);root.rotation.y=o.yaw+Math.PI;
      const duck=o.saving||o.action?.length?1:0;
      if(o.hp)m.update(dt,Math.hypot(o.vx,o.vz),duck,false,localTravel(o.vx,o.vz,o.yaw));
      m.reaction.update(dt);root.userData.deform.pose(dt,m.motion,duck);m.reaction.apply();
    }
    for(const e of live.keys())if(!g.enemies.includes(e))release(e);
    for(const e of g.enemies){
      if(e.copy||e.twin||!stage&&e.z<38&&g.s.phase===1||d(cam.position,e)>62){if(live.has(e))live.get(e).root.visible=false;continue}
      let m=live.get(e);
      if(!m){
        m=pool[e.type]?.pop()||animate(assets[e.type]);m.first=true;live.set(e,m);
        m.previous=at(e.x,e.z);m.moving=0;
      }
      const o=m.root;
      o.visible=true;o.position.copy(e);o.rotation.y=e.yaw;
      if(e.type==='Wasp')o.position.y-=.82+(!e.hp?Math.min(1,(g.time-e.dead)*1.25)*(e.y-(stage?g.nav.floor(e.x,e.z):level(e.x,e.z))-.82):0);
      if(e.type==='Sentry'){o.scale.setScalar(1.53);if(!e.hp)o.visible=false}
      if(e.type==='Bulwark')o.traverse(c=>{if(c.name.startsWith('Prop_'))c.visible=!!e.shield});
      m.moving=T.MathUtils.damp(m.moving,d(e,m.previous)/Math.max(dt,.01),10,dt);m.previous=at(e.x,e.z);
      const move=m.moving>.43;
      let a=move?'Run':e.target?'Aim':'Ready';
      if(e.type==='Bulwark')a=e.rest>0?'Bash':move?'Advance':'Guard';
      if(e.type==='Wasp')a=move?'Cruise':e.target?'Lock':'Hover';
      if(e.type==='Sentry'||e.type==='Engineer')a=e.load>0?'Deploy':e.type==='Engineer'&&move?'Run':'Track';
      else if(e.load>0)a='Reload';
      if(g.time-e.fired<.21)a='Fire';
      if(e.knife)a=e.hunt?.hand?e.hunt.clip:move?e.hunt?.clip||'Run':'Ready';
      if(e.hit>0||e.flash>0)a=e.zone==='head'?'Hit_Head':e.zone==='legs'?'Hit_Leg':'Hit_Body';
      if(e.launch>0)a='Launch';
      if(!e.hp)a='Fall';
      m.play(a,dt,m.first,a==='Launch'?e.launch:sweeps[a]?e.hunt?.clipTime:undefined);m.first=false;
      if(m.ghost)m.ghost(e,a);
      extra?.unit?.(g,e,m);
      if(e.captain&&e.hp)shine(raised(e,2.04),.081,0xffb942);
      if(e.wind>0&&e.aim){
        const muzzle=o.getObjectByName('Muzzle')?.getWorldPosition(V())||raised(e,e.eye);
        beam(muzzle,lerp(muzzle,e.aim,.973),.012,warning);shine(muzzle,.079,warning);
      }
      if(e.flash>0)shine(raised(e,e.eye+.53),.094,0xffcf77);
    }
    if(extra){extra.actors(g,dt);return}
    const b=g.boss;
    tank.root.visible=cam.position.z< -20;
    if(tank.root.visible){
      tank.root.position.copy(b);tank.root.rotation.y=b.yaw;
      const a=!b.hp?'Destroyed':g.time-tank.last<1.3?'Cannon':g.time-tank.rocket<1.5?'Rockets':b.pivot?'Pivot':g.s.hp<=70?'Drive':'Watch';
      tank.play(a,dt);
      get('Root').rotation.y=0;
      get('Turret').rotation.y=b.turret-b.yaw;
      updateGun(b);
      if(b.lock)get('Mantlet').rotation.x=Math.atan2(yard+2.8-b.lock.point.y,d(b,b.lock.point));
      fx.sample(a,0,g.time);
      if(b.vent&&b.hp)shine(b.sockets().Vent,.63,0xff692b);
      if(b.lock?.end){
        const q=b.sockets().Muzzle,r=b.lock.end;
        beam(q,lerp(q,r,.946),.016,warning,.91);
        beam(raised(at(q.x,q.z,yard),.06),raised(at(r.x,r.z,yard),.06),.093,warning);
        circle(at(r.x,r.z,yard+.065),2.7,warning);
      }
      for(const m of b.markers){
        const q=raised(m.pos,.07),k=1-m.wait/2.2;
        circle(q,m.r,warning);circle(q,m.r*k,warning,.8);const r=lerp(m.from,q,k);r.y+=35*k*(1-k);
        shine(r,.195,0xff5816);beam(r,raised(r,.78),.056,0xff8d23);
      }
    }
    if(p.boost&&p.hp)circle(raised(p,.065),.62,0xffd853);
  }
  function baseObjects(g,dt){
    for(const [k,v] of Object.entries(g.nav.gates)){
      slide(map.shutters[k],v,doors[k][4],gateBase(k));
    }
    slide(security,g.security,5.8);
    const a=g.assault;
    for(const {pos,shutter,side} of bays){
      const active=a?.door===pos,opening=active?clamp(1-(a.due-g.time-.72)*2,0,1):0;
      const gap=T.MathUtils.damp(shutter.position.y,opening*3.15,11,dt);
      slide(shutter,gap<.001?0:gap/3.45,3.45);
      if(g.s.phase===1&&g.me.z<54){
        const light=at(side*13.73,pos.z,3.59);
        const color=active?warning:0x576f80;
        draw(cube,light,color,.96,active).scale.set(.13,.12,1.2);
        if(active)shine(light,.14+.075*Math.sin(g.time*15),color);
      }
    }
    if(g.s.phase===1&&g.me.z<54){
      const lit=g.s.warehouse==='reader';
      if(a&&g.points.badge&&!lit){
        const p=raised(g.points.badge,.47+.057*Math.sin(4*g.time));
        const card=draw(cube,p,0xffcd52);card.scale.set(.412,.268,.03);card.rotation.y=g.time*1.8;
        const band=draw(cube,raised(p,.04),0x102234);band.scale.set(.417,.073,.042);band.rotation.y=card.rotation.y;
        circle(raised(g.points.badge,.037),.44,0xffb454);
        beam(raised(p,-.41),raised(p,.7),.016,0xffbf50,.82);
      }
    }
    map.truck.position.z=g.nav.truck[1];map.elevator.position.y=g.lift;
    map.update(g.time,cam.position,false,false,{
      A:!g.s.stations.A,B:!g.s.stations.B,link:g.s.connected,download:g.s.download,source:g.s.firstContact,
      west:g.s.shutter?g.s.shutter==='west':undefined,shift:g.s.travel,tunnel:g.exit,
      side:g.side,scanning:g.s.warehouse==='reader'&&g.s.phase===1,cleared:g.s.phase>1
    });
    if(g.s.phase===3)circle(raised(g.points.link,.052),4.2,g.occupied?glow:0xffb751);
  }
  function objects(g,dt){
    if(extra)extra.objects(g,dt);
    else baseObjects(g,dt);
    for(const o of g.goals){
      if(o.time&&o.id!=='truck'&&d(g.me,o)<35){
        const r=o.id==='lift'?1.85:.65;
        circle(raised(o,.048),r,glow,.68+.28*Math.sin(4*g.time));
      }
    }
    for(const p of g.party)if(p.trap)draw(ball,p.trap,0x74ffff,.92,true).scale.setScalar(.14);
    for(const q of g.shots)if(!companions||q.kind!=='grenade')draw(ball,q,q.kind==='flash'?0xffc760:0xf24d28).scale.setScalar(.112);
    for(const q of g.smoke)draw(ball,q,0xc0d1dc,.97).scale.setScalar(2.75);
    for(let i=traces.length-1;i>=0;i--){
      const t=traces[i],own=t.who===g.me,source=own?V(.24,-.19,-.72).applyQuaternion(cam.quaternion).add(cam.position):t.from;
      const loud=t.type==='cannon',mg=t.id==='sentinelMG';
      const color=mg?0xffa031:t.who?.hero?0xffd983:t.type==='intercept'?0xe244ff:0xff6b37;
      shine(source,loud?.43:mg?.145:.075,color);
      beam(lerp(source,t.to,mg?0:.18),t.to,loud?.1:mg?.018:.012,color,Math.min(1,t.life*10));
      if((t.life-=dt)<=0)traces.splice(i,1);
    }
    for(let i=bursts.length-1;i>=0;i--){
      const t=bursts[i],a=1-t.life/.54;
      if(t.type==='scan')circle(t.pos,6*a,glow,1-a);
      else{
        shine(t.pos,(t.r||2)*(.15+.7*a),t.flash?0xffe9ac:0xff672a,(1-a)**2);
        circle(raised(t.pos,.04),a*(t.r||2),0xff842d,1-a);
      }
      if((t.life-=dt)<=0)bursts.splice(i,1);
    }
    sparks.update(dt);
    for(let i=allocated;i<buffer.length;i++)buffer[i].visible=false;
  }
  function render(g,dt,mode,ads=false,t=0){
    allocated=0;
    const p=g.me,b=g.boss;
    let fov=69,fp=true;train.visible=false;
    if(extra&&(mode==='title'||mode==='intro'||g.mode==='ending'||g.mode==='won')){fp=false;fov=extra.camera(g,mode,t)}
    else if(mode==='title'){
      cam.position.set(-14,10.8,79);cam.lookAt(-7,3.35,49);fp=false;
    }else if(mode==='intro'){
      cam.position.set(-6+.79*t,1.25+.12*t,72.8-t*.56);cam.lookAt(-3,3.1,52);fp=false;
    }else if(g.mode==='ending'||g.mode==='won'){
      const a=g.film;
      if(a<4){cam.position.set(4.62, -2.95,-70.5-a*.22);cam.lookAt(4.85,-3.1,-72.93)}
      else if(a<8){cam.position.set(-5+(a-4)*2,-2.97,-72.86);cam.lookAt(0,-3.08,-70)}
      else{
        const travel=a-8,bend=T.MathUtils.smoothstep(travel,2.6,5.4);
        cam.position.set(0,-2.82,-69-travel*2.3);cam.lookAt(0,-2.82,-105);
        train.visible=travel<5.4;
        train.position.set(-2.9*bend,-3.23,-87-travel*5.74);
        tailMaterial.opacity=1-bend;
      }
      fp=false;
    }else if(!p.hp){
      const q=g.party.find(o=>o.hp)||p;cam.position.copy(raised(p,.55));cam.lookAt(vec(raised(q,1.52)));fp=false;
    }else{
      cam.position.copy(raised(p,p.eye));cam.rotation.set(p.pitch+kick*.081,p.yaw-Math.PI,0,'YXZ');
      if(ads&&!p.armed&&p.slot<3&&!p.load)fov=p.slot===1&&p.gun==='m700'?20:49;
    }
    cam.fov=T.MathUtils.damp(cam.fov,fov,17,dt||.02);cam.updateProjectionMatrix();cam.updateMatrixWorld();
    extra?.update(g,dt,mode,t);actors(g,dt);objects(g,dt);
    if(fp&&mode==='live')companions?.update(g.me,cam);else companions?.clear();
    renderer.clear();renderer.render(world,cam);
    for(const m of mates)m.reaction.restore();
    motion.advance(dt);throwable(g,dt);updateGloves(hands,{boost:p.boost},dt);
    kick=Math.max(0,kick-dt);
    if(fp&&fov>20){
      const speed=Math.hypot(p.vx,p.vz);walk+=speed*dt*1.86;
      swayWeapon(hands,walk,Math.min(1,speed/5));
      transition=T.MathUtils.damp(transition,p.action||p.freeze||g.liftTime?1:0,14,dt);
      hands.position.y-=transition*.35;hands.position.z+=.018*kick;
      renderer.clearDepth();renderer.render(view,handCam);
    }
  }
  function dispose(){
    window.removeEventListener('resize',resize);
    audio.dispose();
    const used=new Set();
    function release(obj){
      if(!obj||used.has(obj))return;
      used.add(obj);obj.dispose?.();
    }
    for(const root of [world,view,...Object.values(assets).map(a=>a.scene)]){
      if(root.environment?.isTexture)release(root.environment);
      if(root.background?.isTexture)release(root.background);
      root.traverse(o=>{
        release(o.geometry);release(o.skeleton);release(o.shadow);
        if(!o.material)return;
        for(const m of [o.material].flat()){
          if(!m||used.has(m))continue;
          for(const v of Object.values(m))if(v?.isTexture)release(v);
          release(m);
        }
      });
    }
    renderer.dispose();
  }
  return {render,cam,reset,event,audio,world,renderer,map,dispose};
}
