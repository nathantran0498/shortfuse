import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {createHandMotion,strikes,actionRate} from '../src/agents/hand-motion.js';
import {cues,bindWeaponCues} from '../src/audio/weapon-audio.js';
import {fireGun,advanceWeapon,reload} from '../src/weapons/inventory.js';
import {freshGun,guns} from '../src/weapons/loadout.js';
import {prepareWeapon} from '../src/bots/bot-combat.js';
import {createArena} from '../src/maps/arena.js';
import {createCasings} from '../src/weapons/casings.js';

// Load the skin hierarchy and weapon clips without the mesh buffers or WebGL.
function rig(model) {
  const file=readFileSync(new URL('../assets/models/'+model+'.glb',import.meta.url));
  const end=20+file.readUInt32LE(12);
  const g=JSON.parse(file.toString('utf8',20,end));
  function values(id) {
    const a=g.accessors[id],view=g.bufferViews[a.bufferView];
    return new Float32Array(file.buffer,file.byteOffset+end+8+(view.byteOffset||0)+(a.byteOffset||0),
      a.count*({SCALAR:1,VEC3:3,VEC4:4}[a.type]));
  }
  const scene=new T.Group();
  const nodes=g.nodes.map(n=>{
    const bone=new T.Object3D();
    bone.name=T.PropertyBinding.sanitizeNodeName(n.name||'');
    if(n.translation) bone.position.fromArray(n.translation);
    if(n.rotation) bone.quaternion.fromArray(n.rotation);
    if(n.scale) bone.scale.fromArray(n.scale);
    return bone;
  });
  g.nodes.forEach((n,i)=>n.children?.forEach(j=>nodes[i].add(nodes[j])));
  for(const node of nodes) if(!node.parent) scene.add(node);
  const animations=g.animations.map(a=>new T.AnimationClip(a.name,-1,a.channels.map(({target,sampler})=>{
    const {input,output}=a.samplers[sampler];
    const key={translation:'position',rotation:'quaternion',scale:'scale'}[target.path];
    const Track=key==='quaternion'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
    return new Track(nodes[target.node].name+'.'+key,values(input),values(output));
  })));
  return {scene,animations};
}

test('Paired equip, spectator and knife contact share a clock at uneven frame times',()=>{
  const bodyRig=rig('WeaponDriver'),handsRig=rig('Hands');
  const body=createHandMotion(bodyRig),hands=createHandMotion(handsRig,body);
  const observer=createHandMotion(rig('Hands'));
  const wrist=bodyRig.scene.getObjectByName('wristR');
  const contacts=[];
  function step(dt) {
    body.advance(dt);
    const hit=hands.advance(dt);
    if(hit) contacts.push(hit);
    observer.mirror(body);
    for(const other of [body,observer]) {
      assert.equal(hands.slot,other.slot);
      assert.equal(hands.active,other.active);
      assert(Math.abs(hands.time-other.time)<1e-5,hands.active+' '+hands.time+' '+other.time);
    }
  }
  for(const [slot,duration] of [[1,.81],[2,.78],[3,.59]]) {
    hands.equip(slot);
    step(.063);
    assert(hands.lowering && hands.busy);
    step(.07199);
    const before=wrist.getWorldPosition(new T.Vector3());
    step(.00002);
    assert(wrist.getWorldPosition(new T.Vector3()).distanceTo(before)<.001);
    assert(!hands.lowering && hands.busy);
    step(duration-.13601);
    assert(hands.busy);
    step(.002);
    assert(!hands.busy);
  }
  for(const [n,heavy] of [false,true].entries()) {
    const strike=heavy?strikes.Stab:strikes.Slash;
    const length=wrist.position.length();
    assert(hands.attack(heavy));
    step(strike.impact-.001);
    assert.equal(contacts.length,n);
    step(.002);
    assert.equal(contacts[n],strike);
    for(let i=0;i<60;i++){
      assert(Math.abs(wrist.position.length()-length)<1e-5);
      step(.017);
    }
    assert.equal(contacts.length,n+1);
  }
});

test('Pistol reload seats the magazine, racks with the support hand, then returns to battery',()=>{
  const rigs=[rig('Hands'),rig('WeaponDriver')];
  const body=createHandMotion(rigs[1]),hands=createHandMotion(rigs[0],body);
  const markers=[];
  hands.onInterval=(clip,from,to)=>{
    for(const [time,event] of cues[clip]||[]) if(from<time && time<=to) markers.push(event);
  };
  const sample=(asset)=>{
    const slide=asset.scene.getObjectByName('SlideAssembly');
    const wrist=asset.scene.getObjectByName('wristL');
    return {travel:slide.position.length(),
      grip:slide.worldToLocal(wrist.getWorldPosition(new T.Vector3()))};
  };
  hands.play('Reload');
  let previous=0,contact;
  for(const t of [1.38,1.58,1.64,1.70,1.78,1.95]) {
    body.advance(t-previous);
    hands.advance(t-previous);
    previous=t;
    const [first,third]=rigs.map(sample);
    for(const {travel} of [first,third]){
      if(t<=1.58||t>=1.78) assert(travel<.0001);
      else if(t===1.64) assert(travel>.01 && travel<.03);
      else assert(travel>.035 && travel<.045);
    }
    if(t===1.58) contact=first.grip;
    if(t>=1.58 && t<=1.70) {
      assert(first.grip.distanceTo(contact)<.001);
      assert(third.grip.distanceTo(contact)<.001);
    }
  }
  assert.deepEqual(markers.slice(-3),['seat','rack','lock']);
  assert(!hands.busy);
  hands.play('Reload',1.69);
  hands.equip(3);
  for(const asset of rigs) assert(sample(asset).travel<.0001);
});

function pairedWeapon(id) {
  const rigs=[rig('Hands'),rig('WeaponDriver')],third=createHandMotion(rigs[1]);
  const motion=createHandMotion(rigs[0],third);
  const item=freshGun(id),cases=[];
  const p={motion,cooldown:0,guns:{[item.slot]:item},onEject:key=>cases.push(key)};
  motion.onEquip=slot=>{p.bolt=0;motion.weaponId=p.guns[slot]?.id;};
  motion.equip(item.slot,true);
  const step=dt=>{
    third.advance(dt);
    advanceWeapon(p,dt);
    p.cooldown=Math.max(0,p.cooldown-dt*motion.boltRate);
  };
  return {p,step,third,item,cases,rigs};
}

test('Disarm blocks forced and manual primary draws in both rigs without touching the rifle',()=>{
  const {p,item,third,step}=pairedWeapon('ak');
  p.guns[2]=freshGun('usp');
  p.kit={disarmed:8};
  p.motion.primaryLocked=()=>p.kit.disarmed;
  p.motion.backupSlot=()=>2;
  const ammo=--item.ammo;
  step(1);
  assert(!fireGun(p,false));
  reload(p);assert(!p.motion.reloading);
  p.motion.equip(1,true);
  p.motion.equip(1);step(1);
  assert.equal(p.motion.slot,2);assert.equal(third.slot,2);
  assert.equal(item.ammo,ammo);
  p.kit.disarmed=0;
  p.motion.equip(1);step(1);
  assert.equal(p.motion.slot,1);assert.equal(third.slot,1);
});

test('Draw and reload move the correct handle in both rigs without spending a round',()=>{
  for(const id of Object.keys(guns)) {
    const {p,item,cases,step,rigs}=pairedWeapon(id);
    const pistol=item.slot===2,bolt=id==='m700',left=id==='acr'||id==='mp5';
    const name=pistol?'SlideAssembly':bolt?'BoltTravel':left?'LeftCharge':'AKCarrier';
    const rest=bolt?-.039:0;
    for(const reloadTime of [0,pistol?1.70:2.14/actionRate('AKReload',id)]) {
      if(reloadTime) {item.ammo--;reload(p);}
      step(reloadTime||.56);
      for(const {scene} of rigs) {
        const part=scene.getObjectByName(name);
        assert(part.position.z-rest>(pistol?.035:.055),id+' '+name);
        if(bolt) assert(part.rotation.z>.5);
      }
      step(.6);
      for(const {scene} of rigs) assert(Math.abs(scene.getObjectByName(name).position.z-rest)<.00001);
      assert.equal(item.ammo,guns[id].capacity);
      assert.equal(item.reserve,guns[id].reserve-Number(!!reloadTime));
      assert.deepEqual(cases,[]);
    }
  }
});

test('B.M93R cycles in both views and empties a magazine at 11.75 Hz on a held trigger',()=>{
  for(const fps of [60,144]) {
    const {p,item,cases,rigs,third,step}=pairedWeapon('bm93r');
    step(1);
    assert(fireGun(p));
    const dt=1/fps;
    for(let frame=1;frame<=Math.ceil(14*fps/11.75);frame++) {
      third.advance(dt);
      advanceWeapon(p,dt);
      p.cooldown=Math.max(0,p.cooldown)-dt;
      if(frame===Math.floor(fps/11.75)) {
        for(const {scene} of rigs) assert(scene.getObjectByName('SlideAssembly').position.length()<.0001);
      }
      fireGun(p,true);
      assert.equal(cases.length,1+Math.floor(frame*11.75/fps));
    }
    assert.equal(item.ammo,0);
    assert.equal(item.reserve,30);
    step(.3);
    assert(p.motion.reloading);
    step(1.77);
    assert.deepEqual([item.ammo,item.reserve],[15,15]);
  }
});

test('Automatic fire and taps only eject brass for accepted shots',()=>{
  for(const id of ['ak','mp5','acr','m1a','usp','p228','deagle','bm93r']) {
    const {p,item,step,cases}=pairedWeapon(id);
    assert(!fireGun(p));
    step(1);
    assert(fireGun(p));
    assert(!fireGun(p));
    for(let i=0;i<42;i++) {
      step(.017);
      fireGun(p,true);
    }
    assert.equal(cases.length,guns[id].capacity-item.ammo);
    assert(guns[id].mode==='auto'?cases.length>4:cases.length===1);
    assert(cases.every(key=>key===id));
  }
});

test('M700 ejects once when the bolt opens, matching the shot clock at different rates',()=>{
  for(const speed of [.5,1,1.35]) {
    const {p,item,cases,step,third,rigs}=pairedWeapon('m700');
    step(1);
    p.motion.boltRate=third.boltRate=speed;
    for(let i=0;i<2;i++) {
      assert(fireGun(p));
      step(.32/speed);
      assert.equal(cases.length,i);
      assert(!fireGun(p));
      step(.045/speed);
      assert.equal(cases.length,i+1);
      for(const {scene} of rigs) assert(scene.getObjectByName('BoltTravel').position.z>.03);
      step(.4/speed);
      assert.equal(p.bolt,0);
      assert.equal(cases.length,i+1);
    }
    assert.equal(item.ammo,3);
  }
});

test('M700 keeps a spent case through an interrupted cycle and clears it on the next draw',()=>{
  const {p,cases,step}=pairedWeapon('m700');
  step(1);
  assert(fireGun(p));
  step(.18);
  for(let i=0;i<2;i++) {
    p.motion.equip(3);
    step(.7);
    p.motion.equip(1);
    step(.41);
    assert.equal(cases.length,i);
    step(.5);
    assert.deepEqual(cases,['m700']);
  }
});

test('Ejected brass moves independently, stays bounded and expires',()=>{
  const scene=new T.Scene(),pool=createCasings(scene,2);
  const gun=new T.Object3D();
  gun.name='AK47';
  scene.add(gun);
  for(let i=0;i<4;i++) pool.emit(gun,'ak');
  const batch=scene.getObjectByName('Ejected brass');
  assert.equal(batch.count,2);
  gun.position.x=30;
  pool.update(.1);
  const transform=new T.Matrix4();
  batch.getMatrixAt(0,transform);
  assert(transform.elements[12]>.1 && transform.elements[12]<1);
  pool.update(1);
  assert.equal(batch.count,0);
  assert(!batch.visible);
});

test('One synchronized foley sequence per draw, shot and reload across the arsenal',()=>{
  const hands=createHandMotion(rig('Hands'));
  const events=[];
  bindWeaponCues(hands,(name,slot,source,id)=>events.push([name,id]));
  for(const [id,gun] of Object.entries(guns)) {
    const {slot}=gun,bolt=id==='m700',pistol=slot===2;
    const actor={motion:hands,cooldown:0,guns:{[slot]:freshGun(id)}};
    const charge=bolt?['unlock','rack','return','lock']:['rack','lock'];
    const expect=(names)=>assert.deepEqual(events.splice(0),names.map(name=>[name,id]),id);
    hands.reset();
    hands.weaponId=id;
    hands.equip(slot,true);
    for(let n=0;n<30;n++) advanceWeapon(actor,1/30);
    expect(['lift',...charge]);
    assert(fireGun(actor));
    assert.equal(fireGun(actor),false);
    actor.cooldown=0;
    for(let n=0;n<60;n++) advanceWeapon(actor,1/60);
    expect([pistol?'pistol':'rifle',...(bolt?charge:[])]);
    reload(actor);
    for(let n=0;n<40;n++) advanceWeapon(actor,.073);
    expect(['catch','remove','slide','seat',...charge]);
    reload(actor); // full
    advanceWeapon(actor,.1);
    expect([]);
  }
});

test('Seeking, interrupted reloads and accelerated M700 cycles do not replay skipped sounds',()=>{
  const motion=createHandMotion(rig('Hands')),events=[];
  bindWeaponCues(motion,name=>events.push(name));
  motion.weaponId='usp';
  motion.play('Reload',1.56);
  assert.deepEqual(events,[]);
  motion.advance(.06);
  motion.equip(3,true);
  motion.advance(1);
  assert.deepEqual(events.splice(0),['rack','lift','blade']);
  motion.weaponId='m700';
  motion.boltRate=1.35;
  motion.play('AKFire');
  motion.advance(.16);
  assert.deepEqual(events.splice(0),['rifle','unlock']);
  motion.advance(.1);
  assert.deepEqual(events.splice(0),['rack']);
  motion.advance(.3);
  assert.deepEqual(events,['return','lock']);
});

test('Charging sounds follow the visible lever and bolt rotation on the shipped hand clips',()=>{
  const {animations}=rig('Hands');
  for(const clip of animations) {
    const sequence=cues[clip.name];
    if(!sequence?.some(([,cue])=>cue==='rack')) continue;
    const bolt=clip.name.startsWith('Bolt');
    const part=bolt?'BoltTravel':clip.name.startsWith('Left')?'LeftCharge':
      clip.name.startsWith('AK')?'AKCarrier':'SlideAssembly';
    const travel=clip.tracks.find(track=>track.name===part+'.position').createInterpolant();
    const at=name=>sequence.find(([,cue])=>cue===name)[0];
    const origin=new T.Vector3().fromArray(travel.evaluate(0));
    const offset=t=>origin.distanceTo(new T.Vector3().fromArray(travel.evaluate(t)));
    assert(offset(at('rack'))<.003,clip.name);
    assert(offset(at('rack')+.08)>.02,clip.name);
    assert(offset(at('lock'))<.001,clip.name);
    if(bolt) {
      const rotate=clip.tracks.find(track=>track.name==='BoltTravel.quaternion').createInterpolant();
      const rest=new T.Quaternion().fromArray(rotate.evaluate(0));
      const angle=t=>rest.angleTo(new T.Quaternion().fromArray(rotate.evaluate(t)));
      assert(angle(at('unlock'))<.05,clip.name);
      assert(angle(at('rack'))>.5,clip.name);
      assert(offset(at('return'))>.06,clip.name);
      assert(angle(at('lock'))<.05,clip.name);
    }
  }
});

test('Last rifle shot leads to a real pistol draw and a single magazine transfer in cover',()=>{
  const map=createArena({bounds:[12,12],spawns:[],walls:[[2,-1.5,2,1,2.5]]});
  for(const id of ['ak','m700']) {
    const {p,step,item}=pairedWeapon(id);
    Object.assign(p,{x:0,z:0,height:0,team:0,brain:{}});
    const enemy={x:0,z:-6,height:0,duck:0};
    p.guns[2]=freshGun('usp');
    step(1);
    item.ammo=1;
    assert(fireGun(p));
    step(.02);
    const plan=prepareWeapon(p,enemy,.02,map,[]);
    assert.equal(p.motion.slot,2);
    assert.equal(p.motion.active,'Draw');
    assert(!fireGun(p),'respect pistol draw time');
    step(1);
    assert(fireGun(p));
    assert.equal(p.guns[2].ammo,11);
    Object.assign(p,plan.goal);
    prepareWeapon(p,null,1.1,map,[]);
    step(1);
    prepareWeapon(p,null,2.1,map,[]);
    assert.equal(p.motion.active,'AKReload');
    assert.equal(item.ammo,0);
    step(3);
    assert.equal(item.ammo,guns[id].capacity);
    assert.equal(item.reserve,guns[id].reserve-guns[id].capacity);
    assert.equal(p.guns[2].ammo,11);
    assert.equal(p.motion.slot,1);
  }
});

test('The chamber lock permits firing immediately on draw and reload for every gun',()=>{
  const times={ak:2.5,acr:2.5,m1a:2.5,mp5:2.4,m700:2.312,usp:1.77,p228:1.77,bm93r:1.77,deagle:1.77};
  for(const [id,time] of Object.entries(times)) {
    const {p,step,item,third}=pairedWeapon(id);
    const draw=id==='m700'?.721:.633;
    step(draw-.001);
    assert.equal(fireGun(p),false,id);
    step(.001);
    assert(fireGun(p),id+' draw lock');
    step(1);
    const reserve=item.reserve;
    item.ammo=0;
    reload(p);
    const events=[];
    bindWeaponCues(p.motion,name=>events.push(name));
    for(let k=0;k<19;k++) step((time-.001)/19);
    assert.equal(item.ammo,0,id);
    assert(p.motion.reloading && third.reloading);
    assert(!events.includes('lock'));
    assert(!fireGun(p));
    step(.001);
    assert.equal(events.at(-1),'lock',id);
    assert(!p.motion.reloading && !third.reloading);
    assert.equal(item.ammo,guns[id].capacity);
    assert.equal(item.reserve,reserve-guns[id].capacity);
    assert(fireGun(p),id+' reload lock');
    step(.8);
    assert.equal(item.ammo,guns[id].capacity-1);
    assert.equal(item.reserve,reserve-guns[id].capacity);
  }
});

test('AK spare sweeps the old magazine free in both views, while M1A keeps its magazine removal',()=>{
  for(const id of ['ak','m1a']) {
    const {p,item,step,rigs}=pairedWeapon(id);
    step(1);item.ammo-=5;reload(p);
    const sample=(at,from)=>step((at-from)/actionRate('AKReload',id));
    sample(.96,0);
    for(const {scene} of rigs) {
      const old=scene.getObjectByName('AKMagazine'),spare=scene.getObjectByName('AKFreshMagazine');
      if(id==='m1a') {
        assert(old.position.y<-.2 && !spare.scale.x);
        continue;
      }
      assert.equal(old.scale.x,1);
      assert.equal(spare.scale.x,1);
      assert(Math.abs(old.position.y-.067)<.001 && spare.position.z>old.position.z+.06);
    }
    sample(1.14,.96);
    for(const {scene} of rigs) if(id==='ak') {
      const old=scene.getObjectByName('AKMagazine'),spare=scene.getObjectByName('AKFreshMagazine');
      assert(old.rotation.x>.6 && old.position.z<-.20 && old.position.y<0);
      assert(spare.scale.x===1 && spare.position.z<-.09);
    }
    sample(1.73,1.14);
    for(const {scene} of rigs) {
      const spare=scene.getObjectByName('AKFreshMagazine');
      assert(Math.abs(spare.position.y-.067)<.001 && spare.scale.x===1);
    }
    const before=item.reserve;
    p.motion.equip(2,true);step(1);
    assert.equal(item.ammo,guns[id].capacity-5);
    assert.equal(item.reserve,before);
  }
});

test('Spectator seeks pick the equipped magazine and clear its grip on interruption',()=>{
  const asset=rig('Hands'),observer=createHandMotion(asset);
  for(const id of ['m700','m1a','mp5','acr','ak','usp','deagle','p228','bm93r']) {
    const {p,step,item,rigs}=pairedWeapon(id);
    step(1);
    item.ammo--;
    reload(p);
    observer.onEquip=()=>{observer.weaponId=id;};
    const gun=item.slot===1?'AK47':'USP';
    const mag=item.slot===1?'AKFreshMagazine':'FreshMagazine';
    for(const dt of [.6,.75,.16]) {
      step(dt);
      observer.mirror(p.motion);
      assert.equal(observer.weaponId,id);
      assert(Math.abs(asset.scene.getObjectByName(gun).userData.magTime-p.motion.time)<1e-6);
      for(const name of [mag,'forearmL']) {
        const source=rigs[0].scene.getObjectByName(name),copy=asset.scene.getObjectByName(name);
        assert(source.position.distanceTo(copy.position)<1e-6,id+' '+name);
        assert(source.scale.equals(copy.scale));
      }
    }
    observer.equip(3,true);
    assert.equal(asset.scene.getObjectByName(gun).userData.magTime,0);
  }
});

test('OUTBREAK player and squad rigs unlock together on uneven simulation steps without rendering',async()=>{
  const {scenario,stages}=await import('../src/modes/campaign/scenario-rules.js');
  const s=scenario('Scout',(event,p)=>{
    if(event==='reload' && p.motion)p.motion.play('AKReload');
  },()=>.4,null,stages[2]);
  s.start();
  const bot=s.bots[0],me=s.me;
  for(const q of s.bots){q.kit.wait=q.fireIn=999;q.grenade=0;}
  me.guns[1]=freshGun(bot.guns[1].id);
  for(const q of [me,bot]){
    q.motion=createHandMotion(rig(q===me?'Hands':'WeaponDriver'));
    q.motion.weaponId=q.guns[1].id;
    q.motion.equip(1,true);
    q.perk.buffs.reload={n:.2,until:10};
  }
  function step(dt){
    advanceWeapon(me,s.weaponStep(dt));
    s.tick(dt);
    assert.equal(bot.motion.fireBlocked,me.motion.fireBlocked);
    assert(Math.abs(bot.motion.time-me.motion.time)<1e-6);
  }
  for(let i=0;i<10;i++)step(.0632);
  assert(me.motion.fireBlocked);
  step(.001);
  assert(!me.motion.fireBlocked);
  step(.2);
  bot.guns[1].ammo=0;
  s.tick(.01);
  me.guns[1].ammo=0;
  reload(me);
  for(let i=0;i<50;i++)step(1.999/50);
  assert.equal(me.guns[1].ammo,0);
  assert.equal(bot.guns[1].ammo,0);
  step(.001);
  assert(me.guns[1].ammo>0 && bot.guns[1].ammo>0);
});
