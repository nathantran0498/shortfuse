import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {Object3D} from '../vendor/three.module.min.js';
import {casting} from '../casting.js';
import {castMotion,gripTransition} from '../cast-motion.js';

// Keep the actual model hierarchy and bind poses without a WebGL context.
function rig(name) {
  const file=readFileSync(new URL('../models/'+name+'.glb',import.meta.url));
  const {nodes}=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
  const scene=new Object3D();
  const parts=nodes.map(n=>{
    const bone=new Object3D();
    bone.name=n.name?.replaceAll('.','');
    if(n.translation) bone.position.fromArray(n.translation);
    if(n.rotation) bone.quaternion.fromArray(n.rotation);
    return bone;
  });
  nodes.forEach((n,i)=>n.children?.forEach(j=>parts[i].add(parts[j])));
  for(const part of parts) if(!part.parent) scene.add(part);
  return scene;
}
function demo(hero='Dune',notify=assert.fail,match){
  const hands=rig('Hands'),scene=rig('WeaponDriver'),calls=[];
  const motion={slot:1,onEquip(){},reset(){this.slot=2;},equip(slot){this.slot=slot;}};
  const player={hero,team:0,x:0,z:0,kit:{Q:1,C:2,E:2,X:8},model:{scene},motion};
  const skills={owned(){},stopWall(){},cast(p,key,yaw,pitch){calls.push({key,yaw,pitch});return true;}};
  const visual={beginMap(){},cursor(){return {x:2,z:2};}};
  const controller=casting(player,skills,visual,{clear:()=>true},hands,notify,match);
  const step=n=>{for(let i=0;i<n;i++) controller.update(.01,.7,-.3);};
  return {player,skills,step,controller,calls,rigs:[hands,scene]};
}

test('A buffered click raises both rigs before casting once using the aim at release',()=>{
  const {controller,player,calls,step,rigs}=demo();
  for(const [i,key] of [...'QCEX'].entries()){
    controller.press(key,0,0);
    controller.click({button:0},0,0);
    controller.click({button:0},0,0);
    step(24);
    const pose=controller.active.gesture.sample();
    assert(pose.raise>0 && pose.raise<1 && pose.charge>0 && pose.charge<1);
    assert.equal(calls.length,i);
    for(const rig of rigs){
      assert.equal(rig.getObjectByName('USP').visible,false);
      const dust=rig.getObjectByProperty('isPoints',true);
      assert(dust.visible);
      assert.equal(dust.material.uniforms.charge.value,pose.charge);
    }
    step(110);
    assert.equal(calls.length,i+1);
    assert.deepEqual(calls.at(-1),{key,yaw:.7,pitch:-.3});
    assert.equal(controller.active,null);
    assert.equal(player.motion.slot,1);
    for(const rig of rigs) assert(rig.getObjectByName('USP').visible);
  }
});

test('Dune can lower a held skill without spending it and suppression interrupts wind-up',()=>{
  const {controller,player,calls,step}=demo();
  controller.press('E',0,0);
  step(120);
  controller.press('E',0,0);
  step(8);
  const pose=controller.active.gesture.sample();
  assert(pose.drop>0 && pose.drop<1 && pose.size<1);
  step(12);
  assert.equal(controller.active,null);
  controller.press('X',0,0);
  step(60);
  controller.click({button:0},0,0);
  step(12);
  player.kit.suppressed=1;
  step(40);
  assert.equal(controller.active,null);
  assert.equal(player.motion.slot,1);
  assert.deepEqual(calls,[]);
});

test('The four wind-ups have distinct release times independent of simulation step',()=>{
  const times=new Set();
  for(const kind of ['quicksand','sandwall','sandorb','sandstorm']){
    let reference;
    for(const dt of [.01,.033]){
      const motion=castMotion(kind);
      motion.commit();
      let elapsed=0,count=0;
      const cast=()=>{count++;return true;};
      while(!count && elapsed<1){motion.advance(dt,cast);elapsed+=dt;}
      assert.equal(count,1);
      if(reference===undefined) reference=elapsed;
      else assert(Math.abs(elapsed-reference)<dt+1e-8);
    }
    times.add(Math.round(reference*100));
  }
  assert.equal(times.size,4);
});

test('The full body blends from the current grip into the selected weapon draw pose',()=>{
  const body=rig('WeaponDriver');
  const elbow=body.getObjectByName('forearmR').quaternion;
  const tracks=[{name:'forearmR.quaternion',values:[0,1,0,0]}];
  const bind=gripTransition(body,[{name:'AKDraw',tracks}]);
  const initial=elbow.clone(),blend=bind(1);
  elbow.set(1,0,0,0);
  blend(0,0);
  assert(elbow.equals(initial));
  elbow.set(1,0,0,0);
  blend(1,.5);
  assert(elbow.x>0 && elbow.y>0);
  blend(1,1);
  assert.deepEqual(elbow.toArray(),tracks[0].values);
});

test('Every equipped device follows both wrists through wind-up and returns to the gun',()=>{
  for(const [hero,keys] of Object.entries({Speare:'QC',Scout:'QCEX',Bastion:'CEX',Myth:'C',Miro:'QCEX',Suture:'QCEX'})){
    const {controller,step,rigs,calls,player}=demo(hero);
    player.gripTransition=gripTransition(rigs[1],[]);
    for(const [i,key] of [...keys].entries()){
      controller.press(key,0,0);
      step(60);
      assert.equal(calls.length,i);
      for(const rig of rigs) assert.equal(rig.getObjectByName('USP').visible,false);
      controller.click({button:0},0,0);
      if(controller.active.map) controller.click({button:2},0,0);
      const laser=hero==='Scout' && key==='X';
      step(7);
      if(laser) {
        assert.equal(calls.length,i+1);
        assert(controller.active.gesture.sample().energy>0);
        step(140);
        assert.equal(controller.active.gesture.sample().drop,0);
        assert.equal(player.motion.slot,2);
      } else {
        assert.equal(calls.length,i);
        assert(controller.active.gesture.sample().pull>0);
        if((hero==='Scout' && key==='Q') || (['Speare','Myth','Miro'].includes(hero) && key==='C')) {
          step(32);
          assert.equal(calls.length,i);
        }
        step(15);
      }
      assert.equal(calls.length,i+1);
      assert.equal(calls.at(-1).key,key);
      for(const rig of rigs) for(const side of ['L','R']) {
        const q=rig.getObjectByName('wrist'+side).quaternion;
        assert(Math.abs(q.length()-1)<1e-5,hero+' '+key);
      }
      step(55);
      assert.equal(controller.active,null);
      assert.equal(player.motion.slot,1);
      for(const rig of rigs) assert(rig.getObjectByName('USP').visible);
    }
  }
});

test('Instant skills still cast on keydown and a rejected device can be aimed again',()=>{
  for(const [hero,keys] of [['Myth','QEX'],['Bastion','Q']]) {
    const {controller,calls}=demo(hero);
    for(const key of keys) {
      controller.press(key,0,0);
      assert.equal(calls.at(-1).key,key);
      assert(!controller.active);
    }
  }
  const messages=[];
  const {controller,skills,step}=demo('Miro',m=>messages.push(m));
  let tries=0;
  skills.cast=()=>++tries>1;
  controller.press('E',0,0);
  controller.click({button:0},0,0);
  step(51);
  assert.equal(messages.length,1);
  assert(controller.active.gesture.sample().push>.4);
  step(20);
  assert(!controller.active.release);
  assert.equal(controller.active.gesture.sample().push,0);
  controller.click({button:0},0,0);
  step(55);
  assert.equal(tries,2);
  assert(!controller.active);
});

test('right click commits a single short throw through the wind-up for each throwable',()=>{
  for(const [hero,key] of [['Speare','Q'],['Speare','C'],['Scout','Q'],['Scout','E'],['Miro','C'],['Myth','C'],['Dune','C'],['Dune','E']]) {
    const {controller,skills,step,calls}=demo(hero);
    skills.cast=(p,key,yaw,pitch,buying,target,short)=>{calls.push({key,short});return true;};
    for(const button of [2,0]) {
      controller.press(key,0,0);
      controller.click({button},0,0);
      controller.click({button:2-button},0,0);
      step(20);
      assert.equal(calls.length,0);
      step(100);
      assert.deepEqual(calls.splice(0),[{key,short:button===2}]);
      assert(!controller.active);
    }
  }
  const {controller,step,calls}=demo('Miro');
  controller.press('Q',0,0);
  step(55);
  controller.click({button:2},0,0);
  step(20);
  assert(!controller.active && !calls.length);
});

test('Barriers block combat utility, then Scout Q can detonate after half a second attached',()=>{
  for(const [hero,key] of [['Speare','Q'],['Speare','C'],['Scout','Q'],['Myth','C'],['Miro','C'],['Bastion','C']]){
    const match={buying:true},messages=[];
    const {controller,skills}=demo(hero,m=>messages.push(m),match);
    controller.press(key,0,0);
    assert(!controller.active);
    assert.match(messages.pop(),/Chờ rào/);
    match.buying=false;
    controller.press(key,0,0);
    assert.equal(controller.active.key,key);
    controller.cancel();
    if(hero!=='Scout') continue;
    const bag={age:.8,flying:true},bursts=[];
    skills.owned=()=>bag;
    skills.burst=o=>bursts.push(o);
    controller.press(key,0,0);
    Object.assign(bag,{age:.499,flying:false});
    controller.press(key,0,0);
    assert.equal(bursts.length,0);
    bag.age=.5;
    controller.press(key,0,0);
    assert.deepEqual(bursts,[bag]);
  }
});

test('Bastion rotates with right drag without moving the camera and locks the preview angle on placement',()=>{
  const {controller,step,calls,skills}=demo('Bastion');
  skills.cast=(p,key,yaw,pitch,buy,target)=>{calls.push(target);return true;};
  controller.press('C',.3,0);
  controller.click({button:2},.3,0);
  assert(controller.turn(100,20,{buttons:2}));
  assert.equal(controller.active.wallYaw,-.3);
  assert(!controller.turn(50,0,{buttons:0}));
  controller.click({button:2},.5,0);
  controller.turn(-50,0,{buttons:2});
  assert.equal(controller.active.wallYaw,0);
  assert.equal(calls.length,0);
  controller.click({button:0},.5,0);
  step(100);
  assert.deepEqual(calls,[{wallYaw:0}]);
  assert(!controller.active);
});

test('Speare locks X on the click, not at the end of the wind-up',()=>{
  const {controller,step,calls}=demo('Speare');
  controller.press('X',0,0);
  step(50);
  assert.equal(calls.length,0);
  controller.click({button:0},1.4,0);
  assert.deepEqual(calls,[{key:'X',yaw:1.4,pitch:0}]);
  step(205);
  assert.equal(calls.length,1);
  assert(!controller.active);
});

test('Amoré Q is instant, C E X animate on both rigs and reactivating E skips equip',()=>{
  const {controller,player,skills,calls,step,rigs}=demo('Amore');
  player.kit.X=9;
  controller.press('Q',0,0);
  assert.equal(calls[0].key,'Q');assert(!controller.active);
  for(const key of ['C','E','X']) {
    controller.press(key,0,0);step(55);
    assert.equal(controller.active.key,key);
    for(const rig of rigs) assert(!rig.getObjectByName('USP').visible);
    controller.click({button:0},0,0);step(100);
    assert.equal(calls.at(-1).key,key);
    for(const rig of rigs) assert(rig.getObjectByName('USP').visible);
  }
  skills.owned=(_,kind)=>kind==='perfume'?{}:null;
  player.kit.E=0;controller.press('E',0,0);
  assert(!controller.active);assert.equal(calls.at(-1).key,'E');
});
