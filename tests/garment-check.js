import assert from 'node:assert/strict';
import {AnimationMixer,Vector3} from '../vendor/three.module.min.js';

// Find the lower garment using connectivity in the bind pose. A bounding
// box alone would include fingers hanging next to a wide coat. Weld UV
// duplicates by position, then inspect every copy and every weight.
export function checkGarment(mesh,{waist,below,freePanel=false}) {
  const {position,skinWeight,skinIndex}=mesh.geometry.attributes;
  const triangles=mesh.geometry.index;
  const ids=new Map(),parent=new Int32Array(position.count).fill(-1);
  function root(i) {
    while(parent[i]!==i) {
      parent[i]=parent[parent[i]];
      i=parent[i];
    }
    return i;
  }
  for(let i=0;i<position.count;i++) {
    const y=position.getY(i);
    if(y>=waist) continue;
    const key=[position.getX(i),y,position.getZ(i)].join(',');
    if(!ids.has(key)) ids.set(key,i);
    parent[i]=ids.get(key);
  }
  for(let i=0;i<triangles.count;i+=3) {
    let first;
    for(let j=i;j<i+3;j++) {
      const v=triangles.getX(j);
      if(parent[v]<0) continue;
      first??=v;
      parent[root(v)]=root(first);
    }
  }
  const lowest=new Map();
  for(let i=0;i<parent.length;i++) if(parent[i]>=0) {
    const k=root(i);
    lowest.set(k,Math.min(lowest.get(k)??Infinity,position.getY(i)));
  }
  const used=new Set(),tracked=[];
  let left=0,right=0;
  for(let i=0;i<parent.length;i++) {
    if(parent[i]<0) continue;
    const bottom=lowest.get(root(i));
    if(bottom>below) continue;
    // A free cape ends above the feet. Trousers may follow the legs.
    const panel=freePanel && bottom>.1;
    const allowed=panel?/^(Pelvis|[LR]_Train[0-2])$/:/^(Hip|Pelvis|Waist|Spine0[12]|[LR]_(Thigh|Calf|Foot|ToeBase|KneeShareBone|(?:Thigh|Calf)Twist0[12]))$/;
    if(panel || (!freePanel && position.getY(i)>.28)) {
      tracked.push(i);
      if(position.getX(i)<0) left++;else right++;
    }
    let sum=0;
    for(const get of ['getX','getY','getZ','getW']) {
      const w=skinWeight[get](i);
      if(!w) continue;
      const bone=mesh.skeleton.bones[skinIndex[get](i)].name;
      assert(w>0 && Number.isFinite(w));
      assert.match(bone,allowed,mesh.name+' lower garment follows '+bone+' at vertex '+i);
      if(panel) used.add(bone);
      sum+=w;
    }
    assert(Math.abs(sum-1)<.0001,'Unnormalized weights on '+mesh.name+' at '+i);
  }
  assert(left>1000 && right>1000,'Missing garment panels on '+mesh.name);
  if(freePanel) for(const side of ['L','R']) for(let k=0;k<3;k++)
    assert(used.has(side+'_Train'+k),'Disconnected cape joint on '+mesh.name);
  return tracked;
}

// Exercise an independent copy of the asset, leaving the live weapon and
// the simulated player's animation mixer untouched. Compare within each
// pose, so walking, knee bends and intentional cloth motion remain legal.
export function checkArmIsolation(asset,hero,profile) {
  const mesh=asset.scene.getObjectByName(hero);
  const tracked=checkGarment(mesh,profile);
  const upper=mesh.skeleton.bones.filter(b=>/_(Upperarm|Forearm|Hand|Pinky3|Thumb1|Index3)$/.test(b.name));
  assert(upper.length>=12,'Both hands must be present for the isolation check');
  const mixer=new AnimationMixer(asset.scene),pt=new Vector3(),reference=new Vector3();
  const before=new Float64Array(3*tracked.length);
  for(const clip of asset.animations) {
    const action=mixer.clipAction(clip).play();
    action.paused=true;
    action.time=clip.duration*.46;
    mixer.update(0);
    asset.scene.updateMatrixWorld(true);
    for(let j=0;j<tracked.length;j++) mesh.getVertexPosition(tracked[j],pt).toArray(before,j*3);
    const rest=upper.map(b=>b.quaternion.clone());
    for(const bone of upper) bone.rotateX(1.1);
    asset.scene.updateMatrixWorld(true);
    for(let j=0;j<tracked.length;j++) {
      mesh.getVertexPosition(tracked[j],pt);
      if(pt.distanceToSquared(reference.fromArray(before,j*3))>1e-12)
        assert.fail(hero+' garment moved with arm in '+clip.name+' at vertex '+tracked[j]);
    }
    upper.forEach((bone,j)=>bone.quaternion.copy(rest[j]));
    mixer.stopAllAction();
  }
  asset.scene.updateMatrixWorld(true);
}
