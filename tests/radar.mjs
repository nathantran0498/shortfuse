import test from 'node:test';
import assert from 'node:assert/strict';
import {createNoiseTrail} from '../radar.js';
import {audibility,noiseKind} from '../acoustics.js';

test('map ring ends at the same distance as game audio and AI hearing',()=>{
  const trail=createNoiseTrail();
  for(const [cue,id,meters] of [['pistol','usp',20],['rifle','acr',20],['rifle','ak',23],
      ['step',null,23],['jump',null,23],['land',null,23],['tap',null,23]]) {
    const kind=noiseKind(cue,id);
    trail.emit(kind,0);
    const pulse=trail.read(15);
    assert.equal(pulse.meters,meters);
    const gain=x=>audibility({x,z:0},{x:0,z:0},kind);
    assert(gain(pulse.radius-.01)>0);
    assert.equal(gain(pulse.radius),0);
    assert.equal(trail.read(1000),undefined);
  }
});

test('running overrides silenced fire until footsteps fade, then the ring clears',()=>{
  const trail=createNoiseTrail();
  trail.emit('step',0);
  trail.emit('suppressed',100);
  assert.equal(trail.read(150).meters,23);
  trail.emit('step',250);
  assert.equal(trail.read(405).meters,23);
  assert.equal(trail.read(650).meters,20);
  assert(trail.read(900).opacity<1);
  assert.equal(trail.read(930),undefined);
  trail.emit('jump',1000);
  trail.emit('land',1545);
  assert.equal(trail.read(1700).meters,23);
  trail.clear();
  assert.equal(trail.read(1700),undefined);
});
