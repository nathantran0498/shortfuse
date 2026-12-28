import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {enemyMask} from '../src/effects/enemy-outline.js';
import {createDevice} from '../src/effects/skill-view.js';

test('Only visible opposing devices get a red tint, restored before rendering hands and allies',()=>{
  for(const screen of [true,false]) {
    const mask=enemyMask(screen),eye={team:0};
    const o={kind:'alarm',owner:{team:1},x:1,y:0,z:2};
    const root=createDevice(o);
    const originals=new Map();
    root.traverse(m=>{if(m.isMesh) originals.set(m,m.material);});
    root.visible=false;
    mask.addUtility(o,root,eye);assert(!mask.enabled);
    root.visible=true;
    mask.addUtility(o,root,{team:1});assert(!mask.enabled);
    mask.addUtility(o,root,eye);assert(mask.enabled);
    const types=new Set();
    for(const [mesh,m] of originals) {
      if(m.transparent || !m.depthWrite) continue;
      assert.notEqual(mesh.material,m);
      assert(mesh.material.depthTest);
      const type=m.isMeshBasicMaterial?'basic':'standard';
      types.add(type);
      const shader={...T.ShaderLib[type],uniforms:{}};
      mesh.material.onBeforeCompile(shader);
      assert.match(shader.fragmentShader,/outgoingLight=outgoingLight/);
      if(screen) assert.match(shader.fragmentShader,/gl_FragColor.a=0/);
      else assert.match(shader.fragmentShader,/float edge=/);
    }
    assert.equal(types.size,2);
    mask.restore();
    for(const [mesh,m] of originals) assert.equal(mesh.material,m);
    assert(!mask.enabled);
  }
});

test('In-flight grenades get the device treatment, ground effects and smoke keep their own shaders',()=>{
  const mask=enemyMask(true),eye={team:0};
  const o={kind:'grenade',owner:{team:1},flying:true,x:0,y:1,z:0};
  const root=createDevice(o);
  mask.addUtility(o,root,eye);assert(mask.enabled);
  mask.restore();
  o.flying=false;
  for(const kind of ['grenade','smoke','wild','staticField','sandstorm']) {
    mask.addUtility({...o,kind},root,eye);assert(!mask.enabled);
  }
});
