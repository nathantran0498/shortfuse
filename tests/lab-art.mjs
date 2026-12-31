import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import * as T from '../vendor/three.module.min.js';
import {tank,labHeight} from '../src/maps/lab-layout.js';

async function create(t) {
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hook=registerHooks({resolve(id,context,next){return next(id==='three'?three:id,context);}});
  t.after(()=>{hook.deregister();delete globalThis.document;delete globalThis.Path2D;});
  // Only replace browser I/O. Exercise the actual GLTF parser, assembly,
  // morph targets and CPU ray tests without a GPU in CI.
  const ctx=new Proxy({},{get:()=>()=>ctx});
  globalThis.document={fonts:{load:async()=>{}},createElement:()=>({getContext:()=>ctx})};
  globalThis.Path2D=class {moveTo(){} bezierCurveTo(){}};
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const file=url=>readFileSync(new URL('../'+url,import.meta.url));
  t.mock.method(T.TextureLoader.prototype,'loadAsync',async url=>{
    assert.equal(file(url).toString('ascii',8,12),'WEBP');
    return new T.Texture();
  });
  t.mock.method(GLTFLoader.prototype,'loadAsync',async function(url) {
    const data=file(url);
    return this.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  });
  const {createLab}=await import('../src/maps/lab.js');
  const {scene}=await createLab();
  scene.updateMatrixWorld();
  return scene;
}

test('LAB seals the specimen behind the glass and keeps fittings off the shot surface',async t=>{
  const scene=await create(t);
  const cast=new T.Raycaster();
  function check(x,y,z,dx,dy,dz,distance) {
    cast.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz));
    const hit=cast.intersectObject(scene)[0];
    assert(Math.abs(hit.distance-distance)<.001,`Expected ${distance}, hit ${hit.distance}`);
  }
  check(19,3.8,15,0,0,1,6-tank.r);
  check(-21.8,3.8,17,0,0,1,3.9);
  check(-6,1.5,-40,0,0,1,3.75);
  check(10,.71,-35,0,0,-1,2.6);
  check(0,2,42,0,0,1,scene.userData.bounds[1]-42);
  check(0,1,-42,0,1,0,labHeight-1);
  const sample=scene.getObjectByName('Specimen 07'),v=new T.Vector3();
  let high=-Infinity,low=Infinity;
  for(let i=0;i<80;i++) {
    scene.userData.animate(i*.23);
    sample.updateMatrixWorld(true);
    for(const part of sample.children) {
      const n=part.geometry.attributes.position.count;
      for(let j=0;j<n;j++) {
        part.getVertexPosition(j,v).applyMatrix4(part.matrixWorld);
        high=Math.max(high,v.y);low=Math.min(low,v.y);
        assert((v.x-tank.x)**2+(v.z-tank.z)**2<(tank.r-.05)**2);
      }
    }
  }
  assert(low>1.163 && high<6.08,`Specimen outside the liquid: ${low} to ${high}`);
});
