import test from 'node:test';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {bankLayout,bankGround,bankOccludes,chandelier} from '../src/maps/bank-layout.js';
import {createArena} from '../src/maps/arena.js';
import {installRoofCover} from '../src/maps/mount-surface.js';

const layout=bankLayout(),arena=createArena(layout);

test('HEIST keeps each Main separate from Mid and the other site across both storeys',()=>{
  function grid(x0,x1,z0,z1) {
    const points=[];
    for(let x=x0;x<=x1;x++) for(let z=z0;z<=z1;z++) {
      const ledge=arena.perchAt(x,z);
      if(arena.clear(x,z)||ledge) {
        const y=Math.min(bankGround(x,z)+6.3,(ledge?.height??bankGround(x,z))+height);
        points.push({x,z,y});
      }
    }
    return points;
  }
  let height;
  for(height of [1.1,1.72,5.92]) {
    const a=grid(19.5,34,-24.5,6.8),b=grid(-33.5,-19.5,-24.5,6.8);
    const mid=grid(-8.5,8.5,-24.5,6.8),sa=grid(19.5,34,14.5,24.5),sb=grid(-33.5,-19.5,14.5,24.5);
    for(const [from,to] of [[a,b],[a,mid],[b,mid],[a,sb],[b,sa],[sa,sb],
      [a,grid(1.5,8.5,7.5,12.5)],[b,grid(-8.5,-1.5,7.5,12.5)]]) {
      assert(from.length && to.length);
      for(const p of from) for(const q of to) {
        if(arena.open(p,q,0,p.y,q.y)&&!bankOccludes(p,q)) assert.fail(JSON.stringify([p,q]));
      }
    }
  }
});

test('HEIST has physical chandelier tiers with clear corners and correct stair headroom',()=>{
  const boxes=[];
  installRoofCover(layout,boxes);
  for(const [r,y] of chandelier) {
    const touches=(x,z)=>boxes.some(b=>b.containsPoint(new T.Vector3(x,y-.25,-32+z)));
    assert(touches(.81*r,0));
    assert(touches(0,.76*r));
    assert(!touches(.91*r,.88*r));
  }
  assert(arena.ceiling(0,-32)<5.54);
  assert(arena.ceiling(26,-5.5)<bankGround(26,-5.5)+6);
  assert(arena.ceiling(-26,-4.5)<bankGround(-26,-4.5)+6);
  for(const s of [-1,1]) {
    for(let z=-10;z<=2;z+=.1)
      assert(arena.ceiling(s*26,z)-bankGround(s*26,z)>5);
    assert(arena.open({x:26*s,z:2},{x:26*s,z:10},.33));
  }
});

test('HEIST uses real mesh cover at the cabinet seams, vault and stacked gold',async t=>{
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
  const {createBank}=await import('../src/maps/bank.js');
  const {scene}=await createBank();
  assert.equal(scene.name,'Bank');
  scene.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  function hit(x,y,z,dx,dy,dz) {
    ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz));
    return ray.intersectObject(scene,true)[0].distance;
  }
  for(const [x,z,w,d,,kind] of layout.walls) {
    if(kind!=='barricade')continue;
    const n=Math.ceil(w/1.46);
    for(let i=1;i<n;i++) for(const side of [-1,1])
      assert(hit(x-w/2+i*w/n,2.29,z+side*(d/2+.3),0,0,-side)<d/2+.31);
  }
  assert(hit(-27,-2.1,9.125,-1,0,0)<5);
  assert(hit(-28.785,-3.74,11,0,0,1)<2);
  assert(hit(0,2,-32,0,1,0)<3.6);
  for(const [x,z,w,d,,kind] of layout.walls) {
    if(kind!=='wall')continue;
    for(const y of [-4.1,1.72,12.4]) {
      assert(hit(x-w/2-.2,y,z,1,0,0)<=.201);
      assert(hit(x+w/2+.2,y,z,-1,0,0)<=.201);
    }
  }
});
