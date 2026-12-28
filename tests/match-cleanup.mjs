import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {releaseGraphics} from '../src/core/match-cleanup.js';

test('Match teardown releases the shared model and textures exactly once before losing the WebGL context',()=>{
  const seen=[],image={close(){seen.push('bitmap');}};
  const map=new T.Texture(image),envMap=new T.Texture(image);
  const geometry=new T.BoxGeometry(),material=new T.MeshStandardMaterial({map,envMap});
  for(const [name,item] of Object.entries({map,envMap,geometry,material}))
    item.addEventListener('dispose',()=>seen.push(name));
  const roots=[new T.Scene(),new T.Scene(),new T.Group()];
  for(const root of roots) root.add(new T.Mesh(geometry,material));
  const renderer={dispose(){seen.push('renderer');},forceContextLoss(){seen.push('context');}};
  releaseGraphics(renderer,roots);
  assert(roots.every(root=>root.children.length===0));
  assert.deepEqual(seen.slice(-3),['bitmap','renderer','context']);
  assert.deepEqual(seen.slice(0,-3).sort(),['envMap','geometry','map','material']);
});
