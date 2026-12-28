import {Box3,Matrix4,Triangle,Vector3,Vector4} from '../../vendor/three.module.min.js';

// Group neighbouring triangles once in the skin's rest pose. Instances of
// the same agent share only this immutable data, never their animated bones.
const groups=new WeakMap();
const vertex=new Vector3(),transformed=new Vector3(),bounds=new Box3();
const a=new Vector3(),b=new Vector3(),c=new Vector3(),hit=new Vector3();
const ids=new Vector4(),influence=new Vector4();
const zones=['body','head','legs'];
function boneZone(name) {
  if(/^(Head|FacialBone|[LR]_Eye)$/.test(name)) return 1;
  if(/^[LR]_(Thigh|Calf|Knee|Foot|Toe|Train)/.test(name)) return 2;
  return 0;
}

function partition(geometry) {
  if(groups.has(geometry)) return groups.get(geometry);
  const {position,skinWeight,skinIndex}=geometry.attributes;
  const index=geometry.index.array,cells=new Map();
  for(let i=0;i<index.length;i+=3) {
    vertex.fromBufferAttribute(position,index[i]);
    const key=Math.floor(vertex.x*20)+64*Math.floor(vertex.y*20)+4096*Math.floor(vertex.z*20);
    let cell=cells.get(key);
    if(!cell) {
      cell={box:new Box3(),joints:new Set(),faces:[]};
      cells.set(key,cell);
    }
    cell.faces.push(i);
    for(let j=i;j<i+3;j++) {
      const v=index[j];
      cell.box.expandByPoint(vertex.fromBufferAttribute(position,v));
      ids.fromBufferAttribute(skinIndex,v);
      influence.fromBufferAttribute(skinWeight,v);
      for(let k=0;k<4;k++) if(influence.getComponent(k)>0) cell.joints.add(ids.getComponent(k));
    }
  }
  const list=Array.from(cells.values(),({box,joints,faces})=>({
    center:box.getCenter(new Vector3()),half:box.getSize(new Vector3()).multiplyScalar(.5),
    joints:[...joints],faces:Uint32Array.from(faces)
  }));
  groups.set(geometry,list);
  return list;
}

// A seam can have vertices weighted to both the upper leg and pelvis.
// Use the weights at the actual contact, not the height of the actor.
function classify(mesh,face,weights,labels) {
  const {skinWeight,skinIndex}=mesh.geometry.attributes;
  const scores=[0,0,0],index=mesh.geometry.index.array;
  for(let i=0;i<3;i++) {
    const v=index[face+i];
    ids.fromBufferAttribute(skinIndex,v);
    influence.fromBufferAttribute(skinWeight,v);
    for(let k=0;k<4;k++) scores[labels[ids.getComponent(k)]]+=weights.getComponent(i)*influence.getComponent(k);
  }
  return zones[scores.indexOf(Math.max(...scores))];
}

// Transform an AABB by its centre and the absolute linear part of a bone
// matrix. This bounds all eight corners without transforming them separately.
function extend(matrix,center,half) {
  const m=matrix.elements,{x,y,z}=half;
  const dx=Math.abs(m[0])*x+Math.abs(m[4])*y+Math.abs(m[8])*z;
  const dy=Math.abs(m[1])*x+Math.abs(m[5])*y+Math.abs(m[9])*z;
  const dz=Math.abs(m[2])*x+Math.abs(m[6])*y+Math.abs(m[10])*z;
  vertex.copy(center).applyMatrix4(matrix);
  bounds.min.min(a.set(vertex.x-dx,vertex.y-dy,vertex.z-dz));
  bounds.max.max(a.set(vertex.x+dx,vertex.y+dy,vertex.z+dz));
}

// A ray usually touches many triangles with the same vertices. Skin those
// vertices once for this shot. Never reuse results from a different pose.
let positions=new Float64Array(0),seen=new Uint32Array(0),stamp=0;
function posed(mesh,matrices,i,out) {
  if(seen[i]===stamp) return out.fromArray(positions,3*i);
  const {position,skinWeight,skinIndex}=mesh.geometry.attributes;
  ids.fromBufferAttribute(skinIndex,i);
  influence.fromBufferAttribute(skinWeight,i);
  vertex.fromBufferAttribute(position,i);
  out.set(0,0,0);
  for(let k=0;k<4;k++) {
    const w=influence.getComponent(k);
    if(w) out.addScaledVector(transformed.copy(vertex).applyMatrix4(matrices[ids.getComponent(k)]),w);
  }
  seen[i]=stamp;
  out.toArray(positions,3*i);
  return out;
}

export function createHitZones(scene) {
  const meshes=[];
  scene.userData.outfit.traverse(mesh=>{
    if(!mesh.isSkinnedMesh) return;
    const count=mesh.geometry.attributes.position.count;
    if(count>seen.length) {
      positions=new Float64Array(3*count);
      seen=new Uint32Array(count);
    }
    const {bones}=mesh.skeleton;
    meshes.push({mesh,cells:partition(mesh.geometry),labels:bones.map(bone=>boneZone(bone.name)),
      matrices:bones.map(()=>new Matrix4())});
  });

  // For an attached skin, boneWorld * inverseBind * bindMatrix transforms
  // rest vertices directly into world space. A weighted vertex lies inside
  // the union's bounding box for every bone contributing to its cell.
  return (ray,limit=Infinity)=>{
    scene.updateWorldMatrix(true,false);
    // Cheap rejection for off-axis actors, including extended limbs.
    vertex.setFromMatrixPosition(scene.matrixWorld);
    vertex.y+=.9;
    if(ray.distanceSqToPoint(vertex)>2.25 || vertex.distanceToSquared(ray.origin)>(limit+1.5)**2) return;
    scene.userData.deform.root.updateWorldMatrix(true,true);
    let result;
    for(const {mesh,cells,matrices,labels} of meshes) {
      if(!mesh.visible) continue;
      stamp++;
      const {bones,boneInverses}=mesh.skeleton;
      for(let i=0;i<bones.length;i++) matrices[i].multiplyMatrices(bones[i].matrixWorld,boneInverses[i]).multiply(mesh.bindMatrix);
      const index=mesh.geometry.index.array;
      for(const {center,half,joints,faces} of cells) {
        bounds.makeEmpty();
        for(const id of joints) extend(matrices[id],center,half);
        if(!ray.intersectsBox(bounds)) continue;
        for(const i of faces) {
          posed(mesh,matrices,index[i],a);
          posed(mesh,matrices,index[i+1],b);
          posed(mesh,matrices,index[i+2],c);
          if(!ray.intersectTriangle(a,b,c,false,hit)) continue;
          const d=hit.distanceTo(ray.origin);
          if(d>=limit) continue;
          const weights=Triangle.getBarycoord(hit,a,b,c,vertex);
          if(!weights) continue;
          limit=d;
          result={d,point:hit.clone(),zone:classify(mesh,i,weights,labels)};
        }
      }
    }
    return result;
  };
}
