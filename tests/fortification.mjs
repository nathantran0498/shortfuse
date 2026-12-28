import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../vendor/three.module.min.js';
import {createArena} from '../src/maps/arena.js';
import {createSkills,kindOf,canUseDuringBuy} from '../src/agents/skills.js';
import {keys,heroes} from '../src/agents/agents.js';
import {cameraSees} from '../src/bots/spotting.js';
import {wallBreak} from '../src/effects/fortification.js';
import {createDevice} from '../src/effects/skill-view.js';
import {hitsDevice,initBeam} from '../src/effects/beams.js';

function setup(){
  const layout={walls:[],spawns:[],bounds:[20,20]},arena=createArena(layout);
  const p={hero:'Bastion',x:0,z:0,team:0,hp:100,height:0,duck:0,kit:{C:1,refundable:{C:1}}};
  const walls=[],effects=[];
  const s=createSkills({arena,layout,walls,roster:[p],sound(){},fx:(kind,o)=>effects.push([kind,o.hp])});
  const yaw=Math.PI/4;
  const ghost=s.preview(p,'wall',0,0,false,false,yaw);
  assert(ghost.valid);
  assert(s.cast(p,'C',0,0,false,{wallYaw:yaw}));
  const wall=s.owned(p,'wall');
  for(const prop in ghost.at) assert.equal(wall[prop],ghost.at[prop]);
  return {p,wall,s,arena,walls,effects};
}

test('Nine defensive devices are allowed behind barriers',()=>{
  const setup=heroes.flatMap(hero=>keys.map(key=>kindOf({hero},key))).filter(canUseDuringBuy);
  assert.deepEqual(setup.sort(),['alarm','atomizer','camera','gate','interceptor','perfume','rift','sensor','trap']);
});

test('Diagonal cover has no invisible corners for walking, gunfire, spotting or beams',()=>{
  const {wall,arena,s,walls,p}=setup();
  const along=new T.Vector3(1,0,-1).normalize(),normal=new T.Vector3(1,0,1).normalize();
  const at=(x,z)=>new T.Vector3(wall.x,1,wall.z).addScaledVector(along,x).addScaledVector(normal,z);
  const shot=x=>s.intersect(new T.Ray(at(x,2),normal.clone().negate()),4);
  assert(!arena.open(at(2,2),at(2,-2)));
  assert(arena.open(at(4.4,2),at(4.4,-2),.33));
  assert(arena.next(at(0,2),at(0,-2)));
  assert(!arena.clear(2,wall.z-2));
  assert(arena.clear(2,wall.z+2));
  assert(Math.abs(shot(2).d-1.83)<1e-7);
  assert(!shot(4.4));
  const cam=new T.PerspectiveCamera(80,1,.025,125);
  cam.position.copy(at(0,3));cam.lookAt(at(0,0));cam.updateMatrixWorld();
  const visible=z=>cameraSees(cam,false,walls,{...at(0,z),height:0,duck:0});
  assert(visible(1.5));assert(!visible(-1.5));
  for(const [offset,hit] of [[0,true],[1.6,false]]) {
    const beam={kind:'laser',yaw:-Math.PI/4};
    initBeam(beam,at(-8,offset),along);
    assert.equal(hitsDevice(beam,wall.box),hit);
  }
  s.hitObject(wall,600,1-wall.owner.team);
  assert(arena.open(at(2,2),at(2,-2)) && visible(-1.5));
  p.kit.C=1;p.z=-18;
  assert(!s.preview(p,'wall',0,0,false,false,Math.PI/4).valid);
});

test('Armour gauge drains, cracks spread and both destruction and expiry release debris',()=>{
  for(const destroy of [true,false]){
    const {s,wall,effects}=setup();
    const g=createDevice(wall);
    assert.equal(g.rotation.y,wall.yaw);
    const cracks=g.children.at(-1);
    const rails=g.children.filter(m=>m.scale.y===.085 && m.scale.z===.346);
    const gauge=()=>rails.reduce((sum,r)=>sum+r.scale.x,0);
    const full=gauge();
    assert(full>0 && cracks.geometry.drawRange.count===0);
    let last=0;
    for(const damage of [150,150,150]){
      s.hitObject(wall,damage,1-wall.owner.team);g.userData.animate(.1);
      assert(Math.abs(gauge()/full-wall.hp/600)<1e-6);
      assert(cracks.geometry.drawRange.count>last);
      last=cracks.geometry.drawRange.count;
    }
    if(destroy) s.hitObject(wall,150,1-wall.owner.team);
    else {wall.age=44.99;s.tick(.02,false);}
    assert.deepEqual(effects,[['break',destroy?0:150]]);
    const debris=wallBreak(wall,()=>0);
    assert.equal(debris.children.length,destroy?3:2);
    for(const age of [.1,.34,.8]) {
      debris.userData.sample(age);
      for(const m of debris.children) assert(m.instanceMatrix.array.every(Number.isFinite));
    }
    debris.userData.dispose();g.userData.dispose();
  }
});

function mounted(hero,angle=.47,tilt=.18,width=7) {
  const layout={walls:[],spawns:[],bounds:[20,20]},arena=createArena(layout);
  const p={hero,x:0,z:0,team:0,hp:100,height:0,duck:0,kit:{C:1,E:1,refundable:{C:1}}};
  const enemy={...p,team:1,x:10,kit:{}};
  const face=new T.Mesh(new T.PlaneGeometry(width,7),new T.MeshBasicMaterial());
  face.position.set(0,1.63,-5);
  face.rotation.set(tilt,angle,0,'YXZ');
  face.updateMatrixWorld();
  const normal=new T.Vector3(0,0,1).applyQuaternion(face.quaternion);
  // This coarse box should not mask the sloped face beneath it.
  const walls=[new T.Box3(new T.Vector3(-3,0,-6),new T.Vector3(3,4,-4))];
  const s=createSkills({arena,layout,walls,architecture:face,roster:[p,enemy],sound(){},fx(){},alert(){}});
  return {s,p,enemy,face,normal,arena};
}

test('Wall devices follow the real face on straight, diagonal and tilted surfaces',()=>{
  for(const [hero,key,kind] of [['Miro','E','camera'],['Amore','C','atomizer'],['Coda','E','sensor']]) {
    for(const [angle,tilt] of [[0,0],[.58,0],[.47,-.25],[-.38,.2]]) {
      const {s,p,face,normal}=mounted(hero,angle,tilt);
      const ghost=s.preview(p,kind,0,0);
      assert(ghost.valid,kind);
      assert(s.cast(p,key,0,0));
      const o=s.owned(p,kind);
      if(kind==='sensor') {
        assert(o.path.normal.distanceTo(normal)<1e-6);
        assert(o.path.mount.distanceTo(face.position)<1e-6);
      } else {
        const model=createDevice(o);
        const axis=new T.Vector3(0,0,-1).applyQuaternion(model.quaternion);
        assert(axis.distanceTo(normal)<1e-6);
        const anchor=kind==='camera'?new T.Vector3(0,.133,.222):new T.Vector3(0,.141,.14);
        assert(model.localToWorld(anchor).distanceTo(face.position)<1e-6);
        assert(model.position.distanceTo(ghost.at)<1e-6);
      }
    }
    const {s,p}=mounted(hero,0,0,.12);
    assert(!s.preview(p,kind,0,0).valid && !s.cast(p,key,0,0));
    assert.equal(p.kit[key],1);
  }
});

test('Rift preview, contact, model and collision share a diagonal plane',()=>{
  const {s,p,enemy,normal,arena}=mounted('Suture',.72,0);
  const preview=s.preview(p,'rift',0,0);
  assert(preview.valid && s.cast(p,'C',0,0));
  const o=s.owned(p,'rift'),model=createDevice(o);
  const direction=new T.Vector3(o.x-o.seam.x,0,o.z-o.seam.z).normalize();
  assert(direction.distanceTo(normal)<1e-6);
  assert.equal(o.yaw,preview.at.yaw);
  const side=new T.Vector3(normal.z,0,-normal.x);
  Object.assign(enemy,{x:o.x+side.x,z:o.z+side.z});
  s.tick(.01,false);assert(!o.barrier);
  Object.assign(enemy,{x:o.x,z:o.z});
  s.tick(.01,false);assert(o.barrier);
  assert(arena.clear(enemy.x,enemy.z));
  model.userData.animate();
  const panel=model.children[1];
  assert(Math.abs(new T.Vector3(1,0,0).applyQuaternion(panel.quaternion).dot(normal))>.9999);
  const mid=new T.Vector3(o.x,1,o.z);
  assert(!arena.open(mid.clone().add(side),mid.clone().sub(side)));
  assert(o.barrier.distanceToPoint(mid)<1e-6);
  assert(o.barrier.distanceToPoint(mid.clone().add(side))>.9);
});
