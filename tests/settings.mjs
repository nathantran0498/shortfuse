import test from 'node:test';
import assert from 'node:assert/strict';
import {actionCode,controls,cleanOptions,keyLabel,rebind,resetKeys} from '../controls.js';
import {skillSlot} from '../skill-icons.js';

test('Key swaps are reversible, aliases follow the action and Escape is reserved',t=>{
  t.after(resetKeys);
  assert(rebind('KeyE','KeyV'));
  assert.equal(actionCode('KeyV'),'KeyE');
  assert.equal(actionCode('KeyE'),'');
  assert(rebind('KeyQ','KeyV'));
  assert.equal(keyLabel('KeyE'),'Q');
  assert.equal(actionCode('KeyV'),'KeyQ');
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
