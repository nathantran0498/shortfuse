import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {createArena} from '../src/maps/arena.js';

const file=readFileSync(new URL('../assets/models/Quay.glb',import.meta.url));
const {nodes}=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
const layout=nodes.find(n=>n.name==='Quay').extras;
const arena=createArena(layout);
const peak=8.15; // More than the highest boost + jump + standing eye height.

test('DOCK separates both Mains from Mid all the way to the site entrances',()=>{
  // Check the union of solid wall intervals, including sub-pixel gaps between
  // pieces. Each elbow is joined inside a wall, never just at a corner.
  function continuous(axis,at,from,to) {
    const ranges=[];
    for(const b of arena.boxes) {
      if(b.base>0 || b.height<peak || b.perch) continue;
      const x=[b.left,b.right],z=[b.near,b.far];
      const [across,along]=axis==='x'?[x,z]:[z,x];
      if(across[0]<at && at<across[1]) ranges.push(along);
    }
    let end=from;
    for(const [lo,hi] of ranges.sort(([a],[b])=>a-b)) {
      if(lo>end+1e-8) break;
      end=Math.max(end,hi);
    }
    assert(end>=to-1e-8,axis+'='+at+' has a break at '+end);
  }
  continuous('x',-12.95,-28.5,0);
  continuous('z',0,-13.2,-12.95);
  continuous('x',-13.2,0,11.4);
  continuous('x',12.9,-28.5,1.4);
  continuous('z',1.4,12.9,16.7);
  continuous('x',16.7,1.4,11.4);
});

test('DOCK blocks cross-site angles from both ground and elevated cover',()=>{
  const grid=(x1,x2,z1,z2)=>{
    const pts=[];
    for(let x=x1;x<=x2;x++) for(let z=z1;z<=z2;z++)
      if(arena.clear(x,z)||arena.perchAt(x,z)) pts.push({x,z});
    return pts;
  };
  const a=[...grid(13.5,30,-28,-2),...grid(17.5,28,-1.5,10.86)];
  const b=grid(-30,-13.5,-28,10.86),mid=grid(-7.5,7.5,-28,7.6);
  const siteA=grid(10.5,29,11,24),siteB=grid(-30,-10.5,11,24);
  for(const [from,to] of [[b,a],[b,siteA],[a,siteB],[b,mid],[a,mid]]) {
    assert(from.length && to.length);
    for(const p of from) for(const q of to) {
      if(arena.open(p,q,0,peak,peak) || arena.open(q,p,0,1.7,1.7))
        assert.fail('Open sightline '+JSON.stringify([p,q]));
    }
  }
});

test('The visible GLB and collision boxes both stop rays through the former gaps',async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hook=registerHooks({resolve(id,c,next){return next(id==='three'?three:id,c);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
  const {Vector3,Raycaster}=await import('three');
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'');
  scene.updateMatrixWorld(true);
  for(const [x,z,u,v] of [
    [-18,-5,21,13],[-28,-8,26.5,13],[-21.55,-2.78,7.5,-1.5],[-22.08,4.92,-4.5,2],
    [21.24,3.94,-7.5,7.5],[27.5,5.5,-7.5,1],[16,-27,-7.5,-21.5]
  ]) {
    assert(arena.clear(x,z) && arena.clear(u,v));
    for(const [y,h] of [[1.15,1.15],[1.72,1.72],[peak,peak],[peak,1.72]]) {
      assert(!arena.open({x,z},{x:u,z:v},0,y,h));
      const a=new Vector3(x,y,z),b=new Vector3(u,h,v);
      for(const [start,end] of [[a,b],[b,a]]) {
        const ray=new Raycaster(start,end.clone().sub(start).normalize(),.001,start.distanceTo(end));
        assert(ray.intersectObject(scene,true).length,'Visible gap '+JSON.stringify([start,end]));
      }
    }
  }
});
