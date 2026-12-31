import {AnimationClip,Euler,MathUtils,Quaternion,QuaternionKeyframeTrack,Vector3,VectorKeyframeTrack} from '../../vendor/three.module.min.js';

const cache=new WeakMap();
const ease=MathUtils.smoothstep;
function pulse(t,start,peak,end) {
  return ease(t,start,peak)*(1-ease(t,peak,end));
}

// Filter only free travel. Keep the authored pose while a hand is
// attached to the magazine, charging handle or slide. The pistol changes
// magazines below the frame, with a one-frame jump between the two poses.
function travel(t,left,clip) {
  if(clip==='Reload') return left?Math.max(
    .04*pulse(t,0,.14,.27),.105*pulse(t,.5,.67,.87),
    .045*pulse(t,1.34,1.44,1.58),.048*pulse(t,1.77,1.86,1.94)):0;
  if(!left) return clip==='LeftReload'?0:Math.max(
    .058*pulse(t,1.78,1.89,1.99),.045*pulse(t,clip==='BoltReload'?2.31:2.16,2.39,2.48));
  const sweep=clip==='AKSwap';
  return Math.max(
    .055*pulse(t,0,.15,.4),
    sweep?.087*pulse(t,.29,.45,.64):.06*pulse(t,.78,.99,1.22),
    .064*pulse(t,1.71,1.82,1.98),
    clip==='LeftReload'?.06*pulse(t,2.16,2.35,2.48):0
  );
}

// Resample once per source clip, not per frame. Blend rotations along
// their shortest arc, including when adjacent keys have opposite signs.
function smoothHand(track,clip,times) {
  const left=track.name.includes('L.'),rotation=track.name.endsWith('.quaternion');
  const sample=track.createInterpolant(),out=rotation?new Quaternion():new Vector3(),next=out.clone();
  const values=[];
  for(const t of times) {
    const radius=travel(t,left,clip);
    out.fromArray(sample.evaluate(t));
    if(radius>0) {
      let total=1;
      for(let i=1;i<=8;i++) {
        const w=(1-(i/9)**2)**2;
        for(const sign of [-1,1]) {
          next.fromArray(sample.evaluate(t+sign*radius*i/8));
          total+=w;
          if(rotation) out.slerp(next,w/total);
          else out.lerp(next,w/total);
        }
      }
    }
    out.toArray(values,values.length);
  }
  return new track.constructor(track.name,times,values);
}

// Move the entire assembly so that the mag, wrist and weapon stay together.
// Lean into the exchange, follow the pull and settle after the seat/lock.
function followThrough(clip,times,lock) {
  const pistol=clip.name==='Reload',sweep=clip.name==='AKSwap';
  const seat=pistol?1.34:1.714,draw=pistol?.35:.54,rack=pistol?1.58:2.022;
  const pos=clip.tracks.find(t=>t.name==='Presentation.position')?.createInterpolant();
  const rot=clip.tracks.find(t=>t.name==='Presentation.quaternion')?.createInterpolant();
  const p=new Vector3(),q=new Quaternion(),tilt=new Quaternion(),euler=new Euler();
  const positions=[],rotations=[];
  for(const t of times) {
    if(pos) p.fromArray(pos.evaluate(t)); else p.set(0,0,0);
    if(rot) q.fromArray(rot.evaluate(t)); else q.identity();
    const lift=pulse(t,0,draw,seat);
    const dip=pulse(t,draw,pistol?.72:1.04,seat);
    const knock=sweep?pulse(t,.99,1.054,1.24):pulse(t,draw-.03,draw+.054,draw+.24);
    const push=pulse(t,seat-.055,seat+.017,seat+.142)-.27*pulse(t,seat+.065,seat+.155,rack);
    const pull=pulse(t,rack,lock-.054,lock+.049);
    const settle=pulse(t,lock-.025,lock+.027,clip.duration);
    if(pistol) {
      // Pull the pistol in and down to rack it, then drive the sights
      // forward again. Preserve all hand-to-slide positions in the pull.
      const tuck=ease(t,1.28,1.49)-ease(t,1.762,clip.duration);
      p.y-=.091*tuck+.074*pulse(t,1.40,1.53,1.68);
      p.z+=.074*tuck+.029*pulse(t,1.40,1.53,1.68);
    }
    p.x+=-.009*lift+.006*dip-.004*knock+.004*pull;
    p.y+=.009*lift-.009*dip-.004*knock+.01*push-.003*settle;
    p.z+=.012*dip-.006*knock+.013*pull-.006*settle;
    tilt.setFromEuler(euler.set(.012*lift+.012*push-.009*settle,
      .013*dip-.009*knock,.046*lift-.033*dip+.023*knock-.018*pull+.009*settle));
    q.premultiply(tilt);
    p.toArray(positions,positions.length);
    q.toArray(rotations,rotations.length);
  }
  return [new VectorKeyframeTrack('Presentation.position',times,positions),
    new QuaternionKeyframeTrack('Presentation.quaternion',times,rotations)];
}

export function refineReload(clip,lock) {
  if(cache.has(clip)) return cache.get(clip);
  if(!clip.tracks.some(t=>t.name==='forearmL.position')) return clip;
  const times=[];
  for(let i=0;i/120<clip.duration-.00001;i++) times.push(i/120);
  times.push(clip.duration);
  const tracks=clip.tracks.filter(t=>!t.name.startsWith('Presentation.')).map(t=>
    /^(forearm|wrist|(?:index|middle|ring|little|thumb)0[123])[LR]\./.test(t.name)
      ?smoothHand(t,clip.name,times):t);
  tracks.push(...followThrough(clip,times,lock));
  const result=new AnimationClip(clip.name,clip.duration,tracks);
  cache.set(clip,result);
  return result;
}
