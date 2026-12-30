import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from '../vendor/three.module.min.js';
import {scenario} from '../src/modes/campaign/scenario-rules.js';
import {agentCards,awardCard} from '../src/modes/campaign/scenario-cards.js';
import {trait} from '../src/modes/campaign/scenario-kit.js';

const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
const hooks=registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
const {droneView}=await import('../src/modes/campaign/support-drone-view.js');
hooks.deregister();

const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' != '+expected);
function equip(p,...ids){
  for(const id of ids)awardCard(p,agentCards(p.hero).find(c=>c.id===id),Math.random);
}

function canvas(t){
  const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{delete globalThis.document;});
}

test('First-person drones flank the view and return to their owner when the camera changes',t=>{
  canvas(t);
  const s=scenario(),p=s.me,scene=new T.Scene(),view=droneView(scene,s);
  equip(p,trait.gunner,trait.medic);s.start();
  const camera=new T.PerspectiveCamera(68,16/9,.025,145);
  const project=o=>o.getWorldPosition(new T.Vector3()).project(camera);
  for(const aspect of [4/3,16/9,21/9]){
    camera.aspect=aspect;camera.updateProjectionMatrix();
    for(const pitch of [-1,0,1]){
      s.time+=.1;p.lookYaw=s.time;p.medicCycle=s.time;
      camera.position.set(p.x,1.63,p.z);
      camera.rotation.set(pitch,p.lookYaw,0,'YXZ');
      camera.updateMatrixWorld();
      p.perk.gunner.shot={x:p.x-1,y:1.19,z:p.z-2,at:s.time-.05,side:1};
      view.update(p,camera);scene.updateMatrixWorld(true);
      const gun=scene.getObjectByName('Drone Khai Hoả'),aid=scene.getObjectByName('Drone Trợ Thủ');
      for(const [rig,side] of [[gun,1],[aid,-1]]){
        const pt=project(rig);
        assert.ok(pt.x*side>.36&&pt.x*side<.55&&pt.y>.39&&pt.y<.78);
        assert.ok(pt.z>-1&&pt.z<1);
      }
      const beam=gun.parent.getObjectsByProperty('isMesh',true).find(o=>o.material.color?.getHex()===0xffecae);
      const muzzle=gun.localToWorld(new T.Vector3(62,-37,201));
      close(beam.localToWorld(new T.Vector3(0,0,-.5)).distanceTo(muzzle),0);
      close(beam.localToWorld(new T.Vector3(0,0,.5)).distanceTo(p.perk.gunner.shot),0);
      const ring=scene.getObjectsByProperty('isMesh',true).find(m=>m.geometry.type==='CircleGeometry');
      close(ring.position.x,p.x);close(ring.position.z,p.z);
      const pulse=aid.parent.children.find(o=>o.isInstancedMesh);
      assert.ok(pulse.visible);
      p.medicCycle=5;view.update(p,camera);
      assert.ok(!pulse.visible&&!ring.visible);
      p.remote={kind:'drone'};view.update(p,camera);
      close(gun.scale.x,.001);close(aid.scale.x,.001);
      close((gun.position.x+aid.position.x)/2,p.x);
      close((gun.position.z+aid.position.z)/2,p.z);
      p.remote=null;
    }
  }
  view.update(p,null); // Scoped view
  close(scene.getObjectByName('Drone Trợ Thủ').scale.x,.001);
  view.update(s.bots[0],camera);
  close(scene.getObjectByName('Drone Khai Hoả').scale.x,.001);
  assert.equal(scene.getObjectsByProperty('name','Drone Trợ Thủ').length,1);
  p.hp=0;view.update(p,camera);
  assert.equal(scene.children[0].visible,false);
});

test('Paired drone rigs stay opposite about the owner through a turn, crouch, jump and target lock',t=>{
  canvas(t);
  for(const index of [0,1]){
    const s=scenario(),p=s.party[index],scene=new T.Scene(),view=droneView(scene,s);
    equip(p,index?trait.medic:trait.gunner);
    s.start();view.update(s.me);
    const solo=scene.getObjectByName(index?'Drone Trợ Thủ':'Drone Khai Hoả');
    const before=solo.getWorldPosition(new T.Vector3());
    close(before.z-p.z,.14);
    close(Math.abs(before.x-p.x),.5);
    equip(p,index?trait.gunner:trait.medic);
    s.perks.reset();view.update(s.me);
    const gun=scene.getObjectByName('Drone Khai Hoả'),aid=scene.getObjectByName('Drone Trợ Thủ');
    assert.equal(index?aid:gun,solo);
    const field=scene.getObjectsByProperty('isMesh',true).find(m=>m.geometry.type==='CircleGeometry');
    assert.ok(gun&&aid&&field);
    close(field.geometry.parameters.radius,3.5);
    for(let i=0;i<=72;i++){
      const yaw=i*Math.PI/36;
      s.time=i/10;
      p.x=i*.05-2;p.z=2*Math.sin(yaw);p.duck=i<24?0:1;p.height=i<24?.4*Math.sin(i*Math.PI/24):0;
      if(index)p.yaw=yaw-Math.PI;
      else p.lookYaw=yaw;
      p.medicCycle=s.time;
      p.perk.gunner.shot={x:p.x-1.5,y:1.2,z:p.z+2,at:s.time,side:1};
      view.update(s.me);
      scene.updateMatrixWorld(true);
      const a=gun.getWorldPosition(new T.Vector3()),b=aid.getWorldPosition(new T.Vector3());
      close((a.x+b.x)/2,p.x);close((a.z+b.z)/2,p.z);
      close(a.x-b.x,Math.cos(yaw));close(a.z-b.z,-Math.sin(yaw));
      for(const point of [a,b])assert.ok(Math.abs(point.y-(s.arena.ground(p.x,p.z)+p.height+1.86-.35*p.duck))<.046);
      assert.ok(!new T.Box3().setFromObject(gun).intersectsBox(new T.Box3().setFromObject(aid)));
      const center=field.getWorldPosition(new T.Vector3());
      close(center.x,p.x);close(center.z,p.z);
      assert.equal(field.visible,i<50);
    }
  }
});

test('Both drones use the moving owner for range, even on the opposite side of the corresponding rig',()=>{
  const s=scenario(),[p,q,r]=s.party;
  equip(p,trait.gunner,trait.medic);s.start();
  s.arena.open=()=>true;
  const enemy={type:'walker',hp:20,height:0,kit:{}},outside={...enemy};
  s.mobs.push(enemy,outside);
  q.hp=r.hp=50;
  for(const sign of [1,-1]){
    p.x=sign*4;p.z=sign*2;p.lookYaw=sign===1?0:Math.PI;
    // Each in-range target is 4 m from its drone, while the excluded one is only 3.01 m from it.
    for(const [unit,offset] of [[enemy,-3.5],[outside,3.51],[q,3.5],[r,-3.51]]){
      unit.x=p.x+offset*sign;unit.z=p.z;
    }
    const hp=enemy.hp,health=q.hp;
    for(let i=0;i<30;i++){s.time+=1/60;s.perks.advance(1/60);}
    assert.ok(enemy.hp<hp);assert.equal(outside.hp,20);
    assert.equal(q.hp,health+2);assert.equal(r.hp,50);
  }
});
