import {checkArmIsolation} from './garment-check.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as module from 'node:module';
import * as T from '../vendor/three.module.min.js';
import {enemyFor,enemyMask} from '../enemy-outline.js';

test('Only live opponents are marked, including the observer’s paranoia and side swaps',()=>{
  const eye={hp:100,team:1,kit:{}},ally={hp:100,team:1},foe={hp:100,team:0};
  assert(!enemyFor(eye,eye));
  assert(!enemyFor(eye,ally));
  assert(enemyFor(eye,foe));
  eye.kit.paranoia=1;
  assert(enemyFor(eye,ally));
  assert(!enemyFor(eye,eye));
  eye.kit.paranoia=0;
  eye.team=0;
  assert(!enemyFor(eye,foe));
  assert(enemyFor(eye,ally));
  ally.hp=0;
  assert(!enemyFor(eye,ally));
  const source=new T.MeshStandardMaterial({color:0x907452});
  const model=new T.Mesh(new T.BoxGeometry(),source),other=model.clone();
  for(const screen of [true,false]) {
    const mask=enemyMask(screen);
    model.visible=false;mask.add(model);
    assert(!mask.enabled);
    model.visible=true;mask.add(model);
    assert(mask.enabled);
    assert.notEqual(model.material,source);
    assert.equal(other.material,source);
    assert.equal(model.material.color.getHex(),source.color.getHex());
    mask.restore();
    assert.equal(model.material,source);
  }
});

for(const hero of ['Vitra','Scout','Coda','Amore','Speare','Myth','Suture','Bastion','Dune','Miro']) test(hero+' uses an independent native skeleton, one live weapon, and no extra hands',
  {skip:!module.registerHooks && 'Node 22.15+ required for the Three.js import map'},async t=>{
    const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
    const hook=module.registerHooks({resolve(id,context,next){return next(id==='three'?three:id,context);}});
    globalThis.self=globalThis;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
    const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
    const {createScout}=await import('../scout.js');
    const {dress}=await import('../uniforms.js');
    const {castMotion}=await import('../cast-motion.js');
    const loader=new GLTFLoader();
    const load=name=>{
      const b=readFileSync(new URL('../models/'+name+'.glb',import.meta.url));
      return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
    };
    const [control,asset]=await Promise.all(['Scout',hero==='Scout'?'ScoutNative':hero].map(load));
    const actors=[0,1].map(team=>{
      const actor=createScout(control,team);
      dress(actor.scene,asset,hero,team);
      return actor;
    });
    const [{scene,motion},other]=actors;
    const d=scene.userData.deform,head=d.root.getObjectByName('Head');
    assert.equal(d.skeleton.bones.length,hero==='Amore'?85:['Dune','Miro'].includes(hero)?84:78);
    assert.notEqual(head,other.scene.userData.deform.root.getObjectByName('Head'));
    assert.equal(scene.getObjectByName(hero).material,other.scene.getObjectByName(hero).material);
    const parts=[];
    scene.traverseVisible(m=>{if(m.isSkinnedMesh||m.name==='Presentation') parts.push(m.name);});
    if(hero!=='Amore') assert.deepEqual(parts.sort(),[hero,'Presentation'].sort());
    else {
      assert.equal(parts.length,15);
      assert(parts.includes('Presentation') && parts.filter(n=>n.startsWith('Amore')).length===14);
      // Neither panel may be pulled by a finger or a leg on the new scan.
      for(const id of [0,12]) {
        const mesh=scene.getObjectByName('AmorePart'+id);
        const a=mesh.geometry.attributes;
        const used=new Set();
        for(let i=0;i<a.skinIndex.count;i++) for(const get of ['getX','getY','getZ','getW']) {
          if(a.skinWeight[get](i)>0) used.add(a.skinIndex[get](i));
        }
        assert.equal(used.size,4);
        for(const j of used) assert(/^(Pelvis|[LR]_Train[0-2])$/.test(mesh.skeleton.bones[j].name));
      }
    }
    if(hero==='Vitra') checkArmIsolation(asset,hero,{waist:.61,below:.395});
    if(hero==='Scout') {
      checkArmIsolation(asset,hero,{waist:.60,below:.37});
      // The housing is pre-rotated inside a non-uniformly scaled grip.
      // Check its actual barrel axis, both during aim and on release.
      const rig=other.scene,gesture=castMotion('laser');
      const barrel=rig.getObjectByName('Gadget_X');
      rig.getObjectByName('Chest').rotation.x=0;
      for(let i=0;i<72;i++) {
        if(i===60) gesture.commit();
        gesture.advance(.01,()=>true);
        rig.userData.deform.pose(.01,other.motion,0,0,{key:'X',gesture});
        if(i===59 || i===71) {
          rig.updateMatrixWorld(true);
          const direction=new T.Vector3(0,0,-1).transformDirection(barrel.matrixWorld);
          assert(direction.z<-.998,'Scout laser points away from the crosshair');
          assert(rig.getObjectByName('Scout_X').visible);
        }
      }
    }
    if(hero==='Bastion') checkArmIsolation(asset,hero,{waist:.55,below:.37});
    if(hero==='Miro') checkArmIsolation(asset,hero,{waist:.54,below:.37,freePanel:true});
    if(hero==='Dune') checkArmIsolation(asset,hero,{waist:.55,below:.37,freePanel:true});
    const world=o=>o.getWorldPosition(new T.Vector3());
    const joint=d.root.getObjectByName('R_Hand'),mount=scene.getObjectByName('WeaponMount');
    function verify() {
      scene.updateMatrixWorld(true);
      assert(mount.matrixWorld.elements.every(Number.isFinite));
      assert(d.skeleton.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)));
    }
    const standing=world(head).y;
    d.travel(.3,0,1);d.pose(.3,motion,1);verify();
    assert(standing-world(head).y>.39);
    assert(world(d.root.getObjectByName('R_Calf')).y<.15);
    assert(world(d.root.getObjectByName('L_Calf')).y>.35);
    for(const id of ['ak','mp5','acr','m700','m1a']) {
      motion.weaponId=id;
      for(const active of ['AKDraw','AKFire','AKReload']) {
        motion.play(active);
        for(let i=0;i<26;i++) {
          actors[0].update(.1,i<10?5:0,0);
          d.pose(.1,motion);
          verify();
          assert(world(joint).distanceTo(world(mount))<.86);
        }
      }
    }
    if(hero==='Amore') {
      d.pose(.25,{slot:2},0,0,null,0,3.5);verify();
      assert(!mount.visible && scene.getObjectByName('Amore_Q').visible);
      d.pose(.05,{slot:2,active:'Fire',time:.05},0,0,null,0,3.45);verify();
      assert(mount.visible);
      d.pose(.1,{slot:2},0,0,null,0,3.35);verify();
      assert(mount.visible,'a cancelled spray must not reappear after a shot');
    }
    if(hero==='Bastion') {
      const kit={armor:5.72};
      d.travel(.2,0,0);
      d.pose(.16,{slot:2},0,0,null,0,0,null,kit);verify();
      assert(mount.visible);
      const hands=new T.Group();
      d.viewSway(hands,0);
      assert(hands.position.y<-.012);
      d.pose(.06,{slot:2,active:'Fire',time:.06},0,0,null,0,0,null,kit);verify();
      assert(mount.visible);
      d.reset();
    }
    if(hero==='Myth') {
      const kit={flight:0,haste:0,boost:false};
      const step=(dt,height=0,action={slot:2})=>{
        d.travel(dt,0,0);
        d.pose(dt,action,0,height,null,0,0,null,kit);
        verify();
        assert(mount.visible,'instant abilities leave the weapon equipped');
      };
      const gear=scene.userData.power;
      assert.equal(gear.length,4);
      for(const mesh of gear) {
        assert(!mesh.visible);
        let parent=mesh;
        while(parent && parent!==d.root) parent=parent.parent;
        assert(parent,'gauntlets must follow the native bones');
      }
      step(.3);
      kit.flight=.09;step(.24);
      assert(world(head).y<standing-.13,'load both legs before takeoff');
      kit.flight=0;
      for(let i=0;i<18;i++) step(1/30,3.2);
      assert(world(head).y<standing+.1,'physics already owns the jump arc');
      const left=world(d.root.getObjectByName('L_Calf'));
      const right=world(d.root.getObjectByName('R_Calf'));
      assert(left.y>right.y+.18,'the forward knee should tuck on ascent');
      step(.07);
      assert(world(head).y<standing-.1,'absorb landing on an elevated surface');
      step(.35);
      assert(Math.abs(world(head).y-standing)<.02);
      kit.boost=true;
      step(.015);step(.29);
      const fp=new T.Group();
      d.viewSway(fp,0);assert(fp.rotation.z<-.12);
      step(.08,0,{slot:2,active:'Fire',time:.06});
      kit.haste=6;step(.8);kit.haste=5.77;step(.23);
      d.reset();
    }
    if(hero==='Speare') {
      const {createDashView}=await import('../speare-dash.js');
      const {startDash,advanceDash}=await import('../speare.js');
      const fp=createDashView((await load('Hands')).scene);
      const p={model:actors[0],motion,kit:{},x:0,z:0,hp:100};
      startDash(p,0,new Set(['KeyA','KeyW']));
      const rig=fp.rig;
      for(let i=0;i<6;i++) {
        advanceDash(p,{move(p,x,z){p.x+=x;p.z+=z;}},1/30);
        d.pose(1/30,motion,0,0,null,0,0,p.kit.dash);verify();
        assert(!mount.visible);
        assert(!scene.getObjectByName('Speare_Q').parent.visible);
        fp.pose(p.kit.dash.elapsed);
        rig.updateMatrixWorld(true);
        for(const side of ['L','R']) assert(world(rig.getObjectByName('wrist'+side)).z<-.2);
        for(const name of ['USP','AK47','Dagger']) assert(!rig.getObjectByName(name));
      }
      assert(world(head).y<standing-.11);
      advanceDash(p,{move(){}},1/30);
      d.pose(.1,motion);verify();
      assert(!p.kit.dash && mount.visible);
    }
    const skills=hero==='Vitra'?{C:'prism',X:'optic'}:hero==='Scout'?{Q:'satchel',C:'drone',E:'trap',X:'laser'}:hero==='Miro'?{Q:'alarm',C:'grenade',E:'camera',X:'lock'}:hero==='Dune'?{Q:'sandwall',C:'quicksand',E:'sandorb',X:'sandstorm'}:hero==='Bastion'?{C:'wall',E:'smoke',X:'barrage'}:hero==='Suture'?{Q:'warp',C:'rift',E:'tether',X:'echo'}:hero==='Myth'?{C:'flash'}:hero==='Speare'?{Q:'shockorb',C:'scrambler',X:'surge'}:hero==='Coda'?{Q:'footdisc',C:'interrupter',E:'sensor',X:'aftershock'}:{C:'atomizer',E:'perfume',X:'wild'};
    for(const [key,kind] of Object.entries(skills)) {
      const gesture=castMotion(kind);
      for(let i=0;i<60;i++) {
        if(i===35) gesture.commit();
        gesture.advance(.03,()=>true);
        d.pose(.03,motion,0,0,{key,gesture});verify();
        if(hero==='Bastion' && key!=='C' && i===39) {
          const screen=scene.getObjectByName('Bastion_'+key);
          const tip=d.root.getObjectByName('R_Index3').localToWorld(new T.Vector3(0,.025/1.82,0));
          assert(world(screen).distanceTo(tip)<.046,'finger misses wrist display');
          assert(world(screen).distanceTo(world(d.root.getObjectByName('L_Hand')))<.092);
        }
        if(hero!=='Coda' && i===30) {
          const device=scene.getObjectByName(hero+'_'+key);
          assert(!mount.visible && device.visible);
          const grip=(hero==='Suture'||hero==='Bastion') && (key==='E'||key==='X')?d.root.getObjectByName('L_Hand'):joint;
          assert(world(device).distanceTo(world(grip))<.26);
          if(hero==='Suture' && key==='E') {
            const thread=device.getObjectByName('Gadget_E').children.at(-1);
            const end=thread.localToWorld(new T.Vector3(0,.5,0));
            for(const finger of ['R_Index3','R_Thumb3']) {
              assert(end.distanceTo(world(d.root.getObjectByName(finger)))<.065);
            }
          }
        }
      }
    }
    for(const side of ['Left','Right','Front','Back']) {
      d.hit('HitHead',side);d.pose(.25,motion);d.pose(1.4,motion);d.pose(.1,motion);verify();
      assert(world(head).y<.55);
      d.reset();
    }
    dress(scene,null,'Scout',0);
    if(hero==='Scout') {
      assert(scene.getObjectByName('Scout').visible);
      assert.equal(scene.getObjectByName('ScoutControl'),undefined);
      assert.equal(scene.userData.controls.bones.length,61);
    } else assert.equal(scene.getObjectByName(hero),undefined);
    assert(scene.getObjectByName('HandL').visible && mount.matrixAutoUpdate);
    if(hero==='Scout') {
      dress(scene,asset,hero);
      assert.equal(scene.getObjectByName('Scout').skeleton.bones.length,78);
      assert(!scene.getObjectByName('ScoutControl').visible);
      const visible=[];
      scene.traverseVisible(m=>{if(m.isSkinnedMesh) visible.push(m.name);});
      assert.deepEqual(visible,['Scout']);
    }
  });
