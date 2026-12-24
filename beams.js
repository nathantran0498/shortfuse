import {Vector3} from './vendor/three.module.min.js';
import {metre} from './sand.js';
import {feet} from './arena.js?v=temple1';

// Full dimensions in metres. Both cross-sections are square with flat ends.
export const beams={
  mistJet:{range:12,width:2.25,travel:.48},
  laser:{range:18,width:1.45,delay:1.5},
  warp:{range:10,width:2.25,travel:.28}
};

const worldAxes=[new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)];
export function initBeam(o,start,dir) {
  const spec=beams[o.kind];
  o.start=start;
  o.length=spec.range*metre;
  o.radius=spec.width*metre/2;
  o.dir=dir;
  o.end=start.clone().addScaledVector(dir,o.length);
  const right=new Vector3(Math.cos(o.yaw),0,-Math.sin(o.yaw));
  const up=right.clone().cross(dir);
  // Separating axes for the oriented beam and axis-aligned targets.
  // Cache them once, including edge cross-products for tilted shots.
  const axes=[right,up,dir,...worldAxes];
  for(const axis of [right,up,dir]) {
    for(const world of worldAxes) axes.push(axis.clone().cross(world));
  }
  o.axes=axes.filter(a=>a.lengthSq()>1e-16).map(a=>{
    const axis=a.clone().normalize();
    return {axis,along:axis.dot(dir),across:o.radius*(Math.abs(axis.dot(right))+Math.abs(axis.dot(up)))};
  });
  if(o.kind==='warp' || o.kind==='mistJet') {
    o.traveled=0;
    o.hit=new Set();
  }
}

// [from,to] is the part swept during this tick, measured along the cast ray.
function intersects(o,center,half,from,to) {
  const offset=center.sub(o.start);
  const mid=(from+to)/2,length=(to-from)/2;
  for(const {axis,along,across} of o.axes) {
    const target=Math.abs(axis.x)*half.x+Math.abs(axis.y)*half.y+Math.abs(axis.z)*half.z;
    if(Math.abs(axis.dot(offset)-mid*along)>across+length*Math.abs(along)+target+1e-8) return false;
  }
  return true;
}

export function hitsAgent(o,p,from=0,to=o.length) {
  // Test the spine from feet to head, without adding body width to the beam.
  const halfHeight=(1.86-.44*p.duck)/2;
  return intersects(o,new Vector3(p.x,feet(p)+halfHeight,p.z),new Vector3(0,halfHeight,0),from,to);
}

export function hitsDevice(o,box,from=0,to=o.length) {
  if(box.panel) {
    const {inverse,yaw,local}=box.panel;
    const beam={kind:o.kind,yaw:o.yaw-yaw};
    initBeam(beam,o.start.clone().applyMatrix4(inverse),o.dir.clone().transformDirection(inverse));
    return hitsDevice(beam,local,from,to);
  }
  return intersects(o,box.getCenter(new Vector3()),box.getSize(new Vector3()).multiplyScalar(.5),from,to);
}
