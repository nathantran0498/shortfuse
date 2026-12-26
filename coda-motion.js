import {Vector3,Ray,MathUtils} from './vendor/three.module.min.js';
import {launchThrow,advanceThrow,flightStep,throwRange} from './throw-motion.js?v=throw21';
import {placementRange} from './setup-ranges.js?v=balance7';
import {metre} from './sand.js';

export const aftershock={range:18*metre,halfAngle:35*Math.PI/180,radius:2.5*metre,height:2*metre,delay:1.5};
export const sensor={castRange:placementRange*metre,range:12*metre,speed:26*metre,arm:1.25};
export const interrupter={range:throwRange*metre,fuse:.5,radius:7.5*metre,sweep:.6,disable:4};
const up=new Vector3(0,1,0);
const skin=.0001;

// Swept centre vs. expanded cover. Work in panel coordinates for rotated walls.
function contact(from,delta,walls,radius,arena) {
  let best=null;
  if(arena?.ground) {
    // The vault floor can be below zero. Sweep ramps and low ceilings too.
    const point=new Vector3(),steps=Math.max(1,Math.ceil(delta.length()/.08));
    const side=t=>{
      const {x,y,z}=point.copy(from).addScaledVector(delta,t);
      if(y-radius<=arena.ground(x,z)) return 1;
      if(y+radius>=arena.ceiling?.(x,z)) return -1;
      return 0;
    };
    for(let i=1;i<=steps;i++) {
      let lo=(i-1)/steps,hi=i/steps;
      const sign=side(hi);
      if(!sign) continue;
      for(let j=0;j<14;j++) {
        const mid=(lo+hi)/2;
        if(side(mid)) hi=mid;else lo=mid;
      }
      const normal=up.clone().multiplyScalar(sign);
      if(sign>0) {
        const {x,z}=point,g=arena.ground;
        normal.set(g(x-.02,z)-g(x+.02,z),.04,g(x,z-.02)-g(x,z+.02)).normalize();
      }
      best={fraction:lo,normal};
      break;
    }
  } else if(delta.y<0 && from.y+delta.y<=radius) {
    best={fraction:Math.max(0,(radius-from.y)/delta.y),normal:up.clone()};
  }
  for(const box of walls) {
    if(Math.max(from.x,from.x+delta.x)+radius<box.min.x || Math.min(from.x,from.x+delta.x)-radius>box.max.x ||
       Math.max(from.z,from.z+delta.z)+radius<box.min.z || Math.min(from.z,from.z+delta.z)-radius>box.max.z) continue;
    const {local=box,inverse,matrix}=box.panel||{};
    const start=from.clone(),end=from.clone().add(delta);
    if(inverse) {start.applyMatrix4(inverse);end.applyMatrix4(inverse);}
    const dir=end.sub(start),length=dir.length();
    const shape=local.clone().expandByScalar(radius);
    const hit=new Ray(start,dir.normalize()).intersectBox(shape,new Vector3());
    if(!hit || !length) continue;
    const fraction=hit.distanceTo(start)/length;
    if(fraction>1 || (best && best.fraction<=fraction)) continue;
    const normal=new Vector3();
    for(const axis of ['x','y','z']) {
      if(Math.abs(hit[axis]-shape.min[axis])<1e-6) {normal[axis]=-1;break;}
      if(Math.abs(hit[axis]-shape.max[axis])<1e-6) {normal[axis]=1;break;}
    }
    if(normal.dot(dir)>=0) continue;
    if(matrix) normal.transformDirection(matrix);
    best={fraction,normal};
  }
  return best;
}

export function fireSensor(origin,direction,walls,arena,surface) {
  const dir=direction.clone().normalize();
  // Allow roundoff at the endpoint of the sweep without extending the flight.
  const delta=dir.clone().multiplyScalar(sensor.castRange+1e-8);
  const face=surface?.hasGeometry && surface.trace(origin,dir,delta.length());
  const hit=face?{fraction:origin.distanceTo(face.pos)/delta.length(),normal:face.normal}:contact(origin,delta,walls,0,arena);
  if(face?.box?.gate) return null;
  if(!hit) return null;
  const velocity=dir.multiplyScalar(sensor.speed);
  const impact=Math.min(sensor.castRange,delta.length()*hit.fraction)/sensor.speed;
  const mount=origin.clone().addScaledVector(velocity,impact);
  if(surface && Math.abs(hit.normal.y)<.95 && !surface.supported({pos:mount,normal:hit.normal},.09)) return null;
  const ready=impact+sensor.arm;
  return {impact,ready,mount,normal:hit.normal,support:face?.box?.panel?face.box:undefined,
    sample(time) {
      const age=time-impact;
      return {position:origin.clone().addScaledVector(velocity,Math.min(time,impact)),
        speed:age<0?sensor.speed:0,age,active:time>=ready,
        arm:MathUtils.clamp(age/sensor.arm,0,1)};
    }};
}

// Flight is sampled at 120 Hz independent of the playback frame rate.
// Capture the impact vertices too so an interpolated replay never cuts corners.
export function throwInterrupter(origin,yaw,pitch,short,walls,arena) {
  const radius=.10;
  let body=launchThrow('interrupter',origin,yaw,pitch,interrupter.range,short);
  const pos=new Vector3(body.x,body.y,body.z);
  let fuseAt=Infinity,rest=false;
  const path=[],hits=[];
  function save(time) {
    path.push({time,position:pos.clone(),speed:body.velocity.length(),angle:body.angle});
  }
  save(0);
  for(let i=0;i<720 && i*flightStep<fuseAt;i++) {
    const start=i*flightStep,dt=Math.min(flightStep,fuseAt-start);
    if(rest) {save(start+dt);continue;}
    let left=dt;
    for(let j=0;j<4 && left>1e-8 && !rest;j++) {
      const proposed={...body,velocity:body.velocity.clone()};
      const delta=advanceThrow(proposed,left);
      const hit=contact(pos,delta,walls,radius,arena);
      if(!hit) {pos.add(delta);body=proposed;break;}
      const {fraction,normal}=hit,vel=body.velocity;
      const impactStep=advanceThrow(body,left*fraction);
      left*=1-fraction;
      const time=start+dt-left;
      // If forward travel was capped inside this step, scaling the clipped
      // delta by the impact fraction would shorten the throw a second time.
      delta.multiplyScalar(fraction);
      if(normal.y===1 && proposed.remaining===0) {
        delta.x=impactStep.x;
        delta.z=impactStep.z;
      }
      pos.add(delta).addScaledVector(normal,skin);
      const floor=normal.y>.7,impact=-vel.dot(normal);
      // Tangential friction, normal restitution and spin loss are independent.
      vel.addScaledVector(normal,impact).multiplyScalar(floor?.53:.79)
         .addScaledVector(normal,impact*(floor?.44:.61));
      body.remaining=Infinity;
      body.braking=false;
      body.spin*=floor?.62:-.78;
      if(floor && !Number.isFinite(fuseAt)) fuseAt=time+interrupter.fuse;
      if(floor && vel.y<.6) {rest=true;vel.set(0,0,0);}
      hits.push({time,position:pos.clone(),normal,floor,impact});
      save(time);
    }
    save(start+dt);
  }
  function sample(t) {
    const i=path.findIndex(p=>p.time>=t);
    if(i<1) return i===0?path[0]:path.at(-1);
    const a=path[i-1],b=path[i],u=(t-a.time)/(b.time-a.time);
    return {time:t,position:a.position.clone().lerp(b.position,u),speed:MathUtils.lerp(a.speed,b.speed,u),
      angle:MathUtils.lerp(a.angle,b.angle,u)};
  }
  return {path,hits,fuseAt,sample};
}

// Both rigs sample the same two beats and extend on the actual detonation.
export function brace(state) {
  const t=state.windTime,step=MathUtils.smoothstep;
  const load=step(t,0,aftershock.delay-.08);
  const strike=step(t,aftershock.delay-.12,aftershock.delay+.025);
  const beat=step(t,0,.09)*(1-step(t,.09,.24))+
    step(t,.68,.75)*(1-step(t,.75,.91));
  return {load,strike,beat,shake:load*(1-strike)*Math.sin(88*Math.max(0,t))*.004};
}
