// All vertices in this file are snapshots of the final skinned pose, in mm.
// Rebuild for a moving magazine or glove. Only rigid gun poses can be shared.
import {MeshBVH} from 'three-mesh-bvh';
import {BufferAttribute,BufferGeometry,Vector3} from '../vendor/three.module.min.js';

function decode(str,Type=Float32Array) {
  const bytes=Buffer.from(str,'base64');
  return new Type(bytes.buffer,bytes.byteOffset,bytes.length/Type.BYTES_PER_ELEMENT);
}

export function surfaceTree(xyz,index) {
  const geo=new BufferGeometry();
  geo.setAttribute('position',new BufferAttribute(decode(xyz),3));
  geo.setIndex(new BufferAttribute(decode(index,Uint32Array),1));
  return new MeshBVH(geo,{indirect:true});
}

export function clearance(xyz,trees) {
  const pos=decode(xyz),dist=new Uint8Array(pos.length/3);
  const point=new Vector3(),result={point:new Vector3()};
  for(let i=0;i<dist.length;i++) {
    point.fromArray(pos,i*3);
    let limit=6.375;
    for(const tree of trees) {
      const hit=tree.closestPointToPoint(point,result,0,limit);
      if(hit) limit=Math.min(limit,hit.distance);
    }
    // Round down so a point barely touching the surface remains protected.
    dist[i]=Math.floor(limit*40);
  }
  return Buffer.from(dist).toString('base64');
}
