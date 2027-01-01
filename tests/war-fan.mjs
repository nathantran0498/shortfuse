import test from 'node:test';
import assert from 'node:assert/strict';
import * as module from 'node:module';
import {readFileSync} from 'node:fs';
import {Quaternion,Vector3,AnimationMixer,LoopOnce,PerspectiveCamera} from '../vendor/three.module.min.js';
import {rewindInspect} from '../src/weapons/rewind-inspect.js';
import {swayWeapon} from '../src/agents/locomotion.js';
import {gripSurface} from './grip-surface.js';
import {createHandMotion,strikes} from '../src/agents/hand-motion.js';
import {fanOpen,fanPose,fanJoints,spreadFan,fanInspectTime} from '../src/weapons/war-fan.js';

test('The closing stroke stays shut through impact and the recovery fans out',()=>{
  assert.equal(fanOpen('KnifeDraw',0),0);
  assert.equal(fanOpen('KnifeDraw',.59),1);
  assert.equal(fanOpen('Stab',0),1);
  for(const t of [.189,strikes.Stab.impact,.45])assert.equal(fanOpen('Stab',t),0);
  for(let i=0;i<43;i++)assert(fanOpen('Stab',.46+i*.01)<=fanOpen('Stab',.47+i*.01));
  assert.equal(fanOpen('Stab',.9),1);
  assert.equal(fanOpen('KnifeInspect',.31),0);
  assert.equal(fanOpen('KnifeInspect',.87),1);
  const pose=t=>{
    const p=new Vector3();
    fanPose('KnifeInspect',t,1,true,p,new Quaternion());
    return p.y;
  };
  assert(pose(1.30)-pose(1.63)>.038);
  assert(pose(1.967)-pose(2.30)>.038);
});

test('The fan crosses the reticle on both diagonal cuts at the stock contact time',()=>{
  for(const [action,side] of [['Slash',1],['Slash',-1],['Stab',1]]){
    function tip(dt){
      const p=new Vector3(),q=new Quaternion();
      fanPose(action,strikes[action].impact+dt,side,true,p,q);
      return new Vector3(0,.326,0).applyQuaternion(q).add(p);
    }
    const pos=tip(0),travel=tip(.02).sub(tip(-.02));
    assert(Math.hypot(pos.x,pos.y)<.004);
    assert(travel.y<-.09);
    if(action==='Slash')assert(travel.x*side<-.25);
  }
});

test('Festival Dance folds to parallel ribs, mirrors the action and detaches its glints',
  {skip:!module.registerHooks},async t=>{
    const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
    const hook=module.registerHooks({resolve(id,context,next){return next(id==='three'?three:id,context);}});
    globalThis.self=globalThis;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
    const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
    const {fitWeapon}=await import('../src/weapons/armory-models.js');
    const load=name=>{
      const raw=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
      return new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
    };
    const fan=await load('Gilded-Spring-War-Fan'),hands=await load('Hands'),driver=await load('WeaponDriver');
    const skin=fan.scene.getObjectByName('WarFan'),library={skins:{dagger:skin}};
    const external=fanJoints(skin);
    // The approved fan has a hinge and a cord, with no extra handle.
    const pivot=skin.getObjectByName('Pivot_Plum');
    assert(pivot && external.bail);
    assert.equal(pivot.getWorldPosition(new Vector3()).length(),0);
    assert.equal(external.ribs.filter(j=>j.outer).length,2);
    let faces=0;
    skin.traverse(o=>{
      assert(!/haft|shaft|handle|grip/i.test(o.name));
      if(o.isMesh && !o.name.startsWith('Glint_'))faces+=o.geometry.index.count/3;
    });
    assert.equal(faces,96270);

    assert.deepEqual(fan.animations.map(c=>c.name),['Fold','Equip','Light_RL','Light_LR','Heavy','Inspect']);
    const mixer=new AnimationMixer(fan.scene),anim=mixer.clipAction(fan.animations[0]);
    anim.setLoop(LoopOnce,1);anim.clampWhenFinished=true;anim.play();mixer.update(1);
    for(const {hinge} of external.ribs)assert(hinge.quaternion.angleTo(new Quaternion())<1e-5);
    mixer.stopAllAction();
    const body=createHandMotion(driver),view=createHandMotion(hands,body);
    for(const rig of [hands,driver])fitWeapon(rig.scene,'dagger',library);
    const {sleeves,dress}=await import('../src/agents/uniforms.js');
    const joints=fanJoints(hands.scene);
    // Spectator and player rigs can receive the skin before their arms.
    view.play('KnifeHold');
    const mount=hands.scene.getObjectByName('WarFan');
    assert.equal(hands.scene.getObjectByName('Dagger').userData.fanSpread,0);
    assert(mount.position.y<-.06);
    const bruma=await load('BrumaArms');
    sleeves(hands.scene,'Bruma',bruma);
    view.advance(.01);
    assert.equal(mount.position.y,0);
    assert.equal(hands.scene.getObjectByName('Dagger').userData.fanSpread,1);
    spreadFan(joints,0);
    assert.equal(new Set(joints.ribs.map(r=>r.hinge.position.x)).size,12);
    for(const [i,r] of joints.ribs.entries()){
      assert(Math.abs(r.hinge.rotation.z)<1e-6);
      assert(Math.abs(r.hinge.position.x+joints.ribs[11-i].hinge.position.x)<1e-6);
    }
    view.play('KnifeDraw',.59-.001);
    assert(Math.abs(joints.ribs[0].hinge.rotation.z-71.5*Math.PI/180)<1e-6);
    view.advance(.01);body.advance(.01);
    const inspect=rewindInspect(hands.scene),world=rewindInspect(driver.scene);
    const bodyTime=body.time;
    assert(!world.begin(body));
    assert(!world.pose(.31,'dagger'));
    assert(inspect.begin(view));
    assert.equal(body.time,bodyTime);
    assert.equal(body.active,'KnifeHold');
    assert.equal(view.active,'KnifeHold');
    inspect.advance(view,.31,false);
    const restore=inspect.show();
    assert(Math.abs(joints.ribs[11].hinge.rotation.z)<1e-6);
    assert.equal(body.active,'KnifeHold');
    assert.equal(view.active,'KnifeHold');
    restore();
    assert(Math.abs(joints.ribs[11].hinge.rotation.z)>1);
    inspect.advance(view,fanInspectTime,false);
    assert(!inspect.show());
    assert(inspect.begin(view));
    inspect.advance(view,.31,true);
    assert(!inspect.show());
    for(const [heavy,expected] of [[false,1],[false,-1],[true,-1]]){
      assert(inspect.begin(view));
      assert(view.attack(heavy));assert.equal(view.slashSide,expected);assert.equal(body.slashSide,expected);
      inspect.advance(view,.01,false);
      assert(!inspect.show());
      const strike=heavy?strikes.Stab:strikes.Slash;
      assert.equal(view.advance(strike.impact),strike);
      if(heavy)assert(Math.abs(joints.ribs[11].hinge.rotation.z)<1e-6);
      view.advance(1);body.advance(1);
    }
    assert(hands.scene.getObjectByName('FestivalGlints'));
    assert(!driver.scene.getObjectByName('FestivalGlints'));
    fitWeapon(hands.scene,'dagger',{});
    assert(!hands.scene.getObjectByName('FestivalGlints'));
    assert(!hands.scene.getObjectByName('WarFan'));
    assert(!inspect.begin(view));
    fitWeapon(hands.scene,'dagger',{skins:{dagger:{name:'UnknownMelee'}}});
    assert(!view.hatchet && !view.keris && !view.warFan);

    // Use the production skinned models. The thumb and a finger behind the
    // pivot should stay close to the metal throughout the changing spread.
    const {heroes}=await import('../src/agents/agents.js');
    const {createScout}=await import('../src/agents/scout.js');
    const arms=(await load('Hands')),first=createHandMotion(arms);
    const actor=createScout(await load('WeaponDriver')),local=rewindInspect(arms.scene);
    for(const rig of [arms.scene,actor.scene])fitWeapon(rig,'dagger',library);
    sleeves(arms.scene,'Bruma',bruma);
    // Keep the blade to the right of the sight even on the leftmost
    // running step. Project the actual ribs, pleats and horns at gameplay FOV.
    first.play('KnifeHold',.45);
    swayWeapon(arms.scene,-Math.PI/2,1);
    arms.scene.updateMatrixWorld(true);
    const camera=new PerspectiveCamera(60,16/9,.02,3),v=new Vector3();
    let minX=Infinity,maxX=-Infinity;
    arms.scene.getObjectByName('WarFan').traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      const positions=mesh.geometry.attributes.position;
      for(let i=0;i<positions.count;i++){
        v.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld).project(camera);
        minX=Math.min(minX,v.x);
        maxX=Math.max(maxX,v.x);
      }
    });
    assert(minX>.085 && maxX<1 && maxX>minX && maxX-minX<.7,'clear reticle and compact fan');
    swayWeapon(arms.scene,0,0);

    for(const hero of heroes){
      dress(actor.scene,await load(hero),hero);
      sleeves(arms.scene,hero,await load(hero+'Arms'));
      const wrist=arms.scene.getObjectByName(hero+'GloveR').skeleton.getBoneByName('Glove_wristR');
      const samples=[['KnifeHold',0],['KnifeDraw',.267],['Stab',.2],['Slash',.14,1],
        ['Slash',.14,-1],['Slash',.25,-1],['Stab',.34],['Stab',.63],['KnifeInspect',.31],['KnifeInspect',1.95]];
      for(const [action,time,side=1] of samples){
        const inspecting=action==='KnifeInspect';
        actor.motion.play(inspecting?'KnifeHold':action,time,side);
        first.mirror(actor.motion);
        const undo=inspecting?local.pose(time,'dagger'):null;
        actor.scene.userData.deform.pose(.24,actor.motion);
        if(inspecting){
          assert.equal(actor.scene.getObjectByName('Dagger').userData.fanSpread,1);
          assert.equal(arms.scene.getObjectByName('Dagger').userData.fanSpread,fanOpen(action,time));
        }
        for(const rig of [arms.scene,actor.scene]){
          rig.updateMatrixWorld(true);
          if(rig===arms.scene){
            assert(wrist.quaternion.angleTo(new Quaternion())<=.56001,hero+' wrist '+[action,time,side]);
          }
          const surface=gripSurface(rig.getObjectByName('Dagger'),'rear');
          for(const hand of 'RL'){
            const mesh=rig===arms.scene?rig.getObjectByName(hero+'Glove'+hand):
              rig.userData.outfit.getObjectByName(hero==='Amore'?'AmorePart'+(hand==='R'?10:9):hero);
            const {collisions,gap}=surface(mesh,hand);
            const label=[hero,rig===arms.scene?'view':'body',hand,action,time,side].join(' ');
            assert.deepEqual(collisions,{},label);
            if(hand==='L') continue;
            assert((gap.thumb??gap.Thumb)<.003,label+' thumb');
            assert(Math.min(gap.little??gap.Pinky,gap.ring??gap.Ring??Infinity)<.005,label+' grip');
          }
        }
        undo?.();
      }
    }
  });
