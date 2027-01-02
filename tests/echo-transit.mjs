import test from 'node:test';
import assert from 'node:assert/strict';
import {ground,roof,roofAccess,allowed,phaseIndex,phaseStart,entrances,ladders,missions,center} from '../src/maps/transit-layout.js';

test('TRANSIT · route anchors and phase entries stand on the correct floor',()=>{
  for(const [i,step] of phaseStart.entries()){
    const [x,y,z]=entrances[i];
    assert.equal(phaseIndex(step),i);
    assert.equal(ground(x,z,step),y);
  }
  assert.equal(new Set(missions.map(m=>m[0])).size,missions.length);
  assert.equal(center(6),90);
});
test('TRANSIT · service cut, raised approach and drawbridge',()=>{
  assert.equal(ground(-25.6,80,0),-1.7);
  assert.equal(ground(-20,79,0),3.2);
  assert.equal(ground(-20,70,0),1.6);
  assert.equal(ground(-20,88,0),1.6);
  assert.equal(ground(-3,90,2),null);
  assert.equal(ground(-3,90,3),0);
  assert.equal(ground(-3,90,4),null);
});
test('TRANSIT · retract the rear pair, seal both roof hatches and unlock the cab',()=>{
  for(const z of ladders){
    assert.equal(roofAccess(0,z),true);
    assert.equal(ground(0,z,5,true),roof);
    assert.equal(ground(0,z,6,true),null);
    assert.equal(ground(0,z,6),null);
  }
  assert.equal(ground(0,60,4),null);
  assert.equal(ground(0,60,5),0);
  assert.equal(ground(0,36,5),null);
  assert.equal(ground(0,36,6),0);
  assert.equal(ground(1.35,45,6),null);
  assert.equal(ground(0,18,9),null);
  assert.equal(ground(0,-5,10),0);
  assert.equal(allowed(.25,36,6,false,[[0,36,1,.5,0]]),false);
});
