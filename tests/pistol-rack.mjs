import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as module from 'node:module';
import {heroes} from '../src/agents/agents.js';
import {outbreakPreviews,jadestoneP228,rewindBM93R} from '../src/weapons/skin-choice.js';
import {gripSurface} from './grip-surface.js';
import {BufferAttribute,BufferGeometry,Matrix4,Vector3} from '../vendor/three.module.min.js';

// The grip-surface grid only looks 2 mm beyond each triangle. Test the
// actual 4 mm reach against the slide alone, including gaps between vertices.
function touchesSlide(MeshBVH,glove,slide){
  const g=new BufferGeometry(),point=new Vector3();
  const positions=new Float32Array(glove.geometry.attributes.position.count*3);
  for(let i=0;i<positions.length/3;i++) glove.getVertexPosition(i,point).toArray(positions,i*3);
  g.setAttribute('position',new BufferAttribute(positions,3));
  g.setIndex(glove.geometry.index);
  g.boundsTree=new MeshBVH(g,{indirect:true});
  let near=false;
  slide.traverseVisible(part=>{
    if(near || !part.isMesh || !part.matrixWorld.determinant())return;
    const tree=new MeshBVH(part.geometry,{indirect:true});
    const toSlide=new Matrix4().copy(part.matrixWorld).invert().multiply(glove.matrixWorld);
    near=tree.closestPointToGeometry(g,toSlide,{},null,.004,.004)?.distance<.004;
  });
  return near;
}

test('Pistol racks clear slide trim and cassette covers on draw and reload',
{skip:!module.registerHooks},async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hook=module.registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
  const {MeshBVH}=await import('three-mesh-bvh');
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const {fitWeapon}=await import('../src/weapons/armory-models.js');
  const {createHandMotion}=await import('../src/agents/hand-motion.js');
  const {sleeves}=await import('../src/agents/uniforms.js');
  const loader=new GLTFLoader();
  function load(name){
    const bytes=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  }
  const hands=await load('Hands'),motion=createHandMotion(hands),rig=hands.scene;
  const gun=rig.getObjectByName('USP'),slide=gun.getObjectByName('SlideAssembly');
  const variants=[];
  for(const item of [outbreakPreviews.find(s=>s.weapon==='p228'),jadestoneP228,rewindBM93R]){
    const skin=(await load(item.model)).scene.getObjectByName('USP');
    variants.push([item.weapon,item.id,{skins:{[item.weapon]:skin}}]);
  }
  // Reuse the same weapon mount when changing back from Rewind to stock.
  variants.push(['bm93r','stock',(await load('Arsenal')).scene]);
  for(const hero of heroes){
    sleeves(rig,hero,await load(hero+'Arms'));
    const left=rig.getObjectByName(hero+'GloveL');
    for(const [id,finish,parts] of variants){
      motion.reset();
      fitWeapon(rig,id,parts);
      motion.weaponId=id;
      for(const [clip,times] of [['Draw',[50/120,.5,.58]],['Reload',[188/120,1.58,1.65,1.7125,206/120]]]){
        for(const time of times){
          motion.play(clip,time);
          rig.updateMatrixWorld(true);
          const label=[hero,id,finish,clip,time].join(' ');
          // The smoked cassette cover is transparent but physically solid.
          const {collisions}=gripSurface(gun)(left,'L');
          assert.deepEqual(collisions,{},label);
          if(time===.5 || time===1.65) assert(touchesSlide(MeshBVH,left,slide),label+' missed slide');
        }
      }
    }
  }
});
