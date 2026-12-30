import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from '../vendor/three.module.min.js';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';

const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
const hooks=registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
const {nestView}=await import('../src/modes/campaign/hivemind-view.js');
hooks.deregister();

function setup(t,wave){
  const gradient=()=>({addColorStop(){}});
  const c=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>c})};
  t.after(()=>{delete globalThis.document;});
  const scene=new T.Scene(),draw=nestView(scene);
  const s=scenario('Scout',()=>{},()=>.43,null,stages[3],'normal',true);
  s.wave=s.cleared=wave;s.start();
  function frame(at){
    s.clock=at;draw(at,s.nest);
    scene.updateMatrixWorld(true);
    scene.traverseVisible(o=>{
      if(o.isInstancedMesh){
        assert(o.count<=o.instanceMatrix.count);
        assert(o.instanceMatrix.array.every(Number.isFinite));
      }
    });
  }
  function active(name){
    const nodes=[];
    scene.traverseVisible(o=>{if(o.name===name)nodes.push(o);});
    return nodes;
  }
  frame(0);
  return {scene,s,d:s.nest,frame,active};
}

test('Both methods of severing a feed animate one seam, one plate and no repeat burst',t=>{
  const {scene,s,d,frame,active}=setup(t,1);
  const [left,right]=d.wires;
  const upper=scene.getObjectByName('Ceiling feed').getObjectByName('Severed tip');
  const lower=scene.getObjectByName('Floor feed').getObjectByName('Severed tip');
  const pos=o=>o.getWorldPosition(new T.Vector3());
  assert(pos(upper).distanceTo(pos(lower))<.001);
  assert.equal(active('Severed tip').length,0);
  frame(1);
  d.cut(left,{x:left.x+2,z:left.z});
  frame(1.08);
  assert.equal(active('Feed rupture').length,1);
  assert.equal(active('Plate fracture').length,0);
  assert.equal(active('Severed tip').length,2);
  assert(pos(upper).y>pos(lower).y);
  frame(1.5);
  assert.equal(active('Plate fracture').length,1);
  assert(pos(lower).x<left.x-.8);
  assert(pos(lower).y>.24&&pos(lower).y<.5);
  frame(2.05);
  assert.equal(active('Ceiling sparks').length,1);
  frame(4);
  assert(pos(upper).y>5);
  const settled=pos(upper);
  d.cut(left,{x:left.x-2,z:left.z});frame(4.1);
  assert.equal(left.cutAt,1);
  assert.deepEqual(pos(upper),settled);
  assert.equal(active('Feed rupture').length,0);
  assert.equal(active('Ceiling sparks').length,0);
  d.carrier=s.me;s.me.x=right.x-.6;s.me.z=right.z;
  d.operate(s.me,2.99,true);frame(7.09);
  assert.equal(active('Feed rupture').length,0);
  d.operate(s.me,.02,true);frame(7.3);
  assert(d.done);assert.equal(active('Feed rupture').length,1);
  assert.equal(active('Severed tip').length,4);
  assert.equal(active('Plate fracture').length,1);
  frame(11);
  assert.equal(active('Plate fracture').length,0);
  assert.equal(active('Feed rupture').length,0);
});

test('Direct UV start keeps severed feeds at rest and only the final lock joins both arcs',t=>{
  const {s,d,frame,active}=setup(t,2);
  assert.equal(active('Severed tip').length,4);
  for(const name of ['Plate fracture','Feed rupture','Ceiling sparks','UV lock rupture','Tower sync'])
    assert.equal(active(name).length,0);
  s.uv.active=6;
  for(let i=0;i<4;i++){
    s.uv.index=Math.floor(i/2);
    frame(i*2);
    d.shoot(d.lock,30,s.me);frame(i*2+.04);
    assert.equal(active('UV lock rupture').length,0);
    d.shoot(d.lock,100,s.me);
    if(i===3)d.proof-=.21;
    frame(i*2+.25);
    assert.equal(active('UV lock rupture').length,1);
    assert.equal(active('Tower sync').length,i===3?2:0);
    assert.equal(active('UV core flare').length,i===3?1:0);
  }
  d.proof=0;frame(10);
  assert.equal(active('Tower sync').length+active('UV core flare').length+active('UV lock rupture').length,0);
});

test('Only a successful charge discharges the tower at the actual contact and reuses its meshes',t=>{
  const {s,d,frame,active}=setup(t,3);
  const tower=d.towers[0],target={tower,x:tower.x+2.17,z:tower.z};
  const boss={x:target.x+2,z:target.z,kit:{}};
  assert.equal(active('Feed rupture').length,0);
  assert(!d.crash(boss,target));frame(1);
  assert.equal(active('Tower impact').length,0);
  boss.x=target.x+.05;assert(d.crash(boss,target));
  boss.x+=2;
  frame(1.14);
  const [hit]=active('Tower impact');
  assert.equal(hit.position.x,target.x+.05);
  assert.equal(active('UV overload').length,1);
  assert.equal(active('UV return').length,1);
  frame(2.7);
  for(const name of ['Tower impact','UV overload','UV return'])assert.equal(active(name).length,0);
  s.clock=27;tower.timer=0;boss.x=target.x;
  assert(d.crash(boss,target));frame(27.08);
  assert.equal(active('Tower impact')[0],hit);
  assert.equal(hit.position.x,target.x);
});
