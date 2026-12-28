import test from 'node:test';
import assert from 'node:assert/strict';
import {actionCode,controls,cleanOptions,keyLabel,rebind,resetKeys} from '../src/core/controls.js';
import {skillSlot} from '../src/ui/skill-icons.js';
import {captureGameShortcuts} from '../src/core/game-keyboard.js';
import {gait,crouchSpeed} from '../src/core/movement.js';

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

test('Ctrl + Shift + movement suppresses browser commands but still reaches crouch and strafe, including repeats',()=>{
  const host=new EventTarget(),keys=new Set();
  let state='play';
  captureGameShortcuts(()=>state,host);
  host.addEventListener('keydown',e=>keys.add(actionCode(e.code)));
  host.addEventListener('keyup',e=>keys.delete(actionCode(e.code)));
  function blocked(code,options={},type='keydown') {
    const e=Object.assign(new Event(type,{cancelable:true}),{code,...options});
    return !host.dispatchEvent(e);
  }
  const both={ctrlKey:true,shiftKey:true};
  for(const key of ['ControlLeft','ShiftRight','KeyD']) assert(blocked(key,both));
  assert(blocked('KeyD',{...both,repeat:true}));
  assert(keys.has('KeyD') && keys.has('ShiftLeft') && keys.has('ControlLeft'));
  const player={duck:0};
  assert.equal(gait(player,keys,.2),crouchSpeed);
  assert.equal(player.duck,1);
  for(const key of ['KeyD','ShiftRight','ControlLeft']) assert(blocked(key,{},'keyup'));
  assert.equal(keys.size,0);
  for(const key of ['KeyS','KeyD','KeyR','KeyA','KeyF','KeyB','Digit1','Tab','Equal','Minus','KeyW'])
    assert(blocked(key,{ctrlKey:true}));
  assert(blocked('KeyD',{metaKey:true}));
  assert(blocked('ArrowLeft',{altKey:true}));
  assert(blocked('F5'));
  assert(blocked('Escape') && keys.has('Escape'));
  assert(blocked('',both,'wheel'));
  assert(!blocked('',{},'wheel'));
  host.matches=()=>true;
  assert(!blocked('KeyD',both));
  host.document={pointerLockElement:{}};
  assert(blocked('KeyD',both));
  delete host.matches;
  for(state of ['picker','shop','finishing']) assert(blocked('KeyD',both));
  for(state of ['ready','loading','paused','end']) {
    assert(!blocked('KeyD',both));
    assert(!blocked('Tab'));
    assert(!blocked('',both,'wheel'));
  }
});

test('An existing binding on Y is preserved when Rewind inspect is introduced',()=>{
  const legacy=cleanOptions();
  delete legacy.bindings.KeyY;
  legacy.bindings.KeyR='KeyY';
  const {bindings}=cleanOptions(legacy);
  assert.equal(bindings.KeyR,'KeyY');
  assert.equal(bindings.KeyY,'KeyZ');
  assert.equal(cleanOptions().bindings.KeyY,'KeyY');
});
