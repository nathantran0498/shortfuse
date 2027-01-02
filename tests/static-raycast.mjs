import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {DoubleSide,DynamicDrawUsage,Group,Mesh,MeshBasicMaterial,PlaneGeometry,Raycaster,Vector3} from '../vendor/three.module.min.js';
import {prepareMapRays} from '../src/maps/static-raycast.js';

test('Indexed shots on Port and Quay preserve the first surface, point and normal',async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hook=registerHooks({resolve(id,c,next){return next(id==='three'?three:id,c);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  for(const map of ['Port','Quay']){
    const data=readFileSync(new URL('../assets/models/'+map+'.glb',import.meta.url));
    const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
    scene.updateMatrixWorld(true);
    const rays=Array.from({length:96},(_,i)=>{
      const origin=new Vector3(16*Math.sin(i),1.63,21*Math.cos(i*.29));
      return new Raycaster(origin,new Vector3(Math.cos(i*.62),.16*Math.sin(i*.07),Math.sin(i*.62)).normalize(),0,65);
    });
    const hits=rays.map(r=>r.intersectObject(scene,true)[0]);
    assert(hits.filter(Boolean).length>40);
    await prepareMapRays(scene);
    let accelerated=0;
    scene.traverse(m=>{if(m.isMesh&&m.raycast!==Mesh.prototype.raycast)accelerated++;});
    assert(!!accelerated);
    for(const [i,r] of rays.entries()){
      r.firstHitOnly=true;
      const hit=r.intersectObject(scene,true)[0],original=hits[i];
      assert.equal(!!hit,!!original,map+' '+i);
      if(!original)continue;
      assert.equal(hit.object,original.object);
      assert(hit.point.distanceTo(original.point)<1e-6);
      assert(hit.face.normal.distanceTo(original.face.normal)<1e-6);
    }
  }
});

test('Map indexing leaves custom and moving geometry alone and preserves triangle IDs',async()=>{
  const make=()=>new Mesh(new PlaneGeometry(12,12,32,32),new MeshBasicMaterial({side:DoubleSide}));
  const panel=make(),moving=make(),decor=make(),ignore=()=>{};
  decor.raycast=ignore;
  moving.geometry.attributes.position.setUsage(DynamicDrawUsage);
  const scene=new Group().add(panel,moving,decor);
  panel.position.z=-3;scene.updateMatrixWorld();
  const ray=new Raycaster(new Vector3(.24,.13,0),new Vector3(0,0,-1));
  const before=ray.intersectObject(panel)[0];
  await prepareMapRays(scene);
  assert.equal(decor.raycast,ignore);
  assert.equal(moving.raycast,Mesh.prototype.raycast);
  const hit=ray.intersectObject(panel)[0];
  assert.equal(hit.faceIndex,before.faceIndex);
  assert(hit.uv.distanceTo(before.uv)<1e-6);
  ray.far=2;
  assert.equal(ray.intersectObject(panel).length,0);
});
