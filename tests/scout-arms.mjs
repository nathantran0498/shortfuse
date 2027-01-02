import test from 'node:test';
import {gripSurface} from './grip-surface.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as module from 'node:module';

for(const [hero,offset,skills,kinds] of [
  ['Warden',0,[],[]],
  ['Bruma',0,[],['mistJet','pressure','coldSmoke','cyclone']],
  ['Scout',-.086,['Q_Satchel','C_Drone','E_Trap','X_Laser'],['satchel','drone','trap','laser']],
  ['Vitra',0,['Q_Reflect','C_Prism','E_Return','X_Wave'],['prism','optic']],
  ['Coda',0,['Q_Footsteps','C_Interrupter','E_Sensor','X_Aftershock'],['footdisc','interrupter','sensor','aftershock']],
  ['Amore',0,['Q_Calm','C_Atomizer','E_Perfume','X_Wild'],['atomizer','perfume','wild']],
  ['Dune',0,['Q_Sandwall','C_Quicksand','E_Sandorb','X_Sandstorm'],['sandwall','quicksand','sandorb','sandstorm']],
  ['Speare',0,['Q_ShockOrb','C_Scrambler','E_Dash','X_Surge'],['shockorb','scrambler','surge']],
  ['Suture',0,['Q_Warp','C_Rift','E_Tether','X_Echo'],['warp','rift','tether','cocoon']],
  ['Miro',0,['Q_Alarm','C_Grenade','E_Camera','X_Lock'],['alarm','grenade','camera','lock']],
  ['Myth',-.029,['Q_Haste','C_Flash','E_SkyStep','X_Overdrive'],['flash']],
  ['Bastion',-.047,['Q_Alloy','C_Fortify','E_Smoke','X_Barrage'],['wall','smoke','barrage']]
]) test(hero+' preserves glove lengths and sleeve coverage through every grip, cast and spectator swap',
  {skip:!module.registerHooks},async t=>{
    const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
    const hook=module.registerHooks({resolve(id,c,next){return next(id==='three'?three:id,c);}});
    globalThis.self=globalThis;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
    const {Vector3,AnimationMixer,Triangle,Quaternion}=await import('three');
    const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
    const {sleeves}=await import('../src/agents/uniforms.js');
    const {cloneRig}=await import('../src/agents/scout.js');
    const {holdDevice}=await import('../src/effects/skill-view.js');
    const {castMotion}=await import('../src/agents/cast-motion.js');
    const loader=new GLTFLoader();
    async function load(name) {
      const bytes=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
      return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    }
    const calibrated=!['Myth','Bastion'].includes(hero);
    const [hands,arms]=await Promise.all(['Hands',hero+'Arms'].map(load));
    assert.deepEqual(arms.animations.map(c=>c.name),[
      ...hands.animations.map(c=>c.name),...skills
    ]);
    for(const clip of arms.animations) for(const track of clip.tracks) {
      assert(track.name.endsWith('.quaternion') || /^forearm[LR]\.position$/.test(track.name),track.name);
      assert(track.values.every(Number.isFinite));
      if(calibrated && /0[123][LR]\.quaternion$/.test(track.name)) {
        for(let i=3;i<track.values.length;i+=4)
          assert(Math.abs(track.values[i])>=Math.cos(40*Math.PI/180)-1e-6,clip.name+' '+track.name);
      }
    }
    if(calibrated) {
      // The downloadable GLB opens in the scan's rest pose. Verify that
      // neither palm is already deformed by its bind matrices.
      arms.scene.updateMatrixWorld(true);
      for(const side of 'LR') {
        const glove=arms.scene.getObjectByName(hero+'Glove'+side);
        const p=new Vector3(),rest=new Vector3(),attr=glove.geometry.attributes.position;
        for(let i=0;i<attr.count;i++) {
          rest.fromBufferAttribute(attr,i);
          assert(glove.getVertexPosition(i,p).distanceTo(rest)<1e-6,side+' bind vertex '+i);
        }
      }
    }
    const rig=hands.scene,observer=cloneRig(rig);
    sleeves(observer,null);
    assert(!observer.getObjectByName(hero+'GloveL'));
    sleeves(rig,hero,arms);sleeves(observer,hero,arms);
    const fullSleeve=['Miro','Suture','Speare','Dune','Amore','Coda','Vitra','Bruma','Warden'].includes(hero);
    const gloves=['R','L'].map(side=>{
      const glove=rig.getObjectByName(hero+'Glove'+side);
      assert(!rig.getObjectByName('Hand'+side).visible);
      assert.equal(glove.skeleton.bones.length,fullSleeve?23:21);
      const tips=glove.skeleton.bones.filter(b=>b.name.endsWith('03'+side));
      assert.deepEqual(tips.map(b=>b.name.slice(6,-3)).sort(),['index','little','middle','ring','thumb']);
      for(const tip of tips) {
        const digit=tip.name.slice(0,-3);
        assert.equal(tip.parent.name,digit+'02'+side);
        assert.equal(tip.parent.parent.name,digit+'01'+side);
      }
      assert(!glove.frustumCulled && glove.material.map && glove.material.normalMap);
      assert.notEqual(glove.skeleton.bones[1],observer.getObjectByName(glove.name).skeleton.bones[1]);
      const lengths=arms.scene.getObjectByName(glove.name).skeleton.bones.map(b=>b.position.length());
      return {glove,lengths,cuff:rig.getObjectByName('Cuff'+side),sleeve:fullSleeve?glove.skeleton.getBoneByName('Glove_upperSleeve'+side):rig.getObjectByName('Sleeve'+side)};
    });
    const v=new Vector3(),seam=new Vector3();
    const fingerJoints=gloves.flatMap(({glove})=>glove.skeleton.bones.filter(
      b=>/^Glove_(thumb|index|middle|ring|little)0[123]/.test(b.name)));
    function checkFingerLimits(pose) {
      for(const joint of fingerJoints) {
        const angle=2*Math.acos(Math.min(1,Math.abs(joint.quaternion.w)))*180/Math.PI;
        assert(angle<=80.0001,hero+' '+pose+' '+joint.name+' '+angle);
      }
    }
    function verify(name) {
      rig.updateMatrixWorld(true);
      for(const {glove,lengths,cuff,sleeve} of gloves) {
        const joints=glove.skeleton.bones;
        for(let i=1;i<joints.length;i++) {
          const b=joints[i];
          assert(Math.abs(b.position.length()-lengths[i])<1e-7,name+' '+b.name);
          assert(Math.abs(b.matrixWorld.determinant()-1)<1e-5,name+' scale '+b.name);
        }
        const side=glove.name.slice(-1);
        const thumb=[1,2,3].map(i=>glove.skeleton.getBoneByName('Glove_thumb0'+i+side));
        assert.equal(thumb[0].parent.name,'Glove_wrist'+side);
        for(let i=1;i<3;i++) {
          assert.equal(thumb[i].parent,thumb[i-1]);
          const axis=v.set(0,1,0).applyQuaternion(thumb[i].quaternion);
          assert(axis.y>=Math.cos(i===1?.75:.43),name+' '+side+' thumb '+i+' '+Math.acos(axis.y));
        }
        if(fullSleeve) {
          const fold=joints[22];
          assert.equal(sleeve.parent,joints[0]);
          assert.equal(fold.parent,joints[0]);
          assert(sleeve.position.length()===0 && fold.position.length()===0);
          assert(Math.abs(fold.quaternion.angleTo(sleeve.quaternion)-2*Math.acos(Math.min(1,fold.quaternion.w)))<1e-5);
          v.set(0,-.20,0).applyMatrix4(sleeve.matrixWorld);
          assert(v.z>.055 || v.y<.58*v.z-.07 || Math.abs(v.x)>-1.03*v.z+.09,name+' shoulder '+v.toArray());
          continue;
        }
        // The swivel must stay inside the overlapping cuff throughout the swing.
        v.set(0,offset,0).applyMatrix4(cuff.matrixWorld);
        assert(v.distanceTo(seam.setFromMatrixPosition(sleeve.matrixWorld))<1e-6,name+' disconnected sleeve');
        // The only end cap past the elbow must lie beyond the first person lens.
        v.set(0,.57,0).applyMatrix4(sleeve.matrixWorld);
        assert(v.z>.075 || v.y<.58*v.z-.09,name+' sleeve '+v.toArray());
      }
    }
    if(hero==='Speare') {
      const {createDashView}=await import('../src/agents/speare/speare-dash.js');
      const dash=createDashView((await load('Hands')).scene,arms);
      for(let i=0;i<8;i++) for(let j=0;j<=22;j++) {
        const angle=i*Math.PI/4;
        dash.pose({x:Math.cos(angle),z:Math.sin(angle),elapsed:j*.01});
        dash.rig.updateMatrixWorld(true);
        for(const side of ['R','L']) {
          const glove=dash.rig.getObjectByName('SpeareGlove'+side);
          assert(glove.parent.visible && !dash.rig.getObjectByName('Hand'+side).visible);
          assert(!dash.rig.getObjectByName('USP'));
          for(const b of glove.skeleton.bones) assert(Math.abs(b.matrixWorld.determinant()-1)<1e-5,b.name);
          const upper=glove.skeleton.getBoneByName('Glove_upperSleeve'+side);
          v.set(0,-.20,0).applyMatrix4(upper.matrixWorld);
          assert(v.z>.055 || v.y<.58*v.z-.07 || Math.abs(v.x)>-1.03*v.z+.09,'dash shoulder '+v.toArray());
        }
      }
    }
    const watch=rig.getObjectByName('WristProjector');
    if(hero==='Bastion') {
      assert.equal(watch.parent,gloves[1].glove.skeleton.bones[0]);
      const box=watch.getObjectByName('Chassis').geometry;
      box.computeBoundingBox();
      const size=box.boundingBox.getSize(new Vector3());
      assert(Math.abs(size.x-.094)<1e-6 && Math.abs(size.y-.083)<1e-6);
      const {showAlloyHands}=await import('../src/modes/pvp/case-motion.js');
      const {alloyCoat}=await import('../src/effects/alloy-view.js');
      for(let i=0;i<=21;i++) {
        const restore=showAlloyHands(rig,i*.34/21);
        alloyCoat(rig,6-i*.34/21,true);
        assert(!rig.getObjectByName('USP').visible);
        assert(gloves.every(({glove})=>glove.getObjectByName('AlloyFilm')?.visible));
        verify('alloy');
        restore();
      }
      alloyCoat(rig,0,true);
    }
    if(hero==='Vitra') {
      const {showVitraHands}=await import('../src/modes/pvp/case-motion.js');
      const right=rig.getObjectByName('wristR'),grip=right.quaternion.clone();
      for(const [kind,end,recall] of [['reflect',.34,false],['anchor',.62,false],['anchor',.62,true]]) {
        for(let i=0;i<end*60;i++) {
          const restore=showVitraHands(rig,kind,i/60,recall);
          assert.equal(typeof restore,'function');
          if(kind==='reflect') assert(!rig.getObjectByName('USP').visible);
          else assert(rig.getObjectByName('USP').visible && Math.abs(right.quaternion.dot(grip))>.99999);
          verify(kind);
          if(recall && i===8) {
            const tip=(f,y)=>gloves[1].glove.skeleton.getBoneByName('Glove_'+f+'03L').localToWorld(new Vector3(0,y,0));
            const gap=tip('thumb',.021).distanceTo(tip('middle',.020));
            assert(gap<.005,'Vitra snap contact '+gap);
          }
          const arc=rig.getObjectByName('VitraPulse');
          if(i===18) assert(arc.visible);
          restore();
          assert(rig.getObjectByName('USP').visible && Math.abs(right.quaternion.dot(grip))>.99999);
          assert(!arc.visible && !rig.userData.offHandGrip);
        }
        assert.equal(showVitraHands(rig,kind,end,recall),undefined);
      }
    }
    if(hero==='Amore') {
      const {showCalm}=await import('../src/agents/amore/amore-motion.js');
      const weaponMixer=new AnimationMixer(rig);
      for(const name of [null,'KnifeHold','AKHold']) {
        if(name) weaponMixer.clipAction(hands.animations.find(c=>c.name===name)).play();
        weaponMixer.update(.23);
        const wrist=rig.getObjectByName('wristL'),rest=wrist.quaternion.clone();
        const right=rig.getObjectByName('wristR'),grip=right.quaternion.clone();
        const pistol=rig.getObjectByName('USP');
        for(let i=0;i<48;i++) {
          const restore=showCalm(rig,i/60);
          assert(!pistol.visible && !rig.getObjectByName('Dagger').visible && !rig.getObjectByName('AK47').visible);
          verify('calm');
          const vial=rig.getObjectByName('CalmAtomizer');
          if(i>=15 && i<=31) {
            assert(vial.visible);
            const index=gloves[0].glove.skeleton.getBoneByName('Glove_index03R');
            const pad=vial.worldToLocal(index.localToWorld(new Vector3(0,.012,0)));
            const pump=vial.getObjectByName('Plunger');
            assert(Math.hypot(pad.x,pad.z)<.009 && Math.abs(pad.y-pump.position.y-.014)<.002,
              'index pad lost contact with pump '+pad.toArray());
          }
          restore();
          assert(pistol.visible && right.quaternion.equals(grip) && !vial.visible && wrist.quaternion.equals(rest) && !rig.userData.offHandGrip);
        }
        weaponMixer.stopAllAction();
      }
    }
    if(hero==='Myth') {
      const {showMythHands}=await import('../src/modes/pvp/case-motion.js');
      const {updateGloves}=await import('../src/agents/myth/myth-motion.js');
      const mist=rig.getObjectsByProperty('name','OverdriveMist');
      assert.equal(mist.length,2);
      const linings=gloves.map(({glove})=>{
        const cloth=glove.getObjectByName('OverdriveWeave'+glove.name.at(-1));
        assert.equal(cloth.skeleton,glove.skeleton);
        assert.equal(cloth.geometry.attributes.skinWeight,glove.geometry.attributes.skinWeight);
        assert(cloth.geometry.index.count>0);
        return cloth;
      });
      const {mythTimes}=await import('../src/agents/hand-actions.js');
      const finger=name=>gloves[0].glove.skeleton.getBoneByName('Glove_'+name+'03R');
      assert.equal(rig.userData.power.length,4);
      assert.equal(rig.getObjectByName('MythGauntletR').parent.parent,gloves[0].glove.skeleton.bones[0]);
      for(const [kind,duration] of Object.entries(mythTimes)) {
        for(let i=0;i<duration*120;i++) {
          const action={kind,age:i/120};
          updateGloves(rig,{boost:kind==='boost',mythGesture:action},1/120);
          const restore=showMythHands(rig,action);
          verify(kind);
          if(kind==='haste' && i===22) {
            const thumb=finger('thumb').localToWorld(new Vector3(0,.021,0));
            const middle=finger('middle').localToWorld(new Vector3(0,.020,0));
            assert(thumb.distanceTo(middle)<.003,'snap contact');
          }
          if(kind==='boost' && action.age>.70) {
            assert(rig.userData.power.every(m=>m.visible));
            assert(mist.every(m=>m.visible && m.material.uniforms.time.value>0));
            assert(linings.every(m=>m.visible && m.userData.seal.value===1));
          }
          restore();
        }
      }
      updateGloves(rig,{});
      assert(![...rig.userData.power,...linings,...mist].some(m=>m.visible));
    }
    const mixer=new AnimationMixer(rig);
    for(const clip of hands.animations) {
      mixer.clipAction(clip).play();
      for(let i=0;i<clip.duration*60;i++) {
        mixer.update(1/60);verify(clip.name);
        checkFingerLimits(clip.name);
      }
      mixer.stopAllAction();
    }
    // Check contact on the actual replacement skeleton, including the
    // short and long scans. All positions below are in weapon space.
    const {createHandMotion}=await import('../src/agents/hand-motion.js');
    const {fitWeapon}=await import('../src/weapons/armory-models.js');
    const arsenal=(await load('Arsenal')).scene;
    const motion=createHandMotion(hands);
    // Measure from the pad centre to the actual rendered magazine triangles,
    // including the curved AK and MP5 boxes and the short M700 base plate.
    function magazineGap(mag) {
      const index=gloves[1].glove.skeleton.getBoneByName('Glove_index03L');
      const point=new Vector3(0,.016,0).applyMatrix4(index.matrixWorld);
      const tri=new Triangle(),nearest=new Vector3();
      let gap=Infinity;
      mag.traverseVisible(part=>{
        if(!part.isMesh) return;
        const {index,attributes:{position}}=part.geometry;
        const vertex=(out,i)=>out.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(part.matrixWorld);
        for(let i=0;i<(index||position).count;i+=3) {
          vertex(tri.a,i);vertex(tri.b,i+1);vertex(tri.c,i+2);
          gap=Math.min(gap,tri.closestPointToPoint(point,nearest).distanceTo(point));
        }
      });
      return gap;
    }
    for(const id of ['ak','acr','m1a','mp5','m700','usp','deagle','p228','bm93r','knife']) {
      const knife=id==='knife',pistol=['usp','deagle','p228','bm93r'].includes(id);
      const gun=rig.getObjectByName(knife?'Dagger':pistol?'USP':'AK47');
      if(!knife) fitWeapon(rig,id,arsenal);
      motion.weaponId=id;
      motion.play(knife?'KnifeHold':pistol?'Fire':'AKHold');
      verify(id);
      // Measure against the imported glove's bind, independent of the
      // camera and arm direction. A folded palm can still pass tip checks.
      const checkPalm=clip=>{
        if(!calibrated) return;
        const skin=gloves[1].glove.skeleton;
        const wrist=skin.getBoneByName('Glove_wristL');
        const inverse=bone=>skin.boneInverses[skin.bones.indexOf(bone)];
        for(const joint of wrist.children.filter(b=>b.name.endsWith('metaL'))) {
          const rest=inverse(wrist).clone().multiply(inverse(joint).clone().invert());
          const delta=joint.quaternion.angleTo(new Quaternion().setFromRotationMatrix(rest));
          assert(delta<.39,hero+' '+clip+' folded '+joint.name+' '+delta);
        }
      };
      checkPalm(id);
      const pad=(side,digit)=>{
        const skin=gloves[side==='R'?0:1].glove.skeleton;
        const tip=skin.getBoneByName('Glove_'+digit+'03'+side);
        return gun.worldToLocal(tip.localToWorld(new Vector3(0,.016,0)));
      };
      if(!pistol) {
        const {collisions,gap}=gripSurface(gun,'rear')(gloves[0].glove);
        assert.deepEqual(collisions,{},hero+' '+id+' right hand '+JSON.stringify(collisions));
        for(const digit of ['wrist','thumb','index','middle','ring','little'])
          assert(gap[digit]<.002,hero+' '+id+' right '+digit+' gap '+gap[digit]);
        checkFingerLimits(id);
      }
      if(knife) {
        for(const digit of ['index','middle','ring','little','thumb']) {
          const {x,z}=pad('R',digit);
          const radius=Math.hypot(x,z);
          assert(radius>.023 && radius<.045,hero+' '+digit+' knife '+radius);
        }
        const wrist=gloves[0].glove.skeleton.getBoneByName('Glove_wristR');
        assert(Math.abs(wrist.quaternion.w)>.95,'knife wrist');
        for(const [action,time] of [['KnifeDraw',.28],['Slash',.14],['Slash',.235],['Stab',.3],['Stab',.55]]) {
          motion.play(action,time);rig.updateMatrixWorld(true);
          const {collisions,gap}=gripSurface(gun,'rear')(gloves[0].glove);
          assert.deepEqual(collisions,{},hero+' '+action+' blade intersections');
          for(const digit of ['thumb','index','middle','ring','little'])
            assert(gap[digit]<.002,hero+' '+action+' '+digit+' gap '+gap[digit]);
          if(action==='Slash' && time===.235)
            assert.deepEqual(gripSurface(gun,'device')(gloves[1].glove).collisions,{},hero+' off hand in blade path');
          if(action==='Stab' && time===.3) {
            const tip=gun.localToWorld(new Vector3(0,.236,0));
            assert(tip.z<-.8 && Math.hypot(tip.x,tip.y)<.12,hero+' thrust direction');
          }
          checkFingerLimits(action);
          checkPalm(action);
        }
        continue;
      }
      const trigger=pad('R','index');
      const stock=id==='m700'||id==='m1a';
      if(pistol) {
        // Test rest, full trigger travel and return on the real skinned mesh.
        for(const time of [0,.025,.06,.14]) {
          motion.play('Fire',time);
          rig.updateMatrixWorld(true);
          checkFingerLimits(id+' at '+time);
          // Measure the thumb axis in the gun's frame so camera pitch, wrist
          // roll and recoil cannot hide an upturned tip or a folded knuckle.
          const inv=gun.matrixWorld.clone().invert();
          const directions=[1,2,3].map(i=>{
            const b=gloves[0].glove.skeleton.getBoneByName('Glove_thumb0'+i+'R');
            return new Vector3(0,1,0).transformDirection(b.matrixWorld).transformDirection(inv);
          });
          const [base,mid,end]=directions;
          assert(base.y>mid.y && mid.y>end.y && end.y<-.1 && end.y>-.4,hero+' '+id+' thumb arc');
          assert(base.angleTo(mid)<.56 && mid.angleTo(end)<.39,hero+' '+id+' thumb bend');
          const check=gripSurface(gun);
          for(const {glove} of gloves) {
            const {gap,collisions}=check(glove),pose=glove.name+' '+id+' at '+time;
            assert.deepEqual(collisions,{},pose+' intersects '+JSON.stringify(collisions));
            for(const digit of ['thumb','index','middle','ring','little'])
              assert(gap[digit]<.0015,pose+' '+digit+' gap '+gap[digit]);
          }
        }
        motion.play('Fire');rig.updateMatrixWorld(true);
      }
      const point=pistol?new Vector3(.126,-.129,-.553):new Vector3(.002,.032,stock?-.044:-.052);
      assert(trigger.distanceTo(point)<.003,id+' index '+trigger.toArray());
      assert(pad('R','middle').x<pad('R','index').x);
      if(!pistol) {
        // The right edge varies with the width and taper of each handguard.
        // Measure the actual skinned palm and five digits at rest and in recoil.
        const {glove}=gloves[1];
        const wrist=glove.skeleton.getBoneByName('Glove_wristL');
        const elbow=wrist.parent,shoulder=new Vector3(-.295,-.45,-.025);
        for(const [clip,time] of [['AKHold',0],['AKFire',.055]]) {
          motion.play(clip,time);rig.updateMatrixWorld(true);
          const pose=hero+' '+id+' '+clip;
          const {gap,collisions}=gripSurface(gun)(glove);
          assert.deepEqual(collisions,{},pose+' '+JSON.stringify(collisions));
          for(const digit of ['wrist','thumb','index','middle','ring','little'])
            assert(gap[digit]<.0015,pose+' '+digit+' gap '+gap[digit]);
          const pivot=elbow.getWorldPosition(new Vector3());
          const fore=wrist.getWorldPosition(new Vector3()).sub(pivot);
          assert(fore.angleTo(pivot.sub(shoulder))<.025,pose+' elbow');
          assert(Math.abs(wrist.quaternion.w)>Math.cos(.36),pose+' wrist');
          const thumb=pad('L','thumb'),index=pad('L','index');
          assert(thumb.x<0 && thumb.z<index.z,pose+' thumb');
          let z=-Infinity;
          for(const digit of ['index','middle','ring','little']) {
            const point=pad('L',digit);
            assert(point.x>0 && point.z>z && point.z<-.19,pose+' support '+digit);
            z=point.z;
          }
        }
      }
      if(!knife) {
        // Sample the same draw clock as gameplay, including the first
        // frame. A free support hand used to jump into place on frame 1.
        const wrist=gloves[1].glove.skeleton.getBoneByName('Glove_wristL');
        const before=new Vector3(),after=new Vector3();
        motion.play(pistol?'Draw':'AKDraw');
        for(let i=0;i<95 && motion.active?.endsWith('Draw');i++) {
          verify(id+' draw');
          checkFingerLimits(id+' draw');
          after.setFromMatrixPosition(wrist.matrixWorld);
          if(i) assert(after.distanceTo(before)<.05,id+' draw wrist jump '+motion.time);
          before.copy(after);
          motion.advance(1/120);
        }
      }
      motion.play(pistol?'Reload':'AKReload');
      const contacts=pistol?[.83,1.08,1.3]:[.55,.71,.95,1.02,1.35,1.6,1.71];
      let previous;
      for(let frame=0;frame<370 && motion.active?.endsWith('Reload');frame++) {
        verify(id+' reload');
        checkFingerLimits(id+' reload');
        if(motion.time>=contacts[0]) {
          contacts.shift();
          const fresh=pistol || id==='ak' || motion.time>.975;
          const mag=gun.getObjectByName((pistol?'':'AK')+(fresh?'Fresh':'')+'Magazine');
          assert.equal(mag.scale.x,1);
          if(calibrated) {
            const {collisions}=gripSurface(mag,'device')(gloves[1].glove);
            assert.deepEqual(collisions,{},id+' magazine at '+motion.time);
          }
          const gap=magazineGap(mag);
          assert(gap<.014,id+' detached magazine '+gap+' at '+motion.time);
        }
        const wrist=gloves[1].glove.skeleton.getBoneByName('Glove_wristL');
        const pos=new Vector3().setFromMatrixPosition(wrist.matrixWorld);
        if(previous) assert(pos.distanceTo(previous)<.036,id+' wrist jump at '+motion.time);
        previous=pos;
        motion.advance(1/120);
      }
      assert(!motion.reloading);
      assert.equal(contacts.length,0);
      assert.equal(gun.userData.magTime,0);
    }
    motion.reset();
    const hold=holdDevice(rig,hands.animations);
    for(const kind of kinds) {
      const gesture=castMotion(kind);
      for(let i=0;i<235;i++) {
        if(i===49) gesture.commit();
        if(!gesture.advance(1/60,()=>true)) break;
        if(!gesture.lowering) hold(kind,0,1/60,gesture.sample());
        verify(kind);
        checkFingerLimits(kind);
        if(i===41 && ['satchel','drone','trap','laser','footdisc','interrupter','sensor','aftershock',
          'atomizer','perfume','wild','alarm','grenade','camera','lock','flash','wall','cyclone','pressure','mistJet','scrambler'].includes(kind)) {
          const mount=hero==='Bruma'?rig.getObjectByName('Bruma_'+{cyclone:'X',pressure:'C',mistJet:'Q'}[kind]):
            rig.getObjectByName('Presentation').children.find(part=>part.children[0]?.userData.gripScale);
          assert(mount?.visible,kind);
          const check=gripSurface(mount,'device');
          for(const {glove} of gloves) {
            const {collisions,gap}=check(glove);
            assert.deepEqual(collisions,{},kind+' '+glove.name+' '+JSON.stringify(collisions));
            const free=glove.name.endsWith('L') && ['satchel','interrupter','grenade','flash'].includes(kind);
            if(!free && !['pressure','mistJet','scrambler'].includes(kind))
              for(const finger of ['index','middle','ring','little','thumb'])
                assert(gap[finger]<.0035,kind+' '+glove.name+' '+finger+' '+gap[finger]);
          }
        }
        if(hero==='Coda' && (i===41 || (kind==='aftershock' && i===63))) {
          const mount=rig.getObjectByName('Presentation').children.find(
            part=>part.children[0]?.userData.gripScale);
          assert(mount?.visible && mount.children[0].visible,kind+' missing in hand');
          for(const side of kind==='interrupter'?['R']:['L','R']) {
            const skin=rig.getObjectByName('CodaGlove'+side).skeleton;
            const tip=(finger,length)=>mount.worldToLocal(skin.getBoneByName(
              'Glove_'+finger+'03'+side).localToWorld(new Vector3(0,length,0)));
            const thumb=tip('thumb',.022),middle=tip('middle',.025);
            if(kind==='interrupter') {
              assert(thumb.x<0 && middle.x>0);
              for(const pad of [thumb,middle]) {
                const radius=Math.hypot(pad.x,pad.z);
                assert(radius>.041 && radius<.059,'cylinder contact '+radius);
              }
            } else {
              const centre=kind==='aftershock'?0:.032;
              assert(Math.abs(thumb.y-centre-.04)<.007 && Math.abs(middle.y-centre+.037)<.007,
                kind+' rim detached from '+side);
              assert((side==='R'?1:-1)*thumb.x>.041);
            }
          }
        }
        if(hero==='Dune' && !gesture.lowering) {
          const form=rig.getObjectByName('Sand_'+kind);
          assert.equal(form.visible,!gesture.spent && gesture.sample().charge>0,'sand leaves the hand at release');
          if(i===41) {
            const centre=form.getWorldPosition(new Vector3());
            assert(centre.y<-.075 && centre.z<-.42);
            if(kind==='sandorb') assert.equal(form.getObjectByName('SandBands').geometry.index.count,3*96*6);
          }
          if((kind==='quicksand'||kind==='sandorb') && [41,59,70].includes(i)){
            const centre=form.getWorldPosition(new Vector3()),{glove}=gloves[0];
            let gap=Infinity;
            for(let n=0;n<glove.geometry.attributes.position.count;n++){
              glove.getVertexPosition(n,v).applyMatrix4(glove.matrixWorld);
              gap=Math.min(gap,v.distanceTo(centre));
            }
            assert(gap>(kind==='quicksand'?.052:.082),'orb intersects fingers at '+i);
          }
        }
        if(hero==='Suture' && (kind==='warp'||kind==='cocoon') && !gesture.lowering) {
          const mount=rig.getObjectByName('Presentation').children.find(
            part=>part.children[0]?.userData.gripScale);
          assert.equal(mount.children[0].visible,!gesture.spent);
          if(i===41 || i>=49 && !gesture.spent) {
            const centre=mount.getWorldPosition(new Vector3()),radius=mount.scale.x;
            const axis=centre.clone().normalize();
            if(i===41) assert(radius<.06 && centre.x>.11 && centre.y<-.14);
            // A fingertip can miss the sphere in 3D and still cover it on screen.
            for(const {glove} of gloves) {
              let gap=Infinity;
              for(let n=0;n<glove.geometry.attributes.position.count;n++) {
                glove.getVertexPosition(n,v).applyMatrix4(glove.matrixWorld);
                const depth=v.dot(axis);
                if(depth>0) gap=Math.min(gap,v.addScaledVector(axis,-depth).length()/depth);
              }
              assert(gap*centre.length()>radius+.005,glove.name+' overlaps '+kind+' at '+i);
            }
          }
        }
        if(hero==='Suture' && kind==='rift' && i>=24 && i<60) {
          const hand=gloves[0].glove.skeleton;
          for(const [bone,light] of [['index','IndexLight'],['middle','MiddleLight']]) {
            const end=hand.getBoneByName('Glove_'+bone+'03R').localToWorld(new Vector3(0,.021,0));
            const glow=rig.getObjectByName(light);
            assert(glow.visible && end.distanceTo(glow.getWorldPosition(new Vector3()))<.001);
          }
        }
        if(hero==='Suture' && kind==='tether' && i===45) {
          const right=gloves[0].glove.skeleton;
          const index=right.getBoneByName('Glove_index03R').localToWorld(new Vector3(0,.019,0));
          const thumb=right.getBoneByName('Glove_thumb03R').localToWorld(new Vector3(0,.026,0));
          assert(index.distanceTo(thumb)<.010,'pinch separates');
          let end;
          rig.traverseVisible(o=>{
            if(o.userData.thread) end=o.userData.thread.localToWorld(new Vector3(0,.5,0));
          });
          assert(end && end.distanceTo(index.lerp(thumb,.5))<.001,'thread contact');
        }
        if(watch && (kind==='smoke'||kind==='barrage') && i===45) {
          const normal=watch.getWorldDirection(new Vector3());
          const eye=watch.getWorldPosition(new Vector3()).negate().normalize();
          assert(normal.dot(eye)>.94,'display faces the player');
        }
        if(watch && kind==='smoke' && i===56) {
          const tip=gloves[0].glove.skeleton.getBoneByName('Glove_index03R');
          const point=watch.worldToLocal(tip.localToWorld(new Vector3(0,.018,0)));
          assert(point.length()<.008,'tap on the display '+point.toArray());
        }
      }
      hold(null);
    }
    const {bindCase}=await import('../src/modes/pvp/case-motion.js');
    const device=bindCase(rig,(await load('Case')).scene);
    device.show(true);
    for(let i=-30;i<=240;i++) {
      device.update(1/60,Math.max(0,i/60));
      verify('plant');
    }
    device.show(false);
    const other=hero==='Scout'?'Bastion':'Scout';
    sleeves(rig,other,await load(other+'Arms'));
    assert(!gloves[0].glove.parent.visible);
    assert.equal(!!rig.getObjectByName('WristProjector'),other==='Bastion');
    sleeves(rig,null);
    assert(!rig.getObjectByName('WristProjector'));
    assert(rig.getObjectByName('HandR').visible);
    assert(!gloves[0].glove.parent.visible);
    sleeves(rig,hero,arms);
    assert(gloves[0].glove.parent.visible);
    assert.equal(rig.getObjectsByProperty('name',hero+'GloveR').length,1);
    if(hero==='Myth') assert.equal(rig.getObjectsByProperty('name','MythGauntletR').length,1);
  });
