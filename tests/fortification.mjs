import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../vendor/three.module.min.js';
import {createArena} from '../arena.js';
import {createSkills,kindOf,canUseDuringBuy} from '../skills.js';
import {keys,heroes} from '../agents.js';
import {cameraSees} from '../spotting.js';
import {wallBreak} from '../fortification.js';
import {createDevice} from '../skill-view.js';
import {hitsDevice,initBeam} from '../beams.js';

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

test('Seven defensive devices are allowed behind barriers',()=>{
  const setup=heroes.flatMap(hero=>keys.map(key=>kindOf({hero},key))).filter(canUseDuringBuy);
  assert.deepEqual(setup.sort(),['alarm','atomizer','camera','perfume','rift','sensor','trap']);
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
  s.hitObject(wall,600);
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
      s.hitObject(wall,damage);g.userData.animate(.1);
      assert(Math.abs(gauge()/full-wall.hp/600)<1e-6);
      assert(cracks.geometry.drawRange.count>last);
      last=cracks.geometry.drawRange.count;
    }
    if(destroy) s.hitObject(wall,150);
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
