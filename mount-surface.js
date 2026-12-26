import {Matrix3,Raycaster,Vector3} from './vendor/three.module.min.js';
import {intersectCover} from './wall-box.js?v=speare1';

// Simulations have height fields in place of the visible floor and ceiling.
// Find the first crossing, including ramps and overhead platforms.
function terrainHit(start,dir,limit,terrain) {
  const p=new Vector3();
  for(let lo=0;lo<limit;) {
    let hi=Math.min(limit,lo+.15);
    p.copy(start).addScaledVector(dir,hi);
    const top=p.y>=terrain.ceiling(p.x,p.z);
    if(!top && p.y>terrain.ground(p.x,p.z)) {lo=hi;continue;}
    const height=top?terrain.ceiling:terrain.ground;
    for(let i=0;i<14;i++) {
      const mid=(lo+hi)/2;
      p.copy(start).addScaledVector(dir,mid);
      if(top?p.y>=height(p.x,p.z):p.y<=height(p.x,p.z)) hi=mid;
      else lo=mid;
    }
    p.copy(start).addScaledVector(dir,hi);
    const {x,z}=p,y=height(x,z);
    if(!Number.isFinite(y) || Math.abs(y-p.y)>.002) return;
    const dx=height(x-.02,z)-height(x+.02,z),dz=height(x,z-.02)-height(x,z+.02);
    if(!Number.isFinite(dx+dz)) return;
    const normal=new Vector3(dx,.04,dz).normalize();
    if(top) normal.negate();
    return {pos:p.setY(y),normal};
  }
}

// Navigation boxes cannot describe tapered pillars or bevels. Trace the
// rendered architecture, then test temporary cover in its own coordinates.
export function mountSurface(architecture,walls,base,terrain) {
  const gates=walls.slice(0,base).filter(b=>b.gate);
  const ray=new Raycaster(),point=new Vector3(),matrix=new Matrix3();
  function trace(origin,dir,range) {
    ray.set(origin,dir);
    let nearest;
    if(architecture) {
      ray.far=range;
      const hit=ray.intersectObject(architecture,true).find(h=>h.face && h.object.isMesh);
      if(hit) {
        range=hit.distance;
        const normal=hit.face.normal.clone().applyNormalMatrix(matrix.getNormalMatrix(hit.object.matrixWorld));
        if(normal.dot(dir)>0) normal.negate();
        nearest={pos:hit.point,normal};
      }
    }
    const cover=architecture?gates.concat(walls.slice(base)):walls;
    for(const box of cover) {
      if(!intersectCover(ray.ray,box,point)) continue;
      const d=origin.distanceTo(point);
      if(d>range) continue;
      range=d;
      const {local=box,inverse,matrix}=box.panel||{};
      const pos=point.clone(),normal=new Vector3();
      if(inverse) point.applyMatrix4(inverse);
      for(const axis of ['x','y','z']) {
        if(Math.abs(point[axis]-local.min[axis])<1e-6) {normal[axis]=-1;break;}
        if(Math.abs(point[axis]-local.max[axis])<1e-6) {normal[axis]=1;break;}
      }
      if(matrix) normal.transformDirection(matrix);
      nearest={pos,normal,box};
    }
    if(terrain && !architecture) return terrainHit(origin,dir,range,terrain)??nearest;
    return nearest;
  }
  function supported(hit,radius) {
    const {normal,pos}=hit;
    const right=new Vector3().crossVectors(Math.abs(normal.y)>.99?new Vector3(1,0,0):new Vector3(0,1,0),normal).normalize();
    const up=new Vector3().crossVectors(normal,right);
    const back=normal.clone().negate();
    for(const x of [-radius,radius]) for(const y of [-radius,radius]) {
      const edge=pos.clone().addScaledVector(right,x).addScaledVector(up,y);
      const sample=trace(edge.clone().addScaledVector(normal,.05),back,.075);
      if(!sample || sample.box?.gate || sample.box?.transparent || sample.normal.dot(normal)<.985 || sample.pos.distanceTo(edge)>.018) return false;
    }
    return true;
  }
  return {trace,supported,hasGeometry:!!architecture};
}

const upright=new Vector3(0,1,0);
export function seamPoint(o,target,fraction=.5) {
  target.copy(o.seam).y-=.15;
  return target.addScaledVector(o.seamUp||upright,o.seamHeight*fraction);
}
