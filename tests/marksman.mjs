import test from 'node:test';
import assert from 'node:assert/strict';
import {marksmanTiming, marksmanCue} from '../src/modes/campaign/echo-marksman.js';

test('The Marksman warns for 1.15 seconds, then fires once at the transition',()=>{
  assert.ok(Math.abs(marksmanTiming.fire-marksmanTiming.warningStart-1.15)<1e-10);
  assert.equal(marksmanCue('Fire',.5499).warning,false);
  assert.equal(marksmanCue('Fire',.55).warning,true);
  assert.equal(marksmanCue('Fire',1.699).flash,false);
  assert.equal(marksmanCue('Fire',1.699).warning,true);
  assert.equal(marksmanCue('Fire',1.70).warning,false);
  assert.equal(marksmanCue('Fire',1.70).flash,true);
  assert.equal(marksmanCue('Fire',1.84).flash,false);
});
test('Aim holds the laser without firing. Interruption cancels all shot effects',()=>{
  for(const clip of ['Ready','Run','Walk','Reload','Hit_Body','Hit_Leg','Hit_Head','Fall']){
    for(const t of [.56,1.71]){
      const q=marksmanCue(clip,t);
      assert.ok(!q.warning&&!q.flash&&q.progress===0);
    }
  }
  assert.equal(marksmanCue('Aim',1.7).warning,true);
  assert.equal(marksmanCue('Aim',1.7).flash,false);
  assert.equal(marksmanCue('Aim',1.94).warning,false);
});
test('Marksman preview can scrub backwards and use retimed clip events',()=>{
  const t={warningStart:1,fire:3,aimEnd:4};
  assert.equal(marksmanCue('Fire',3,t).flash,true);
  assert.equal(marksmanCue('Fire',2,t).progress,.5);
  assert.equal(marksmanCue('Fire',1,t).progress,0);
  assert.equal(marksmanCue('Fire',.9,t).warning,false);
});
