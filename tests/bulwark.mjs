import test from 'node:test';
import assert from 'node:assert/strict';
import {bulwarkImpacts} from '../src/modes/campaign/echo-bulwark.js';

const times = {block:[.85,68/60,97/60,1.9],hit:.2};
test('Bulwark blocks four impacts on different points of the raised shield',()=>{
  const events=bulwarkImpacts('Block',times);
  assert.deepEqual(events.map(e=>e.at),times.block);
  assert.equal(new Set(events.map(e=>e.x+','+e.y)).size,4);
  assert.ok(events.every(e=>e.bone==='Shield' && e.part==='Prop_'));
});
test('Bulwark distinguishes exposed armour and shield contacts',()=>{
  for(const [clip,zone] of [['Hit_Body','body'],['Hit_Head','head'],['Hit_Leg','legs'],['Fall','body']]){
    const list=bulwarkImpacts(clip,{...times,hit:.35});
    assert.equal(list.length,1);
    assert.equal(list[0].zone,zone);
    assert.equal(list[0].at,.35);
    assert.notEqual(list[0].bone,'Shield');
  }
  for(const name of ['Ready','Walk','Run','Guard','Advance','Bash'])assert.deepEqual(bulwarkImpacts(name,times),[]);
});
