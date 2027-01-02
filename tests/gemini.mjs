import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../vendor/three.module.min.js';
import {sequences,score,staging,linkState,frameEffects,windowSeconds} from '../src/modes/campaign/echo-gemini.js';

const clips = i => sequences.filter(s=>s.solo===-1 || s.solo===i).map(s=>s.key);
test('Gemini models have compatible locomotion but distinct special actions',()=>{
  assert.equal(new Set(sequences.map(s=>s.key)).size,20);
  assert.equal(clips(0).length,13);
  assert.equal(clips(1).length,13);
  assert.deepEqual(clips(0).filter(k=>!clips(1).includes(k)),['Flash','Dash','Combo']);
  assert.deepEqual(clips(1).filter(k=>!clips(0).includes(k)),['Precision','Shield','Heal']);
});

test('Either twin can revive after ten seconds from ground contact',()=>{
  assert.equal(windowSeconds,10);
  for(const [i,key] of ['Link_A','Link_B'].entries()){
    assert.equal(linkState(key,1.55).active,false);
    assert.equal(linkState(key,1.56).remaining,10);
    assert.equal(linkState(key,6.56).fallen,i);
    assert.equal(linkState(key,11.55).active,true);
    assert.equal(score(key,11.55,i)[0],'Fall');
    assert.equal(linkState(key,11.56).active,false);
    assert.equal(score(key,11.56,i)[0],'Revive');
    assert.notEqual(score(key,11.56,1-i)[0],'Revive');
  }
});
test('Second defeat severs the link and suppresses revival',()=>{
  assert.equal(linkState('Sever',3.51).active,true);
  for(const t of [3.52,4.2,6.5,11.56]){
    assert.equal(linkState('Sever',t).broken,true);
    assert.equal(linkState('Sever',t).active,false);
    for(const i of [0,1])assert.equal(score('Sever',t,i)[0],'Fall');
  }
});
function sample({key,solo},t){
  const actors=[0,1].map(i=>{
    if(solo===1-i)return null;
    const [name,tm]=score(key,t,i);
    assert.ok(clips(i).includes(name));
    const [x,y,z,yaw]=staging(key,i,solo===2 || solo===-1);
    return {name,tm,i,yaw,point:()=>new Vector3(x,y+1,z)};
  });
  return frameEffects(key,t,actors);
}
test('Every scene can be sampled backwards with finite VFX geometry',()=>{
  for(const s of sequences){
    const time=s.duration*.4, first=sample(s,time);
    for(let k=30;k>=0;k--){
      const fx=sample(s,s.duration*k/30);
      for(const [buffer,stride] of [[fx.lines,9],[fx.faces,11],[fx.lights,6]]){
        assert.equal(buffer.length%stride,0);
        assert.ok(buffer.every(Number.isFinite));
      }
    }
    assert.deepEqual(sample(s,time),first);
  }
});
