import {gripSurface} from './grip-surface.js';
import {createHitZones} from '../src/agents/hit-zones.js';
import {checkArmIsolation} from './garment-check.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as module from 'node:module';
import * as T from '../vendor/three.module.min.js';
import {enemyFor,enemyMask} from '../src/effects/enemy-outline.js';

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

for(const hero of ['Warden','Bruma','Vitra','Scout','Coda','Amore','Speare','Myth','Suture','Bastion','Dune','Miro']) test(hero+' uses an independent native skeleton, one live weapon, and no extra hands',
  {skip:!module.registerHooks && 'Node 22.15+ required for the Three.js import map'},async t=>{
    const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
    const hook=module.registerHooks({resolve(id,context,next){return next(id==='three'?three:id,context);}});
    globalThis.self=globalThis;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
    const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
    const {createScout}=await import('../src/agents/scout.js');
    const {dress}=await import('../src/agents/uniforms.js');
    const {castMotion}=await import('../src/agents/cast-motion.js');
    const loader=new GLTFLoader();
    const load=name=>{
      const b=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
      return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
    };
    const [control,asset]=await Promise.all(['WeaponDriver',hero].map(load));
    const actors=[0,1].map(team=>{
      const actor=createScout(control,team);
      dress(actor.scene,asset,hero,team);
      return actor;
    });
    const world=o=>o.getWorldPosition(new T.Vector3());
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
    if(hero==='Bruma') checkArmIsolation(asset,hero,{waist:.61,below:.395});
    if(hero==='Vitra') checkArmIsolation(asset,hero,{waist:.61,below:.395});
    if(hero==='Scout') {
      checkArmIsolation(asset,hero,{waist:.60,below:.37});
      // The housing is pre-rotated inside a non-uniformly scaled grip.
      // Check its actual barrel axis, both during aim and on release.
      const rig=other.scene,gesture=castMotion('laser');
      const barrel=rig.getObjectByName('Gadget_X');
      rig.getObjectByName('Chest').rotation.x=0;
      for(let i=0;i<=210;i++) {
        if(i===60) gesture.commit();
        gesture.advance(.01,()=>true);
        rig.userData.deform.pose(.01,other.motion,0,0,{key:'X',gesture});
        if(i===59 || i===71 || i===180 || i===209) {
          rig.updateMatrixWorld(true);
          const direction=new T.Vector3(0,0,-1).transformDirection(barrel.matrixWorld);
          assert(direction.z<-.998,'Scout laser points away from the crosshair');
          assert(rig.getObjectByName('Scout_X').visible);
          const trigger=barrel.getObjectByName('Trigger').getWorldPosition(new T.Vector3());
          const tip=rig.getObjectByName('R_Index3').getWorldPosition(new T.Vector3());
          assert(tip.distanceTo(trigger)<.05);
          const palm=rig.getObjectByName('L_Index1').getWorldPosition(new T.Vector3());
          const support=barrel.getObjectByName('Foregrip').getWorldPosition(new T.Vector3());
          assert(palm.distanceTo(support)<.06);
          assert(!rig.getObjectByName('WeaponMount').visible);
        }
      }
    }
    if(hero==='Scout') {
      const rig=other.scene,d=rig.userData.deform;
      d.reset();
      const gesture=castMotion('satchel');
      const arm=rig.getObjectByName('R_Hand'),bag=rig.getObjectByName('Scout_Q');
      for(let i=0;i<92;i++) {
        if(i===60) gesture.commit();
        gesture.advance(.01,()=>true);
        d.pose(.01,other.motion,0,0,{key:'Q',gesture});
        if(i===59) {
          assert(bag.visible);
          assert(world(bag).distanceTo(world(arm))<.16);
        }
        if(i>=60) {
          assert(!bag.visible,'no second satchel on the hand');
          assert(world(arm).z<-.12,'no backswing after release');
        }
        if(i===70) assert(world(arm).z<-.4,'follow through toward the throw');
      }
      const tablet=rig.getObjectByName('DroneTablet');
      for(const age of [.2,.5,3,7.98]) {
        d.pose(.1,other.motion,0,0,null,0,0,null,null,{kind:'drone',age});
        assert(tablet.visible && tablet.parent.visible);
        assert(!rig.getObjectByName('WeaponMount').visible);
        for(const side of ['L','R']) {
          const thumb=rig.getObjectByName(side+'_Thumb3').getWorldPosition(new T.Vector3());
          assert(tablet.getWorldPosition(new T.Vector3()).distanceTo(thumb)<.16);
        }
      }
      d.pose(.1,other.motion);
      assert(!tablet.parent.visible && rig.getObjectByName('WeaponMount').visible);
    }
    if(hero==='Bastion') checkArmIsolation(asset,hero,{waist:.55,below:.37});
    if(hero==='Miro') checkArmIsolation(asset,hero,{waist:.54,below:.37,freePanel:true});
    if(hero==='Dune') checkArmIsolation(asset,hero,{waist:.55,below:.37,freePanel:true});
    const joint=d.root.getObjectByName('R_Hand'),mount=scene.getObjectByName('WeaponMount');
    function verify() {
      scene.updateMatrixWorld(true);
      assert(mount.matrixWorld.elements.every(Number.isFinite));
      assert(d.skeleton.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)));
    }
    if(hero==='Miro') {
      const phone=scene.getObjectByName('MiroPhone');
      assert(!phone.visible);
      for(const duck of [0,1]) {
        d.travel(.35,0,duck);
        const watch=dt=>d.pose(dt,motion,duck,0,null,0,0,null,{}, {kind:'camera',age:57});
        watch(.01);
        assert(!phone.visible && !mount.visible,'each fresh view starts with a lift');
        watch(.4);verify();
        assert(phone.visible && !mount.visible);
        const normal=new T.Vector3(0,0,1).transformDirection(phone.matrixWorld);
        assert(normal.dot(world(head).sub(world(phone)).normalize())>.88);
        assert(world(joint).distanceTo(world(phone))<.11);
        for(const finger of ['Index','Mid']) {
          const tip=world(d.root.getObjectByName('L_'+finger+'3'));
          const ear=world(head).add(new T.Vector3(-.10,.045,-.04));
          assert(tip.distanceTo(ear)<.048,'two fingers at the left ear');
        }
        const thumb=phone.worldToLocal(world(d.root.getObjectByName('R_Thumb3')));
        assert(thumb.z>.006 && thumb.z<.03,'thumb should stay above the display');
        d.pose(.16,motion,duck);verify();
        assert(!phone.visible && mount.visible,'camera exit restores weapon');
      }
      d.reset();d.travel(.3,0,0);d.pose(.3,motion);
    }
    const standing=world(head).y;
    d.travel(.3,0,1);d.pose(.3,motion,1);verify();
    assert(standing-world(head).y>.39);
    // A two-foot crouch keeps both knees off the floor.
    assert(world(d.root.getObjectByName('R_Calf')).y>.24);
    assert(world(d.root.getObjectByName('L_Calf')).y>.24);
    {
      const bone=n=>d.root.getObjectByName(n),at=n=>world(bone(n));
      const blade=scene.getObjectByName('Dagger');
      d.reset();motion.play('KnifeHold');d.travel(.3,0,0);d.pose(.3,motion);verify();
      const gap=at('L_Hand').y-at('R_Hand').y;
      assert(gap>.032 && gap<.13,hero+' knife guard height '+gap);
      const pad=n=>blade.worldToLocal(at('R_'+n));
      const grip=['Hand','Index3','Mid3','Ring3','Pinky3','Thumb3'].map(n=>[n,pad(n)]);
      const surface=gripSurface(blade,'rear'),contacts={};
      scene.userData.outfit.traverse(mesh=>{
        if(!mesh.isSkinnedMesh || !mesh.name.startsWith(hero)) return;
        const check=surface(mesh);
        assert.deepEqual(check.collisions,{},hero+' knife intersects '+JSON.stringify(check.collisions));
        for(const [finger,space] of Object.entries(check.gap))
          contacts[finger]=Math.min(contacts[finger]??Infinity,space);
      });
      for(const digit of ['Index','Mid','Ring','Pinky','Thumb'])
        assert(contacts[digit]<.002,hero+' knife '+digit+' clearance '+contacts[digit]);
      const axis=n=>new T.Vector3(0,1,0).transformDirection(bone('R_'+n).matrixWorld);
      for(const finger of ['Index','Mid','Ring','Pinky','Thumb']) for(const j of [1,2])
        assert(axis(finger+j).angleTo(axis(finger+(j+1)))<80*Math.PI/180,hero+' folded '+finger);
      for(const [action,duration] of [['Slash',.45],['Stab',.9]]) for(let i=0;i<30;i++) {
        const duck=i/30,dt=duration/30;
        motion.play(action,dt*i);d.travel(dt,6.35-4.4*duck,duck);d.pose(dt,motion,duck);
        scene.updateMatrixWorld(true);
        for(const [n,p] of grip) assert(p.distanceTo(pad(n))<.0001,hero+' blade slipping during '+action);
        const wrist=at('R_Hand');
        assert(at('R_Mid1').sub(wrist).angleTo(wrist.sub(at('R_Forearm')))<.45,hero+' bent wrist');
      }
      // Test the actual skeleton through a full stride, in both directions.
      for(const [speed,duck,heading] of [[6.35,0,{x:0,z:-6.35/60}],[2.5,0,{x:0,z:1}],[1.95,1,{x:1.95/60,z:0}]]) {
        d.reset();motion.play('Hold');d.pose(.2,motion);
        const feet=['L_Foot','R_Foot'],floor=feet.map(n=>at(n).y),peak=[0,0];
        let back=Infinity,front=-Infinity;
        for(let i=0;i<60;i++) {
          d.travel(1/60,speed,duck,heading);d.pose(1/60,motion,duck);
          const step=at(feet[0])[heading.x?'x':'z'];
          back=Math.min(step,back);front=Math.max(step,front);
          const lift=feet.map((n,k)=>at(n).y-floor[k]);
          for(const k of [0,1]) {
            assert(lift[k]>-.012,hero+' boot under floor');
            peak[k]=Math.max(peak[k],lift[k]);
          }
          if(duck) assert(Math.min(...lift)<.009,hero+' airborne crouch');
          assert(at('L_Foot').x<at('R_Foot').x,hero+' crossed feet');
        }
        assert(front-back>(speed>5?.75:.26),hero+' short stride '+(front-back));
        assert(Math.min(...peak)>(speed>5?.19:.035),hero+' stride did not recover');
      }
      d.reset();d.travel(.3,0,0);d.pose(.3,motion);
    }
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
    for(const id of ['m700','m1a']) {
      motion.weaponId=id;
      for(const time of [.54,.73,1.38,1.68]) {
        motion.play('AKReload',time);
        d.pose(.15,motion);
        const mag=scene.getObjectByName(time<1?'AKMagazine':'AKFreshMagazine');
        const pad=mag.worldToLocal(world(d.root.getObjectByName('L_Index3')));
        assert(Math.abs(pad.z+.048)<.008 && Math.abs(pad.y+(id==='m700'?.046:.054))<.008,
          hero+' '+id+' native hand lost magazine '+pad.toArray());
      }
    }
    // The AK knocks the old box out with the spare. Check both the
    // visible weapon and the skinned fingers, including the moving bolt.
    motion.weaponId='ak';
    const gun=mount.getObjectByName('AK47');
    const spare=gun.getObjectByName('AKFreshMagazine'),empty=gun.getObjectByName('AKMagazine');
    const carrier=gun.getObjectByName('AKCarrier');
    const finger=(side,part)=>part.worldToLocal(world(d.root.getObjectByName(side+'_Index3')));
    const reloadAt=time=>{
      motion.play('AKReload',time);
      d.pose(.16,motion);
      scene.updateMatrixWorld(true);
    };
    // Contact alone can hide an inverted wrist. Follow both arms through
    // the pickup, transfer to the handguard and charging stroke.
    for(const side of ['L','R']) {
      const bone=name=>d.root.getObjectByName(side+'_'+name);
      const fore=bone('Forearm'),hand=bone('Hand'),mid=bone('Mid1'),ring=bone('Ring1');
      let last;
      const begin=side==='L'?15:181,end=side==='L'?200:230;
      for(let tick=begin;tick<=end;tick++) {
        reloadAt(tick/100);
        const wrist=world(hand);
        const palm=world(mid).lerp(world(ring),.5).sub(wrist);
        const bend=palm.angleTo(wrist.sub(world(fore)));
        assert(bend<Math.PI/3,hero+' '+side+' bent wrist at '+tick);
        const rotation=fore.getWorldQuaternion(new T.Quaternion());
        if(last) assert(rotation.angleTo(last)<.25,hero+' '+side+' forearm flipped at '+tick);
        last=rotation;
      }
    }
    let height=Infinity;
    for(const time of [.52,.8,1.01,1.12,1.47,1.55,1.71]) {
      reloadAt(time);
      const pad=finger('L',spare);
      assert.equal(spare.scale.x,1);
      assert(Math.abs(pad.z+.064)<.008 && Math.abs(pad.y+.102)<.008,
        hero+' lost the AK spare at '+time+' '+pad.toArray());
      if(time>=1.01 && time<1.7) {
        assert.equal(empty.scale.x,1);
        assert(world(empty).y<height,hero+' AK spent magazine must fall');
        height=world(empty).y;
      }
    }
    assert.equal(empty.scale.x,0);
    reloadAt(1.8);
    assert.equal(spare.scale.x,0);
    assert.equal(empty.scale.x,1);
    const forward=carrier.position.z;
    for(const time of [2.025,2.08,2.14]) {
      reloadAt(time);
      assert(finger('R',carrier).distanceTo(new T.Vector3(.052,.124,-.085))<.005,hero+' lost AK handle');
      assert(finger('L',gun).distanceTo(new T.Vector3(.031,.089,-.337))<.005,hero+' lost handguard');
    }
    assert(carrier.position.z-forward>.05);
    // Aiming upward must not rotate gravity into the rifle's local Y.
    const chest=scene.getObjectByName('Chest'),pitch=chest.rotation.x;
    chest.rotation.x=.62;
    reloadAt(1.47);
    const drop=world(empty);
    d.pose(.016,motion);
    assert(drop.distanceTo(world(empty))<1e-5,hero+' paused AK magazine drifted');
    assert(drop.y<world(gun).y-.8,hero+' spent magazine followed the muzzle');
    chest.rotation.x=pitch;
    motion.reset();
    if(hero==='Amore') {
      d.pose(.25,{slot:2},0,0,null,0,5.5);verify();
      assert(!mount.visible && scene.getObjectByName('Amore_Q').visible);
      const vial=scene.getObjectByName('CalmAtomizer');
      const pad=scene.getObjectByName('R_Index3').localToWorld(new T.Vector3(0,.008,0));
      assert(vial.worldToLocal(pad).distanceTo(new T.Vector3(0,.064,0))<.012);
      d.pose(.05,{slot:2,active:'Fire',time:.05},0,0,null,0,5.45);verify();
      assert(!mount.visible);
      d.pose(.25,{slot:2},0,0,null,0,5.2);verify();
      assert(mount.visible,'weapon returns after the spray');
    }
    if(hero==='Bastion') {
      const kit={armor:5.72};
      d.travel(.2,0,0);
      d.pose(.16,{slot:2},0,0,null,0,0,null,kit);verify();
      assert(!mount.visible,'the fist replaces the weapon for .34 s');
      const film=scene.getObjectByName('AlloyFilm');
      assert(film.visible && film.skeleton===d.skeleton);
      const y=name=>new T.Vector3().setFromMatrixPosition(d.skeleton.boneInverses[
        d.skeleton.bones.indexOf(d.root.getObjectByName(name))].clone().invert()).applyMatrix4(film.bindMatrixInverse).y;
      const cutoff=film.material.uniforms.collar.value;
      assert(cutoff>y('L_Clavicle') && cutoff<y('NeckTwist01'),'coating must stop below the neck');
      kit.armor=5.66;
      d.pose(.06,{slot:2,active:'Fire',time:.06},0,0,null,0,0,null,kit);verify();
      assert(mount.visible && film.visible);
      kit.armor=0;
      d.pose(.06,{slot:2},0,0,null,0,0,null,kit);verify();
      assert(!film.visible);
      d.reset();
    }
    if(hero==='Myth') {
      const kit={flight:0,haste:0,boost:false};
      const step=(dt,height=0,action={slot:2})=>{
        d.travel(dt,0,0);
        d.pose(dt,action,0,height,null,0,0,null,kit);
        verify();
        assert.equal(mount.visible,!kit.mythGesture);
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
      kit.mythGesture={kind:'haste',age:.19};
      step(.19);
      const wrist=d.root.getObjectByName('R_Hand');
      const ready=world(wrist);
      kit.mythGesture.age=.263;step(.073);
      assert(world(wrist).y<ready.y-.025,'snap down after the pinch');
      kit.mythGesture={kind:'jump',age:.15};step(.15);
      const leftHand=d.root.getObjectByName('L_Hand');
      const span=world(leftHand).distanceTo(world(wrist));
      kit.mythGesture.age=.36;step(.21);
      assert(world(leftHand).distanceTo(world(wrist))>span+.25,'both arms sweep outward');
      kit.boost=true;
      kit.mythGesture={kind:'boost',age:.15};step(.15);
      const cuff=scene.getObjectByName('MythGauntletR');
      const aura=scene.getObjectByName('OverdriveAura');
      assert(aura.visible && aura.material.depthTest && !aura.material.depthWrite);
      const initial=cuff.children[0].scale.y;
      kit.mythGesture.age=.37;step(.22);
      assert(cuff.children[0].scale.y>initial && cuff.children[0].scale.y<.152);
      kit.mythGesture.age=.67;step(.30);
      assert.equal(cuff.children[0].scale.y,.152);
      kit.mythGesture=null;step(.08);
      assert(gear.every(m=>m.visible));
      step(.08,0,{slot:2,active:'Fire',time:.06});
      kit.haste=6;step(.8);kit.haste=5.77;step(.23);
      d.reset();
    }
    if(hero==='Speare') {
      const {createDashView}=await import('../src/agents/speare/speare-dash.js');
      const {startDash,advanceDash}=await import('../src/agents/speare/speare.js');
      const fp=createDashView((await load('Hands')).scene);
      const p={model:actors[0],motion,kit:{},x:0,z:0,hp:100};
      startDash(p,0,new Set(['KeyA','KeyW']));
      const rig=fp.rig;
      for(const side of ['L','R']) {
        const wrist=rig.getObjectByName('wrist'+side);
        function trail(x,z,yaw=0) {
          fp.pose({x,z,elapsed:.11},yaw);
          return world(wrist).clone();
        }
        assert(trail(1,0).x<trail(-1,0).x);
        assert(trail(0,1).z<trail(0,-1).z);
        assert(trail(1,0).distanceTo(trail(0,-1,Math.PI/2))<1e-5);
      }
      for(let i=0;i<6;i++) {
        advanceDash(p,{move(p,x,z){p.x+=x;p.z+=z;}},1/30);
        d.pose(1/30,motion,0,0,null,0,0,p.kit.dash);verify();
        assert(!mount.visible);
        assert(!scene.getObjectByName('Speare_Q').parent.visible);
        fp.pose(p.kit.dash);
        rig.updateMatrixWorld(true);
        for(const side of ['L','R']) assert(world(rig.getObjectByName('wrist'+side)).z<-.2);
        for(const name of ['USP','AK47','Dagger']) assert(!rig.getObjectByName(name));
      }
      assert(world(head).y<standing-.11);
      advanceDash(p,{move(){}},1/30);
      d.pose(.1,motion);verify();
      assert(!p.kit.dash && mount.visible);
    }
    const skills=['Warden','Bruma'].includes(hero)?{}:hero==='Vitra'?{C:'prism',X:'optic'}:hero==='Scout'?{Q:'satchel',C:'drone',E:'trap',X:'laser'}:hero==='Miro'?{Q:'alarm',C:'grenade',E:'camera',X:'lock'}:hero==='Dune'?{Q:'sandwall',C:'quicksand',E:'sandorb',X:'sandstorm'}:hero==='Bastion'?{C:'wall',E:'smoke',X:'barrage'}:hero==='Suture'?{Q:'warp',C:'rift',E:'tether',X:'cocoon'}:hero==='Myth'?{C:'flash'}:hero==='Speare'?{Q:'shockorb',C:'scrambler',X:'surge'}:hero==='Coda'?{Q:'footdisc',C:'interrupter',E:'sensor',X:'aftershock'}:{C:'atomizer',E:'perfume',X:'wild'};
    for(const [key,kind] of Object.entries(skills)) {
      const gesture=castMotion(kind);
      for(let i=0;i<60;i++) {
        if(i===35) gesture.commit();
        gesture.advance(.03,()=>true);
        d.pose(.03,motion,0,0,{key,gesture});verify();
        if(hero==='Amore' && key==='X' && i===24){
          const scent=scene.getObjectByName('Fragrance');
          assert(scent.material.uniforms.time.value>.4 && scene.getObjectByName('Amore_X').visible);
        }
        if(hero==='Speare' && (key==='Q'||key==='C') && i>=18 && !gesture.spent) {
          const twist=scene.getObjectByName('R_ForearmTwist02');
          const hand=scene.getObjectByName('R_Hand');
          const roll=twist.parent.quaternion.clone().multiply(twist.quaternion);
          assert(roll.angleTo(hand.quaternion)<1.12,'avoid pinching the glove at the wrist');
          assert(world(hand).distanceTo(world(scene.getObjectByName('R_Upperarm')))>.18);
        }
        if(gesture.tossing && i>=34) {
          const prop=scene.getObjectByName(hero+'_'+key);
          assert.equal(prop.visible,i===34,kind+' must leave the palm at release');
          assert.equal(gesture.spent,i>=35);
        }
        if(hero==='Bastion' && key!=='C' && i===39) {
          const screen=scene.getObjectByName('Bastion_'+key);
          const contact=key==='E'?d.root.getObjectByName('R_Index3').localToWorld(new T.Vector3(0,.025/1.82,0)):
            world(d.root.getObjectByName('R_Pinky1'));
          assert(world(screen).distanceTo(contact)<.046,'hand misses wrist display');
          assert(world(screen).distanceTo(world(d.root.getObjectByName('L_Hand')))<.092);
        }
        if(hero==='Coda' && key==='X' && i>=35) {
          assert(!mount.visible && scene.getObjectByName('Coda_X').visible);
        }
        if(i===30) {
          const device=scene.getObjectByName(hero+'_'+key);
          assert(!mount.visible && device.visible);
          const grip=(hero==='Suture'||hero==='Bastion') && (key==='E'||key==='X')?d.root.getObjectByName('L_Hand'):joint;
          if(hero==='Dune' && (key==='Q'||key==='X')) {
            const left=world(d.root.getObjectByName('L_Hand')),right=world(grip);
            assert(left.distanceTo(right)>.4);
            assert(world(device).distanceTo(left.lerp(right,.5))<.13,'sand between both palms');
          } else assert(world(device).distanceTo(world(grip))<.26);
          if(hero==='Suture' && (key==='Q'||key==='X')) {
            const centre=world(device),radius=device.getWorldScale(new T.Vector3()).x;
            const v=new T.Vector3();
            let gap=Infinity;
            scene.traverseVisible(mesh=>{
              if(!mesh.isSkinnedMesh) return;
              for(let n=0;n<mesh.geometry.attributes.position.count;n++) {
                mesh.getVertexPosition(n,v).applyMatrix4(mesh.matrixWorld);
                gap=Math.min(gap,v.distanceTo(centre)-radius);
              }
            });
            assert(Number.isFinite(gap) && gap>.01,'keep both hands clear of the floating orb');
          }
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
    // Measure the posed rig in world space, not the unanimated GLB bounds.
    assert(scene.scale.x===scene.scale.y && scene.scale.y===scene.scale.z);
    scene.getObjectByName('Chest').rotation.x=0;
    motion.weaponId='ak';motion.play('AKHold');
    d.reset();d.travel(.4,0,0);d.pose(.4,motion);verify();
    const eye=world(d.root.getObjectByName('L_Eye'));
    assert(Math.abs(eye.y-1.63)<.075,hero+' eye height '+eye.y);
    const bounds=new T.Box3();
    scene.userData.outfit.traverse(mesh=>{
      if(!mesh.isSkinnedMesh || !mesh.name.startsWith(hero)) return;
      mesh.computeBoundingBox();
      bounds.union(mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
    });
    assert(Math.abs(bounds.min.y)<.025,hero+' soles '+bounds.min.y);
    assert(bounds.max.y>1.78 && bounds.max.y<1.87,hero+' height '+bounds.max.y);
    const cast=createHitZones(scene);
    const rayAt=({x,y})=>new T.Ray(new T.Vector3(x,y,-4),new T.Vector3(0,0,1));
    const aimAt=name=>rayAt(world(d.root.getObjectByName(name)));
    const testZones=()=>{
      for(const [name,zone] of [['L_Eye','head'],['Spine02','body'],['R_Upperarm','body'],
        ['L_Calf','legs'],['R_Calf','legs'],['L_Foot','legs']]) {
        const shot=aimAt(name),impact=cast(shot);
        assert.equal(impact?.zone,zone,hero+' '+name);
        assert(!cast(shot,impact.d-.001),'a closer wall or player stops the shot');
      }
      assert(!cast(rayAt({x:0,y:.18})),hero+' gap between legs');
    };
    testZones();
    // Identical shot, different silhouette. Bastion has broader shoulders
    // but a narrower head than Miro. A single per-agent multiplier fails.
    if(hero==='Bastion'||hero==='Miro') {
      assert.equal(cast(rayAt({x:-.28,y:1.4}))?.zone,hero==='Bastion'?'body':undefined);
      assert.equal(cast(rayAt({x:-.12,y:1.6}))?.zone,hero==='Miro'?'head':undefined);
    }
    d.travel(.4,0,1);d.pose(.4,motion,1);
    testZones();
    assert(!cast(rayAt(eye)),hero+' standing head location must clear after crouching');
    d.travel(.35,6.35,0);d.pose(.35,motion,0);
    assert.equal(cast(aimAt('L_Eye'))?.zone,'head',hero+' running');
    // Transform the actor, including the hidden self model used by bot rays.
    scene.position.set(14,2.8,-7);scene.rotation.y=1.1;scene.visible=false;
    const direction=new T.Vector3(0,0,1).applyQuaternion(scene.quaternion);
    const origin=world(d.root.getObjectByName('L_Eye')).addScaledVector(direction,-4);
    assert.equal(cast(new T.Ray(origin,direction))?.zone,'head');
    scene.position.set(0,0,0);scene.rotation.y=0;scene.visible=true;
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
