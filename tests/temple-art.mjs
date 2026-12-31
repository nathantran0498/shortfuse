import test from 'node:test';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {templeLayout,portals} from '../src/maps/temple-layout.js';
import {createArena} from '../src/maps/arena.js';
import {installRoofCover} from '../src/maps/mount-surface.js';

const layout=templeLayout(),arena=createArena(layout);

test('TEMPLE screens both Mains from Mid, opposite approaches and planting courts',()=>{
  const grid=(left,right,near,far)=>{
    const points=[];
    for(let x=left;x<=right;x++) for(let z=near;z<=far;z++)
      if(arena.clear(x,z)||arena.perchAt(x,z)) points.push({x,z});
    return points;
  };
  const a=[...grid(10.5,30,-28.5,1),...grid(18.5,29,1.5,8.1)];
  const b=grid(-30,-10.5,-26.5,9.6),mid=grid(-7.5,7.5,-26.5,7.6);
  for(const [from,to] of [[b,a],[b,mid],[a,mid],[b,grid(11.5,29,11,23)],[a,grid(-28,-11.5,11,23)]]) {
    assert(from.length && to.length);
    for(const p of from) for(const q of to) {
      if(arena.open(p,q,0,1.7+arena.ground(p.x,p.z),1.7+arena.ground(q.x,q.z)) ||
         arena.open(q,p,0,6.25,6.25) || arena.open(p,q,0,8.15,8.15))
        assert.fail('Uncovered angle '+JSON.stringify([p,q]));
    }
  }
  // Neither exit may pinch off the route to the short connectors.
  for(const side of [-1,1]) {
    const turn={x:side*6.5,z:10.34},exit={x:side*11.5,z:10.34};
    assert(arena.open(turn,exit,.33));
  }
});

test('TEMPLE covers the outer eaves without extending the portals to the ground',()=>{
  const boxes=[];
  installRoofCover(layout,boxes);
  for(const [x,z,,h] of portals.filter(([x])=>Math.abs(x)>10)) {
    const center=new T.Vector3(x,h-.1,z);
    assert(!boxes.some(b=>b.containsPoint(center)));
    for(const side of [-1,1]) {
      const ray=new T.Ray(new T.Vector3(x,h-1,z+.77*side),new T.Vector3(0,1,0));
      assert(boxes.some(b=>ray.intersectsBox(b)));
    }
  }
});

test('TEMPLE loads the local kit, closes the B slit in the mesh and keeps falling water non-solid',async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hook=registerHooks({resolve(id,c,next){return next(id==='three'?three:id,c);}});
  t.after(()=>{hook.deregister();delete globalThis.document;});
  const ctx=new Proxy({},{get:()=>()=>ctx});
  globalThis.document={fonts:{load:async()=>{}},createElement:()=>({getContext:()=>ctx})};
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const file=url=>readFileSync(new URL('../'+url,import.meta.url));
  t.mock.method(T.TextureLoader.prototype,'loadAsync',async url=>{
    assert.equal(file(url).toString('ascii',8,12),'WEBP');
    return new T.Texture();
  });
  t.mock.method(GLTFLoader.prototype,'loadAsync',async function(url) {
    const data=file(url);
    return this.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
  });
  const {createTemple}=await import('../src/maps/temple.js');
  const world=new T.Scene(),{scene}=await createTemple(world);
  scene.updateMatrixWorld(true);
  assert.equal(scene.name,'Temple');
  scene.userData.animate(2);
  const streams=scene.children.find(n=>n.material?.uniforms?.clock);
  assert.equal(streams.material.uniforms.clock.value,2);
  const ray=new T.Raycaster();
  for(const y of [1.1,1.7,6.25,8.15]) {
    const a=new T.Vector3(-11,y,6.5),b=new T.Vector3(28.5,y,11);
    for(const [p,q] of [[a,b],[b,a]]) {
      ray.set(p,q.clone().sub(p).normalize());
      assert(ray.intersectObject(scene,true)[0].distance<p.distanceTo(q));
    }
    ray.set(new T.Vector3(-11,y,6.5),new T.Vector3(1,0,0));
    assert(ray.intersectObject(scene,true)[0].distance<=1.001);
  }
  ray.set(new T.Vector3(-18.7,1.6,21),new T.Vector3(0,0,1));
  assert.equal(ray.intersectObject(streams).length,0);
  assert(Math.abs(ray.intersectObject(scene,true)[0].point.z-24.3)<.001);
  for(const [x,z] of [[-4.98,-16.9],[-8+.005,-9.5],[-1.005,1.05]]) {
    ray.set(new T.Vector3(x,1.5,z-1.5),new T.Vector3(0,0,1));
    assert(ray.intersectObject(scene,true)[0].distance<1);
  }
});
