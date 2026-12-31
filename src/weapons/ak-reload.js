import {AnimationClip,MathUtils,Quaternion,Vector3,InterpolateDiscrete} from '../../vendor/three.module.min.js';

// Only the AK uses the spare as a lever. M1A shares its original GLB clip.
// Map both rigs to the same reach, pickup, sweep and insertion. Keep every
// authored key from insertion through charging and the return to idle.
export const contact=1.0, release=1.01, dropEnd=1.70;
const pickup=.45,ready=1.51;
const keys=[
  [0,0],[.17,.18],[pickup,1.04],[.65,1.32],[.81,1.48],
  [contact,1.58],[release,1.58],[1.16,1.58],[1.34,1.52],[ready,ready]
];
function reloadPose(t) {
  for(let i=1;i<keys.length;i++) {
    const [end,b]=keys[i];
    if(t<end) {
      const [start,a]=keys[i-1];
      return MathUtils.lerp(a,b,(t-start)/(end-start));
    }
  }
  return t;
}

// Displace the entire wrist + spare assembly in rifle space, never the
// fingers independently. Clear the magwell on the way back to the seat.
export function sweepOffset(t,out) {
  const s=MathUtils.smoothstep;
  const up=s(t,pickup,.82),swing=s(t,.82,1.15),back=s(t,1.16,ready);
  return out.set(
    -.06*up*(1-s(t,.79,contact))-.061*s(t,release,1.2)*(1-back),
    .012*up*(1-s(t,release,1.34)),
    .158*up-.134*swing-.024*back
  );
}

const variants=new WeakMap();
export function akReload(source) {
  if(variants.has(source)) return variants.get(source);
  const firstPerson=source.tracks.some(track=>track.name==='forearmL.position');
  const rotation=source.tracks.find(track=>track.name==='AK47.quaternion').createInterpolant();
  const offset=new Vector3(),turn=new Quaternion(),tilt=new Quaternion(),up=new Vector3(0,1,0),forward=new Vector3(0,0,-1);
  const tracks=source.tracks.map(track=>{
    const old=track.name.startsWith('AKMagazine.');
    const fresh=track.name.startsWith('AKFreshMagazine.');
    const scale=track.name.endsWith('.scale');
    if(scale && (old || fresh)) {
      // Handoff behind the receiver at the original seated pose. Discrete
      // visibility avoids a frame with two half-sized magazines.
      const times=old?[0,firstPerson?1.45:dropEnd,1.76]:[0,firstPerson?pickup:.38,1.76];
      const visible=old?[1,0,1]:[0,1,0];
      return new track.constructor(track.name,times,visible.flatMap(v=>[v,v,v]),InterpolateDiscrete);
    }
    const times=[],values=[],sample=track.createInterpolant();
    const add=t=>{
      const value=sample.evaluate(reloadPose(t));
      // Raise the assembly together so the pickup is visible below the receiver.
      if((track.name==='AK47.position'||/^forearm[LR]\.position$/.test(track.name)) && firstPerson)
        value[1]+=.046*MathUtils.smoothstep(t,.32,.76)*(1-MathUtils.smoothstep(t,1.18,ready));
      if(old && (firstPerson?t<ready:t<=dropEnd)) {
        const d=Math.max(0,t-release);
        if(track.name.endsWith('.position')) {
          value[0]=.13*d;
          value[1]=.067-.32*d-3.7*d*d;
          value[2]=-.126-.71*d;
        } else {
          turn.setFromAxisAngle(axis,5.5*d).toArray(value);
        }
      }
      // Angle the leading corner into the old magazine while keeping
      // the trailing edge outside the firing hand and trigger guard.
      const tap=firstPerson?MathUtils.smoothstep(t,.81,contact)-MathUtils.smoothstep(t,release,1.24):0;
      if(tap && track.name==='AKFreshMagazine.quaternion')
        turn.fromArray(value).multiply(tilt.setFromAxisAngle(up,-.15*tap))
          .multiply(tilt.setFromAxisAngle(forward,.24*tap)).toArray(value);
      if(track.name==='AKFreshMagazine.position'||track.name==='forearmL.position') {
        sweepOffset(t,offset);
        offset.x-=.038*tap;
        offset.y-=.025*tap;
        offset.z-=.0185*tap;
        if(!fresh) offset.applyQuaternion(turn.fromArray(rotation.evaluate(reloadPose(t))));
        value[0]+=offset.x;value[1]+=offset.y;value[2]+=offset.z;
      }
      times.push(t);values.push(...value);
    };
    for(let i=0;i<151;i++) {
      // Move the empty hand straight down to the belt instead of reaching
      // for the installed magazine on the outbound part of the old clip.
      if(i<=17 || i>=45) add(i/100);
    }
    add(ready);
    if(old && !firstPerson) {
      for(let i=152;i<=170;i++) add(i/100);
    }
    for(const time of track.times) if(time>(old && !firstPerson?dropEnd:ready)) add(time);
    return new track.constructor(track.name,times,values,track.getInterpolation());
  });
  const clip=new AnimationClip('AKSwap',source.duration,tracks);
  variants.set(source,clip);
  return clip;
}
const axis=new Vector3(1,0,0);
