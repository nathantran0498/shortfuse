import {gripSurface} from './grip-surface.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as module from 'node:module';
import * as T from '../vendor/three.module.min.js';

test('Warden studio | hold, release, surface contact and clean rig switches in both views',
 {skip:!module.registerHooks&&'Three import map requires Node 22.15+'},async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hook=module.registerHooks({resolve(id,context,next){return next(id==='three'?three:id,context);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const {dress,sleeves}=await import('../src/agents/uniforms.js');
  const {wardenStage}=await import('../src/ui/viewer/warden-stage.js');
  const {wardenTake,intercepts,recast,crossing}=await import('../src/agents/warden/warden-motion.js');
  const {wardenCues,wardenSound}=await import('../src/audio/warden-audio.js');
  const loader=new GLTFLoader();
  const [driver,gloves,model,arms]=await Promise.all(['WeaponDriver','Hands','Warden','WardenArms'].map(name=>{
    const buf=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    return loader.parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'');
  }));
  const scene=new T.Scene(),body=driver.scene,hands=gloves.scene;
  scene.add(body,hands);
  dress(body,model,'Warden');sleeves(hands,'Warden',arms);
  function checkFreeHand(key,first) {
    if(key==='X') return;
    if(first) {
      const glove=hands.getObjectByName('WardenGloveL');
      const p=new T.Vector3();
      for(let i=0;i<glove.geometry.attributes.position.count;i++) {
        glove.getVertexPosition(i,p).applyMatrix4(glove.matrixWorld);
        assert(p.z>=0 || p.y<p.z*Math.tan(Math.PI/6),key+' free glove above lower screen edge');
      }
    } else {
      const at=bone=>body.getObjectByName('L_'+bone).getWorldPosition(new T.Vector3());
      assert(at('Upperarm').y-at('Hand').y>.36,key+' free hand at hip level');
    }
  }
  // Exercise the live cast clock separately from the scripted studio take.
  const {castMotion}=await import('../src/agents/cast-motion.js');
  const {holdDevice}=await import('../src/effects/skill-view.js');
  const {wardenKeys}=await import('../src/agents/warden/warden.js');
  const hold=holdDevice(hands,gloves.animations),motion={slot:2};
  body.position.set(4,1,-8);body.rotation.y=.6;
  for(const [kind,key] of Object.entries(wardenKeys)) {
    const gesture=castMotion(kind),action={kind,key,gesture};
    gesture.advance(.8,()=>true);
    hold(kind,0,.016,gesture.sample());
    body.userData.deform.pose(.016,motion,0,0,action);
    scene.updateMatrixWorld(true);
    for(const rig of [hands,body]) {
      checkFreeHand(key,rig===hands);
      const prop=rig.getObjectByName('Warden_'+key);
      assert(prop?.visible);
      assert(prop.matrixWorld.elements.every(Number.isFinite));
      assert(prop.getWorldPosition(new T.Vector3()).distanceTo(rig.position)<2.2);
    }
    gesture.commit();
    gesture.advance(.2,()=>true);
    hold(kind,0,.016,gesture.sample());
    body.userData.deform.pose(.016,motion,0,0,action);
    for(const rig of [hands,body]) assert(!rig.getObjectByName('Warden_'+key).visible);
    hold(null);
    body.userData.deform.pose(.016,motion);
    for(const rig of [hands,body]) assert(!rig.getObjectByName('Warden_'+key));
    assert(body.getObjectByName('WeaponMount').visible);
  }
  body.position.set(0,0,0);body.rotation.y=0;scene.updateMatrixWorld(true);
  for(const key of 'QCEX'){
    const action=wardenTake(key,true),cues=wardenCues(action);
    const times=id=>cues.filter(c=>c.id===id).map(c=>c.at);
    assert.deepEqual(times('impact'),[action.contact]);
    if(key==='Q'){
      assert.deepEqual(times('switch'),[action.contact+recast]);
      assert.deepEqual(times('zap'),intercepts.map(t=>action.contact+t));
    }
    if(key==='E')assert.deepEqual(times('scan'),[action.contact+(crossing+.65)]);
    if(key==='X'){
      assert.deepEqual(times('pulse'),[action.contact+6]);
      assert.equal(times('alarm').length,8);
    }
    for(const channel of wardenSound(action,16000)){
      assert.ok(channel.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
      for(const time of times('impact').concat(times('pulse'),times('zap'))){
        const start=Math.round(time*16000);
        assert.ok(channel.subarray(start,start+1600).some(x=>Math.abs(x)>.08));
      }
    }
    for(const first of [true,false])for(const perform of [false,true]){
      hands.visible=first;body.visible=!first;
      const take=wardenTake(key,perform),cam=new T.PerspectiveCamera(36,1,.015,120);
      const weapon=(first?hands:body).getObjectByName(first?'USP':'WeaponMount'),initial=weapon.visible;
      const stage=wardenStage(scene,body,hands,first,take);
      const device=scene.children.find(o=>o.name==='Warden_'+key);
      const sample=age=>{
        const dt=age-take.age;
        take.advance(dt);stage.update(dt);
        cam.position.set(2,1.65,-1.85);stage.follow(cam,new T.Vector3(0,.92,-.1));
        scene.updateMatrixWorld(true);
        assert.ok(cam.position.toArray().every(Number.isFinite));
        assert.equal(weapon.visible,false);
        // Recasting after placement has a separate two-hand button gesture.
        if(key!=='Q'||take.landed<0)checkFreeHand(key,first);
        assert.ok(device.matrixWorld.elements.every(Number.isFinite));
        if(first) for(const side of 'LR') {
          const {bones}=hands.getObjectByName('WardenGlove'+side).skeleton;
          for(const joint of bones) if(/0[123][LR]$/.test(joint.name)) {
            assert(Math.abs(joint.quaternion.w)>=Math.cos(40*Math.PI/180)-1e-6,
              key+' '+age+' '+joint.name+' over 80 degrees');
          }
        }
        return device.getWorldPosition(new T.Vector3());
      };
      sample(.43);sample(.9);
      if(first && !perform) {
        if(key==='Q'){
          // Measure visible geometry in the hands camera, excluding the glove.
          const lens=new T.PerspectiveCamera(60,16/9,.025,3),bounds=new T.Box3(),p=new T.Vector3();
          device.traverseVisible(mesh=>{
            if(mesh.isMesh)for(let j=0;j<mesh.geometry.attributes.position.count;j++){
              mesh.getVertexPosition(j,p).applyMatrix4(mesh.matrixWorld);
              bounds.expandByPoint(p.project(lens));
            }
          });
          assert.ok(bounds.min.x>0 && bounds.max.x<1 && bounds.min.y>-1);
          assert.ok(bounds.getSize(p).y/2<.37,'Q covers less than 37% of the screen height');
        }
        const check=gripSurface(device,'device');
        for(const side of key==='X'?'LR':'R') {
          const glove=hands.getObjectByName('WardenGlove'+side);
          const {collisions,gap}=check(glove);
          if(key==='C') {
            // Surface contact alone can leave all five fingers fanned
            // across one side of the canister. Check the opposing grip.
            const pad=name=>{
              const joint=glove.skeleton.getBoneByName('Glove_'+name+'03R');
              return device.worldToLocal(joint.localToWorld(new T.Vector3(0,.016,0)));
            };
            const fingers=['index','middle','ring','little'].map(pad);
            assert(pad('thumb').z>0 && fingers.every(p=>p.z<0));
            assert(fingers.slice(1).every((p,i)=>p.y<fingers[i].y));
          }
          assert.deepEqual(collisions,{},key+' '+side+' '+JSON.stringify(collisions));
          for(const finger of ['wrist','thumb','index','middle','ring','little'])
            assert.ok(gap[finger]<.003,key+' '+side+' '+finger+' '+gap[finger]);
        }
      }
      const wrist=(first?hands:body).getObjectByName(first?'wristR':'R_Hand');
      assert.ok(wrist.getWorldPosition(new T.Vector3()).distanceTo(device.position)<.24,key);
      if(!perform){
        sample(20);
        assert.equal(device.visible,true);
        assert.ok(!wardenCues(take).some(e=>e.id==='impact'));
      }else{
        const before=sample(take.release-.00001),launch=sample(take.release+.00001);
        assert.ok(before.distanceTo(launch)<.003);
        assert.ok(launch.distanceTo(sample(take.contact-.0001))>1);
        assert.equal(device.visible,true);
        sample(take.contact+.0001);
        assert.equal(device.visible,false);
        sample(take.contact+1.24);sample(take.duration-.6);
        assert.equal(take.advance(.7),true);
      }
      stage.dispose();
      assert.equal(weapon.visible,initial);
      assert.deepEqual(scene.children,[body,hands]);
    }
  }
});

test('Warden audio uses a continuous clock on slow frames, resumes at the right sample and stops on weapon swap',
 {skip:!module.registerHooks&&'Three import map requires Node 22.15+'},async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hook=module.registerHooks({resolve(id,context,next){return next(id==='three'?three:id,context);}});
  const {wardenPlayer}=await import('../src/audio/warden-audio.js');
  const {wardenTake}=await import('../src/agents/warden/warden-motion.js');
  const sources=[],clock={currentTime:0,state:'running',
    createBuffer:(n,s,r)=>({duration:s/r,copyToChannel(){}}),
    createBufferSource(){
      const node={connect(){},disconnect(){},playbackRate:{},
        start(at,offset){this.offset=offset;},stop(){this.stopped=true;}};
      sources.push(node);return node;
    }
  };
  globalThis.AudioContext=class {constructor(){return clock;}};
  globalThis.window={AudioContext};
  t.after(()=>{hook.deregister();delete globalThis.window;delete globalThis.AudioContext;});
  const player=wardenPlayer(),take=wardenTake('Q',true);
  player.unlock();player.update(take,1,false);
  clock.currentTime=.55;
  take.advance(player.elapsed(take,.1));
  player.update(take,1,false);
  assert.equal(sources.length,1);assert.equal(take.age,.55);
  player.update(take,1,true);assert.ok(sources[0].stopped);
  clock.currentTime=4;player.update(take,.5,false);
  assert.equal(sources[1].offset,.55);assert.equal(sources[1].playbackRate.value,.5);
  clock.currentTime=5;assert.equal(player.elapsed(take,.1),.5);
  player.update(null,1,false);assert.ok(sources[1].stopped);
});
