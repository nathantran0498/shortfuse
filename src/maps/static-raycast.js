import {Mesh,StaticDrawUsage} from '../../vendor/three.module.min.js';

// Build only for large, rigid map batches. A weak key lets the index go
// with the map without changing geometry order or the global Mesh prototype.
const trees=new WeakMap();
function raycast(ray,hits){
  trees.get(this.geometry).raycastObject3D(this,ray,hits);
}

export async function prepareMapRays(root){
  const meshes=[];
  root.traverse(mesh=>{
    if(mesh.raycast!==Mesh.prototype.raycast || mesh.isSkinnedMesh || mesh.isInstancedMesh)return;
    const g=mesh.geometry;
    if(!g?.attributes.position || g.attributes.position.usage!==StaticDrawUsage ||
       g.morphAttributes.position?.length || Array.isArray(mesh.material))return;
    if((g.index??g.attributes.position).count>=3*256)meshes.push(mesh);
  });
  if(!meshes.length)return;
  const {MeshBVH}=await import('three-mesh-bvh');
  let slice=performance.now();
  for(const mesh of meshes){
    const g=mesh.geometry;
    if(!trees.has(g))trees.set(g,new MeshBVH(g,{indirect:true}));
    mesh.raycast=raycast;
    if(performance.now()-slice>8){
      await new Promise(resolve=>setTimeout(resolve,0));
      slice=performance.now();
    }
  }
}
