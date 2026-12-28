import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../vendor/three.module.min.js';
import {beams,initBeam} from '../src/effects/beams.js';
import {metre} from '../src/effects/sand.js';
import {laserEffect,laserThreat} from '../src/effects/laser-view.js';

function charge(age=.2) {
  const o={kind:'laser',owner:{team:0,hp:100},yaw:0,pitch:0,age};
  initBeam(o,new Vector3(0,1.63,0),new Vector3(0,0,-1));
  return o;
}
const enemy={team:1,hp:100,duck:0,height:0,x:0,z:-10};

test('Scout warning follows the flat ends, sides and elevation of the damage volume',()=>{
  const o=charge();
  for(const sign of [-1,1]) {
    const edge=sign*1.25*metre;
    assert.equal(laserThreat([o],{...enemy,x:edge,z:-18*metre}),o);
    assert.equal(laserThreat([o],{...enemy,x:edge+sign*.001}),null);
  }
  for(const z of [-18*metre-.001,.001]) assert.equal(laserThreat([o],{...enemy,z}),null);
  assert.equal(laserThreat([o],{...enemy,height:3}),null);
  assert.equal(laserThreat([o],enemy),o);
});
test('Only living enemies in an active charge see the most urgent warning',()=>{
  const a=charge(),b=charge(1.4);
  for(const pov of [null,{...enemy,hp:0},{...enemy,team:0}]) assert.equal(laserThreat([a,b],pov),null);
  assert.equal(laserThreat([a,b],enemy),b);
  b.age=beams.laser.delay;
  assert.equal(laserThreat([a,b],enemy),a);
  a.owner.hp=0;
  assert.equal(laserThreat([a,b],enemy),null);
});
test('The charging and firing effects span exactly the laser hitbox',()=>{
  for(const discharge of [false,true]) {
    const o=charge(),fx=laserEffect(o,discharge);
    assert.deepEqual(fx.children[0].scale.toArray(),[2.5*metre,2.5*metre,18*metre]);
    assert.equal(fx.children[0].position.z,-9*metre);
    const before=fx.children[1].children[0].scale.x;
    o.age=1.3;
    fx.userData.animate(.016,enemy,.25);
    assert.notEqual(fx.children[1].children[0].scale.x,before);
    fx.updateMatrixWorld(true);
    fx.traverse(obj=>assert.ok(obj.matrixWorld.elements.every(Number.isFinite)));
  }
});
