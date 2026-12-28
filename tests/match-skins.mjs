import test from 'node:test';
import assert from 'node:assert/strict';
import {rollBotLoadouts} from '../src/weapons/match-skins.js';

test('New skins participate in separate rolls for each weapon at match start',()=>{
  const items=[{weapon:'deagle',id:'goldsmith'},{weapon:'deagle',id:'jade'},{weapon:'ak',id:'ice'}];
  const rolls=[.1,.5,.9,.6,.4,.8];
  const sets=rollBotLoadouts(3,items,()=>rolls.shift());
  assert.deepEqual(sets,[
    {deagle:null,ak:'ice'},{deagle:'goldsmith',ak:null},{deagle:'jade',ak:'ice'}
  ]);
  assert.equal(rolls.length,0);
});

test('A uniform draw still mixes default and skinned weapons without favoring a fixed slot',()=>{
  for(const count of [5,9]) for(const sample of [0,.99]) {
    const loadouts=rollBotLoadouts(count,undefined,()=>sample);
    assert.equal(new Set(loadouts.map(set=>set.deagle)).size,2);
    assert.equal(loadouts[Math.floor(count*sample)].deagle,sample===0?'goldsmith':null);
  }
  assert.deepEqual(rollBotLoadouts(0),[]);
});
