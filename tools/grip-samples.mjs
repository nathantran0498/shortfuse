// Feed model_cv.py the same skinned vertices and attachments used by the player.
// One line per mesh/pose. The binary arrays are in millimetres, little endian.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {once} from 'node:events';
import {registerHooks} from 'node:module';
import {Matrix4,Vector3} from '../vendor/three.module.min.js';
import {heroes} from '../src/agents/agents.js';
import {guns} from '../src/weapons/loadout.js';
import {finishes,outbreakPreviews} from '../src/weapons/skin-choice.js';
import {gripSurface} from '../tests/grip-surface.js';

const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1});
const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
const {fitWeapon}=await import('../src/weapons/armory-models.js');
const {sleeves}=await import('../src/agents/uniforms.js');
const {createHandMotion}=await import('../src/agents/hand-motion.js');
const loader=new GLTFLoader();
function load(name) {
  const arms=process.env.SHORTFUSE_RIG_INPUT;
  const raw=readFileSync(arms && name.endsWith('Arms')?resolve(arms,name+'.glb'):
    new URL('../assets/models/'+name+'.glb',import.meta.url));
  return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
}
async function send(data) {
  if(!process.stdout.write(JSON.stringify(data)+'\n')) await once(process.stdout,'drain');
}
const pack=array=>Buffer.from(array.buffer,array.byteOffset,array.byteLength).toString('base64');
const [agent,onlyWeapon,skins]=process.argv.slice(2);
const contactScan=process.argv[5]==='contacts';
const bvh=contactScan?await import('./rig-bvh.mjs'):null;
const trees=new Map();
const selected=heroes.filter(h=>!agent || agent.toLowerCase()===h.toLowerCase());
const catalog=Object.keys(guns).filter(w=>!onlyWeapon || onlyWeapon===w);
if(!selected.length || !catalog.length) throw Error('Unknown agent or weapon');
const hands=await load('Hands'),rig=hands.scene,motion=createHandMotion(hands);
const arsenal=(await load('Arsenal')).scene;
const models=catalog.map(weapon=>({weapon,parts:arsenal,name:guns[weapon].name}));
if(skins) for(const item of [...finishes,...outbreakPreviews]) {
  if(!catalog.includes(item.weapon)) continue;
  const skin=(await load(item.model)).scene.getObjectByName(guns[item.weapon].slot===1?'AK47':'USP');
  if(!skin) throw Error('Missing skin '+item.model);
  models.push({...item,parts:{skins:{[item.weapon]:skin},getObjectByName:n=>arsenal.getObjectByName(n)}});
}

function topology(glove,source) {
  const {_pistol_fit:pistol,_rifle_fit:rifle}=source.geometry.attributes;
  const {position,skinIndex,skinWeight}=glove.geometry.attributes;
  const labels=new Uint8Array(position.count);
  const joints=new Uint8Array(position.count*4),weights=new Float32Array(position.count*4);
  for(let i=0;i<position.count;i++) {
    let best=0;
    for(let j=1;j<4;j++) if(skinWeight.getComponent(i,j)>skinWeight.getComponent(i,best)) best=j;
    labels[i]=skinIndex.getComponent(i,best);
    for(let j=0;j<4;j++) {
      joints[4*i+j]=skinIndex.getComponent(i,j);
      weights[4*i+j]=skinWeight.getComponent(i,j);
    }
  }
  const rest=new Float32Array(position.count*3),v=new Vector3();
  for(let i=0;i<position.count;i++)
    v.fromBufferAttribute(position,i).applyMatrix4(glove.bindMatrix).multiplyScalar(1000).toArray(rest,3*i);
  const index=glove.geometry.index?.array??Array.from({length:position.count},(_,i)=>i);
  return {index:pack(new Uint32Array(index)),labels:pack(labels),rest:pack(rest),
    joints:pack(joints),weights:pack(weights),
    pads:source.geometry.userData.gripPads,
    fits:pistol && rifle?[pack(pistol.array),pack(rifle.array)]:null,
    inverse:glove.skeleton.boneInverses.map(m=>m.toArray()),
    bones:glove.skeleton.bones.map(b=>b.name.slice(6,-1))};
}

// Store the visible gun once per pose, shared by the 12 agents in this report.
function weaponGeometry(gun) {
  const inv=gun.matrixWorld.clone().invert(),pos=[],index=[],v=new Vector3();
  gun.traverseVisible(mesh=>{
    if(!mesh.isMesh || !mesh.matrixWorld.determinant() || mesh.material?.opacity===0) return;
    const g=mesh.geometry,m=inv.clone().multiply(mesh.matrixWorld),base=pos.length/3;
    for(let i=0;i<g.attributes.position.count;i++)
      mesh.getVertexPosition(i,v).applyMatrix4(m).multiplyScalar(1000).toArray(pos,pos.length);
    for(let i=0;i<(g.index||g.attributes.position).count;i++)
      index.push(base+(g.index?g.index.getX(i):i));
  });
  return {xyz:pack(new Float32Array(pos)),index:pack(new Uint32Array(index))};
}

function sample(glove,gun,check,side) {
  const {bones,boneInverses}=glove.skeleton;
  const points=new Map();
  const {gap,collisions}=check(glove,side,(key,v)=>{
    const xyz=v.multiplyScalar(1000).toArray().map(x=>+x.toFixed(3));
    points.set(xyz.join(','),xyz);
  });
  const point=new Vector3(),inv=gun.matrixWorld.clone().invert(),matrix=new Matrix4();
  const vertices=new Float32Array(glove.geometry.attributes.position.count*3);
  matrix.multiplyMatrices(inv,glove.matrixWorld);
  for(let i=0;i<vertices.length/3;i++)
    glove.getVertexPosition(i,point).applyMatrix4(matrix).multiplyScalar(1000).toArray(vertices,3*i);
  let angle=0,joint='',lengthError=0,scaleError=0;
  const toRest=bones.map((b,i)=>{
    if(/0[123][LR]$/.test(b.name)) {
      const degrees=2*Math.acos(Math.min(1,Math.abs(b.quaternion.w)))*180/Math.PI;
      if(degrees>angle) {angle=degrees;joint=b.name.slice(6,-1);}
    }
    const parent=bones.indexOf(b.parent);
    if(parent>=0) {
      matrix.copy(boneInverses[i]).invert().premultiply(boneInverses[parent]);
      const bindLength=point.setFromMatrixPosition(matrix).length();
      const length=b.getWorldPosition(point).distanceTo(new Vector3().setFromMatrixPosition(b.parent.matrixWorld));
      lengthError=Math.max(lengthError,1000*Math.abs(length-bindLength));
    }
    scaleError=Math.max(scaleError,b.getWorldScale(point).subScalar(1).length());
    matrix.multiplyMatrices(b.matrixWorld,boneInverses[i]).premultiply(inv).invert();
    return matrix.toArray();
  });
  const wrist=glove.skeleton.getBoneByName('Glove_wrist'+side);
  const start=wrist.parent.getWorldPosition(new Vector3()),end=wrist.getWorldPosition(new Vector3());
  const arm=end.clone().sub(start),view=end.clone().add(start).normalize();
  const axisAngle=Math.acos(Math.min(1,Math.abs(arm.clone().normalize().dot(view))))*180/Math.PI;
  return {fit:glove.geometry.userData.gripMix||0,xyz:pack(vertices),toRest,angle,joint,lengthError,scaleError,axisAngle,armLength:arm.length()*1000,
    gap:Object.fromEntries(Object.entries(gap).map(([key,value])=>[key,value*1000])),
    collisions:Object.keys(collisions),hits:[...points.values()]};
}

for(const hero of selected) {
  console.error(hero+' · '+models.length);
  const arms=await load(hero+'Arms');
  // A new fit must always start with the uncorrected bind and weights.
  if(process.argv[5]==='unfitted') arms.scene.traverse(mesh=>{
    if(!mesh.isSkinnedMesh) return;
    mesh.geometry.deleteAttribute('_pistol_fit');
    mesh.geometry.deleteAttribute('_rifle_fit');
  });
  // Never stack an existing per-weapon sculpt on top of a new solve.
  if(contactScan) arms.scene.traverse(mesh=>{
    if(mesh.isSkinnedMesh) delete mesh.geometry.userData.gripPads;
  });
  sleeves(rig,hero,arms);
  const gloves=['R','L'].map(side=>rig.getObjectByName(hero+'Glove'+side));
  const meshes=gloves.map(g=>topology(g,arms.scene.getObjectByName(g.name)));
  for(const [i,glove] of gloves.entries()) await send({hero,side:glove.name.at(-1),...meshes[i]});
  for(const {weapon,parts,name,id} of models) {
    const pistol=guns[weapon].slot===2,gun=rig.getObjectByName(pistol?'USP':'AK47');
    fitWeapon(rig,weapon,parts);
    motion.weaponId=weapon;
    const data=gloves.map(glove=>({hero,side:glove.name.at(-1),weapon,name,skin:id||'stock',pistol,frames:[]}));
    for(const [clip,time] of pistol?[['Fire',0],['Fire',.025]]:[['AKHold',0],['AKFire',.055]]) {
      motion.play(clip,time);
      rig.updateMatrixWorld(true);
      if(!gun.visible || gun.scale.x<.99) throw Error('Inactive gun '+weapon);
      const key=(id||weapon)+'/'+time;
      if(contactScan) {
        if(!trees.has(key)) {
          const {xyz,index}=weaponGeometry(gun);
          trees.set(key,bvh.surfaceTree(xyz,index));
        }
      } else if(hero===selected[0]) await send({model:id||weapon,time,...weaponGeometry(gun)});
      // The left support hand may rest against the right glove on pistols.
      const shared=pistol&&gripSurface(gun);
      for(const [i,glove] of gloves.entries()) {
        const check=shared||gripSurface(gun,i?'default':'rear');
        data[i].frames.push({clip,time,...sample(glove,gun,check,data[i].side)});
      }
      if(contactScan) for(const [i,hand] of data.entries()) {
        const frame=hand.frames.at(-1),other=data[1-i].frames.at(-1);
        const targets=[trees.get(key)];
        if(pistol) targets.push(bvh.surfaceTree(other.xyz,meshes[1-i].index));
        frame.distance=bvh.clearance(frame.xyz,targets);
      }
    }
    for(const hand of data) await send(hand);
  }
}
