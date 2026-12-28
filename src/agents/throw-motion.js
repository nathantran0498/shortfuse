import {MathUtils,Vector3} from '../../vendor/three.module.min.js';
import {metre} from '../effects/sand.js';

// Upward impulse and angular speed (radians/sec) for each device. A flat
// trap sails like a disc while the small flash tumbles end over end.
const profile={
  magnet:[3.1,7.1],disarm:[2.65,6.8],
  prism:[2.7,10.5],shockorb:[2.9,10.6],scrambler:[3.2,8.2],interrupter:[3.4,11.2],
  satchel:[2.35,7.4],flash:[2.7,11.8],grenade:[3.55,8.5],
  pressure:[3.1,6.2],quicksand:[3.25,5.8],sandorb:[3.05,4.3],trap:[2.1,10.5]
};
// Metres of horizontal flight to first contact on a level floor.
export const throwRange=21;
const gravity=9.81*metre;
export const throwHeight=1.63-.1; // eye to first ground contact
export const flightStep=1/120;

export function launchThrow(kind,start,yaw,pitch,range,short) {
  const [lift,spin]=profile[kind],power=short?.5:1;
  // With quadratic air drag, horizontal distance = log(1 + k*v*t)/k.
  // Solve for k and v so half the release velocity still lands at half
  // range, with the same gravity for both throws.
  const time=vy=>(vy+Math.sqrt(vy*vy+2*gravity*throwHeight))/gravity;
  const full=time(lift),near=time(lift/2);
  const drag=2*Math.log(2*full/near-1)/range;
  const speed=Math.expm1(drag*range)/(drag*full);
  let horizontal=speed*Math.cos(pitch);
  let vertical;
  if(pitch>=0) {
    // Aim both components along the sight line. Ease in the flat-throw
    // lift, then cap both together to keep high arcs below the old apex.
    vertical=Math.hypot(lift,speed*Math.sin(pitch));
    const scale=Math.min(1,(lift+12)/vertical);
    horizontal*=scale;
    vertical*=scale;
  } else {
    // Keep a downward crosshair useful for aiming at the floor.
    const distance=Math.min(range,throwHeight/-Math.tan(pitch));
    // Ease off for nearby floor targets instead of converting the longer
    // flat throw into a hard spike and an oversized rebound off the floor.
    if(kind!=='trap') horizontal*=.6+.4*MathUtils.smoothstep(distance,0,range);
    const t=Math.expm1(drag*distance)/(drag*horizontal);
    vertical=.5*gravity*t-throwHeight/t;
  }
  const velocity=new Vector3(-Math.sin(yaw)*horizontal,vertical,-Math.cos(yaw)*horizontal).multiplyScalar(power);
  return {x:start.x,y:start.y,z:start.z,flying:true,velocity,drag,spin:spin*Math.sqrt(power),
    angle:0,remaining:range*power,pending:0,short,flightTime:0};
}

export function advanceThrow(o,dt) {
  const v=o.velocity,speed=Math.hypot(v.x,v.z);
  const drag=o.drag*speed*dt;
  let travel=Math.log1p(drag)/o.drag;
  // Lofted throws lose forward momentum smoothly as they approach the cap.
  if((o.remaining<1.5 && v.y>-.5) || o.braking) {
    o.braking=true;
    travel*=MathUtils.smoothstep(o.remaining,0,1.5);
  }
  travel=Math.min(travel,o.remaining);
  o.remaining-=travel;
  const delta=v.clone().multiplyScalar(speed?travel/speed:0);
  delta.y=(v.y-.5*gravity*dt)*dt;
  v.x/=1+drag;v.z/=1+drag;v.y-=gravity*dt;
  o.angle+=o.spin*dt;
  o.flightTime+=dt;
  return delta;
}

export function tumble(model,o) {
  const t=o.flightTime,angle=o.angle;
  const slope=Math.atan2(o.velocity.y,Math.hypot(o.velocity.x,o.velocity.z));
  // Offset the first few frames toward the throwing wrist instead of
  // materialising the projectile on the camera's optical axis.
  const blend=1-MathUtils.smoothstep(t,0,o.short?.14:.09);
  if(o.kind==='trap') {
    // The wide, two-handed trap starts at eye depth in the simulation.
    // Render it between the palms until the trajectory clears the camera.
    const release=1-MathUtils.smoothstep(t,0,o.short?.18:.12);
    model.position.addScaledVector(o.velocity,.47*release/Math.max(6,o.velocity.length()));
    model.position.y-=.285*release;
    model.rotation.set(.18*slope-.32*release,o.yaw+angle,.08*Math.sin(angle),'YXZ');
    return;
  }
  const reach=.095*blend;
  model.position.x+=Math.cos(o.yaw)*reach;
  model.position.z-=Math.sin(o.yaw)*reach;
  model.position.y-=.025*blend;
  model.rotation.set(slope-angle,o.yaw+.14*Math.sin(angle),.24+.4*angle,'YXZ');
}
