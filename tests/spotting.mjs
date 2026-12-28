import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,PerspectiveCamera,Vector3,Ray} from '../vendor/three.module.min.js';
import {cameraSees,createSpotting} from '../src/bots/spotting.js';
import {botSees} from '../src/bots/bot-ai.js';

const actor=(team,slot,x=0,z=0)=>({team,slot,x,z,hp:100,height:0,duck:0,group:{rotation:{y:0}}});

test('squad vision shares all contacts and starts separate 2 s timers after the last observer turns away',()=>{
  const a=actor(0,0),b=actor(0,1),e=actor(1,0,6,-9),f=actor(1,1,7,9);
  const roster=[a,b,e,f],s=createSpotting();
  const seen=()=>[...s.contacts(0)];
  const update=(dt,visible)=>s.update(roster,(p,q)=>visible.get(p)?.includes(q),dt);
  update(.1,new Map([[a,[e]],[b,[e,f]]]));
  assert.equal(seen().length,2);
  assert.deepEqual([...s.contacts(1)],[]);
  assert.equal(s.nearest(a).x,6);
  e.x=3;
  update(.75,new Map([[b,[e]]]));
  assert.deepEqual(seen(),[{x:3,z:-9,lost:0},{x:7,z:9,lost:.75}]);
  b.hp=0;
  e.x=-5;
  update(1.25,new Map([[b,[e,f]]]));
  assert.deepEqual(seen(),[{x:3,z:-9,lost:1.25}]);
  update(.749,new Map());
  assert.equal(seen().length,1);
  update(.001,new Map());
  assert.equal(seen().length,0);
});

test('reacquisition, death, buy barriers and team changes never carry a stale mark',()=>{
  const a=actor(0,0),e=actor(1,0);
  const s=createSpotting(),update=(visible,buy=false)=>s.update([a,e],()=>visible,.5,buy);
  update(true);
  update(false);
  e.x=12;
  update(true);
  assert.deepEqual(s.nearest(a),{x:12,z:0,lost:0});
  e.hp=0;
  update(true);
  assert.equal(s.nearest(a),undefined);
  e.hp=100;
  update(false);
  assert.equal(s.nearest(a),undefined);
  update(true);
  update(true,true);
  assert.equal(s.nearest(a),undefined);
  update(true);
  s.clear();
  a.team=1;e.team=0;
  update(false);
  assert.equal(s.nearest(a),undefined);
  assert.equal(s.nearest(e),undefined);
});

test('player sight respects the lens, pitch, circular scope and walls at different heights',()=>{
  const camera=new PerspectiveCamera(68,16/9,.025,125);
  camera.position.y=1.63;
  camera.updateMatrixWorld();
  const target=actor(1,0,0,-10);
  const visible=(walls=[],scope=false)=>cameraSees(camera,scope,walls,target);
  const wall=new Box3(new Vector3(-2,0,-6),new Vector3(2,3,-4));
  assert(visible());
  assert(!visible([wall]));
  wall.max.y=1.5;
  assert(visible([wall]));
  target.duck=1;
  assert(!visible([wall]));
  target.duck=0;
  target.z=10;
  assert(!visible());
  target.z=-10;
  camera.rotation.x=1.2;
  camera.updateMatrixWorld();
  assert(!visible());
  camera.rotation.x=0;
  camera.updateMatrixWorld();
  camera.fov=19;
  camera.updateProjectionMatrix();
  target.x=2;
  assert(visible() && !visible([],true));
  target.x=0;
  assert(visible([],true));
});

test('bot spotting requires facing, sight range and a clear angle, independent of hearing',()=>{
  const bot=actor(0,0),target=actor(1,0,0,-8),clear={open:()=>true};
  assert(botSees(bot,target,clear));
  assert(!botSees(bot,target,{open:()=>false}));
  target.z=-36;
  assert(!botSees(bot,target,clear));
  target.z=1;
  assert(!botSees(bot,target,clear));
  bot.group.rotation.y=Math.PI;
  assert(botSees(bot,target,clear));
});

test('A transparent Suture barrier intersects shots but allows normal vision',()=>{
  const camera=new PerspectiveCamera(68,16/9,.025,125);
  camera.position.y=1.63;camera.updateMatrixWorld();
  const target=actor(1,0,0,-6);
  const box=new Box3(new Vector3(-3,0,-3.1),new Vector3(3,2.5,-3));
  assert(!cameraSees(camera,false,[box],target));
  box.transparent=true;
  assert(new Ray(camera.position,new Vector3(0,0,-1)).intersectsBox(box));
  assert(cameraSees(camera,false,[box],target));
  assert(!cameraSees(camera,false,[box],target,()=>true));
});
