// Offline audit: node tools/inspect-arms.mjs [agent ...] > arms.json
// Bob checks the welded geometry. Check the skin separately because a
// closed mesh can still have a missing digit, duplicate or unweighted tip.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';
import {heroes} from '../src/agents/agents.js';
import {armModel} from '../src/core/game-assets.js';
import assert from 'node:assert/strict';

const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
registerHooks({resolve(id,context,next){return next(id==='three'?three:id,context);}});
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1});
const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
const loader=new GLTFLoader();
const args=process.argv.slice(2);
const report=[];
for(const hero of args.length?args:heroes) {
  assert(heroes.includes(hero),'Unknown agent '+hero);
  const file=fileURLToPath(new URL('../assets/models/'+armModel(hero)+'.glb',import.meta.url));
  const {ok,parts}=JSON.parse(execFileSync('bob',['inspect','--json',file],{encoding:'utf8'}));
  assert(ok,hero);
  const data=readFileSync(file);
  const {scene}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
  for(const side of ['L','R']) {
    const name=hero+'Glove'+side;
    const {components,watertight,boundary_edges,non_manifold_edges,faces}=parts[name];
    assert(watertight && components===1 && !boundary_edges && !non_manifold_edges,name+' topology');
    const {skeleton,geometry}=scene.getObjectByName(name);
    const {skinWeight,skinIndex}=geometry.attributes;
    const count=skeleton.bones.map(()=>0);
    for(let i=0;i<skinIndex.count;i++) {
      for(let j=0;j<4;j++) {
        if(skinWeight.getComponent(i,j)>.5) count[skinIndex.getComponent(i,j)]++;
      }
    }
    const tips={};
    for(const digit of ['thumb','index','middle','ring','little']) {
      const bone=skeleton.getBoneByName(digit+'03'+side);
      assert(bone?.parent.name===digit+'02'+side && bone.parent.parent.name===digit+'01'+side,name+' '+digit);
      tips[digit]=count[skeleton.bones.indexOf(bone)];
      assert(tips[digit]>0,name+' unweighted '+digit);
    }
    assert.equal(skeleton.bones.filter(b=>/0[123][LR]$/.test(b.name)).length,15,name);
    report.push({name,faces,components,watertight,boundary_edges,non_manifold_edges,tipVerticesOverHalfWeight:tips});
  }
}
console.log(JSON.stringify(report,null,2));
