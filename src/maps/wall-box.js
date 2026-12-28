import {Box3,Matrix4,Ray,Vector3} from '../../vendor/three.module.min.js';

export const wallHealth=600;

// Keep an enclosing Box3 for broad-phase queries, but resolve contact in the
// panel's own coordinates. The vertical pivot passes through its base centre.
const localRay=new Ray(),point=new Vector3();
export function wallBox({x,y,z,w,h,d,yaw}) {
  const local=new Box3(new Vector3(-w/2,0,-d/2),new Vector3(w/2,h,d/2));
  const matrix=new Matrix4().makeRotationY(yaw).setPosition(x,y,z);
  const inverse=matrix.clone().invert();
  const box=local.clone().applyMatrix4(matrix);
  box.panel={local,matrix,inverse,yaw};
  box.distanceToPoint=p=>local.distanceToPoint(point.copy(p).applyMatrix4(inverse));
  return box;
}

export function intersectCover(ray,box,hit) {
  if(!box.panel) return ray.intersectBox(box,hit);
  const {local,matrix,inverse}=box.panel;
  return localRay.copy(ray).applyMatrix4(inverse).intersectBox(local,hit) && hit.applyMatrix4(matrix);
}

export function faceYaw(box,hit) {
  const shape=box.panel?.local || box;
  const p=box.panel?point.copy(hit).applyMatrix4(box.panel.inverse):hit;
  const yaw=Math.abs(p.x-shape.max.x)<.001?-Math.PI/2:Math.abs(p.x-shape.min.x)<.001?Math.PI/2:
    Math.abs(p.z-shape.max.z)<.001?Math.PI:0;
  return yaw+(box.panel?.yaw || 0);
}

// Separating axes of two upright panels. A rotated panel's enclosing AABB
// alone would incorrectly reject clear placements near its empty corners.
export function overlapsCover(a,b) {
  if(!a.intersectsBox(b) || a.max.y<=b.min.y || a.min.y>=b.max.y) return false;
  const shape=box=>{
    const local=box.panel?.local||box,yaw=box.panel?.yaw||0;
    return {center:box.getCenter(new Vector3()),w:(local.max.x-local.min.x)/2,
      d:(local.max.z-local.min.z)/2,c:Math.cos(yaw),s:Math.sin(yaw)};
  };
  const p=shape(a),q=shape(b),delta=p.center.clone().sub(q.center);
  const extent=(r,x,z)=>r.w*Math.abs(x*r.c-z*r.s)+r.d*Math.abs(x*r.s+z*r.c);
  const overlaps=(x,z)=>Math.abs(delta.x*x+delta.z*z)<extent(p,x,z)+extent(q,x,z)-1e-6;
  return [p,q].every(r=>overlaps(r.c,-r.s) && overlaps(r.s,r.c));
}
