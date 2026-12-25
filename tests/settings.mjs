import test from 'node:test';
import assert from 'node:assert/strict';
import {actionCode,controls,cleanOptions,keyLabel,rebind,resetKeys} from '../controls.js';
import {skillSlot} from '../skill-icons.js';

test('Key swaps are reversible, aliases follow the action and Escape is reserved',t=>{
  t.after(resetKeys);
  assert(rebind('KeyE','KeyJ'));
  assert.equal(actionCode('KeyJ'),'KeyE');
  assert.equal(actionCode('KeyE'),'');
  assert(rebind('KeyQ','KeyJ'));
  assert.equal(keyLabel('KeyE'),'Q');
  assert.equal(actionCode('KeyJ'),'KeyQ');
  assert.equal(actionCode('KeyQ'),'KeyE');
  assert(!rebind('KeyW','Escape'));
  assert.equal(actionCode('Escape'),'Escape');
  assert(rebind('KeyF','Numpad4'));
  assert.equal(actionCode('Digit4'),'KeyF');
  assert.equal(actionCode('Numpad4'),'KeyF');
  assert.equal(actionCode('KeyF'),'Digit4');
  assert.equal(actionCode('ControlRight'),'ControlLeft');
  assert.match(skillSlot({hero:'Miro',kit:{E:1}},'E'),/<kbd>Q<\/kbd>/);
  assert.deepEqual(cleanOptions(JSON.parse(JSON.stringify(controls))),controls);
});

test('Corrupt bindings, invalid slider values and markup cannot enter the HUD',()=>{
  const config=cleanOptions();
  config.bindings.KeyR='<button>';
  config.effects=-1;
  config.sight={offset:9,length:500,thickness:0,dot:false,size:4};
  const clean=cleanOptions(config);
  assert.equal(clean.bindings.KeyR,'KeyR');
  assert.equal(clean.effects,100);
  assert.deepEqual(clean.sight,{offset:9,thickness:2,length:6,dot:false,size:4});
  config.bindings.KeyR='KeyB';
  assert.equal(cleanOptions(config).bindings.KeyR,'KeyR');
});

test('Radio can swap with another action and old key sets using V are preserved',t=>{
  t.after(resetKeys);
  const legacy=cleanOptions();
  delete legacy.bindings.KeyV;
  legacy.bindings.KeyE='KeyV';
  legacy.bindings.KeyG='KeyL';
  const {bindings}=cleanOptions(legacy);
  assert.equal(bindings.KeyG,'KeyL');
  assert.equal(bindings.KeyE,'KeyV');
  assert.equal(bindings.KeyV,'KeyZ');
  assert.equal(new Set(Object.values(bindings)).size,Object.keys(bindings).length);
  assert(rebind('KeyV','KeyQ'));
  assert.equal(actionCode('KeyQ'),'KeyV');
  assert.equal(actionCode('KeyV'),'KeyQ');
});
