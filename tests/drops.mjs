import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as module from 'node:module';
import * as T from '../vendor/three.module.min.js';
import {guns,freshGun} from '../loadout.js';

test('Match setup builds dropped weapons from the shipped GLBs, including interleaved vertices',
  {skip:!module.registerHooks && 'Node 22.15+ required for the Three.js import map'},async t=>{
    // Resolve the same "three" specifier as the browser, without a GPU or image decoder.
    const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
    const hook=module.registerHooks({resolve(id,context,next){
      return next(id==='three'?three:id,context);
    }});
    globalThis.self=globalThis;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{
      hook.deregister();
      delete globalThis.self;
      delete globalThis.createImageBitmap;
    });
    const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
    const {createDrops}=await import('../drops.js');
    const loader=new GLTFLoader();
    async function load(name) {
      const bytes=readFileSync(new URL('../models/'+name+'.glb',import.meta.url));
      return (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
    }
    const [hands,arsenal]=await Promise.all([load('Hands'),load('Arsenal')]);
    const scene=new T.Scene();
    const impacts=[];
    const drops=createDrops(scene,hands,{clear:(x,z)=>z>-.5,dropPoint:()=>null},
      (name,slot,item,id)=>impacts.push([name,id]),arsenal);
    for(const id of Object.keys(guns)) {
      drops.toss({x:0,z:0},freshGun(id),0,1);
      const gun=scene.children.at(-1).children[0];
      const bounds=new T.Box3().setFromObject(gun);
      assert(!bounds.isEmpty() && Number.isFinite(bounds.getSize(new T.Vector3()).length()),id);
    }
    const ids=Object.keys(guns);
    for(let i=0;i<60;i++) drops.update(1/60,{hp:0},false);
    assert.deepEqual(impacts.splice(0),['wall','ground'].flatMap(name=>ids.map(id=>[name,id])));
    drops.toss({x:0,z:0},freshGun('usp'),0,.3);
    drops.update(1,{hp:0},false);
    assert.deepEqual(impacts,[['ground','usp']]);
    drops.clear();
    assert.equal(scene.children.length,0);
  });
