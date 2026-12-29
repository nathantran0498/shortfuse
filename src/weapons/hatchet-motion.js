import {Euler,MathUtils,Quaternion,Vector3} from '../../vendor/three.module.min.js';
import {bodyGrips,viewGrips} from './hatchet-grips.js';

// Both cameras use the same contact times as the gameplay strike clock.
export const meleeImpact={Slash:.14,Stab:.30};

// Seconds, view-space grip (m), body grip (fractions of arm reach from the
// shoulder midpoint), then yaw, pitch and roll of the haft. The cutting edge
// is on local -Z. Carry momentum through contact rather than pausing there.
const ready=[.254,-.154,-.478, .41,-.38,-.78, .38,-.29,.24];
const draw=[
  [0,.31,-.55,-.18, .49,-.99,-.36, .05,.29,.83],
  [.17,.31,-.33,-.32, .59,-.74,-.58, .23,.12,.67],
  [.34,.217,-.128,-.493, .34,-.32,-.82, .47,-.44,.18],
  [.46,.266,-.171,-.469, .43,-.4,-.76, .35,-.26,.28],
  [.59,...ready]
];
const leftCut=[
  [0,...ready],
  [.062,.295,-.068,-.433, .74,.03,-.59, .15,.09,.02],
  [.102,.237,-.042,-.517, .55,.08,-.85, .26,-.12,.16],
  [meleeImpact.Slash,.135,-.110,-.589, .12,-.04,-1.03, .38,-.42,.30],
  [.224,-.154,-.224,-.464, -.46,-.44,-.75, .97,-.84,.91],
  [.274,-.137,-.239,-.43, -.38,-.56,-.65, .94,-.85,1.02],
  [.392,.205,-.201,-.444, .32,-.51,-.7, .47,-.39,.43],
  [.45,...ready]
];
const rightCut=[
  [0,...ready],
  [.08,-.167,-.039,-.433, -.31,.07,-.76, -.05,.14,.39],
  [.106,-.145,-.043,-.521, -.23,.06,-.93, -.13,-.06,.08],
  [meleeImpact.Slash,-.080,-.109,-.594, .015,-.05,-1.03, -.22,-.45,-.16],
  [.22,.284,-.218,-.478, .87,-.45,-.68, -.68,-.84,-.65],
  [.277,.304,-.24,-.445, .9,-.56,-.58, -.58,-.85,-.64],
  [.387,.234,-.179,-.466, .38,-.45,-.7, .21,-.36,.09],
  [.45,...ready]
];
const chop=[
  [0,...ready],
  [.095,.104,-.162,-.45, .19,-.25,-.69, .18,-.13,.18],
  [.166,.025,.022,-.4, .05,.25,-.58, .06,.43,.06],
  [.21,.006,.049,-.418, .015,.545,-.49, 0,.61,.01],
  [.246,.001,.038,-.476, .012,.39,-.73, 0,.22,0],
  [meleeImpact.Stab,0,-.088,-.576, .01,-.07,-1.025, 0,-.55,0],
  [.391,.008,-.229,-.471, .02,-.61,-.77, .035,-1.16,.02],
  [.466,.023,-.226,-.439, .05,-.67,-.69, .065,-1.14,.055],
  [.607,.082,-.184,-.468, .16,-.45,-.78, .175,-.45,.09],
  [.79,.26,-.144,-.472, .42,-.35,-.75, .41,-.24,.25],
  [.9,...ready]
];
export function supportingHand(action,time) {
  return action==='Stab'?MathUtils.smoothstep(time,0,.103)*(1-MathUtils.smoothstep(time,.563,.77)):0;
}

// Pull the free hand outside the return arc of the cross-body cut.
export function withdrawHand(t) {
  return MathUtils.smoothstep(t,.061,.178)*(1-MathUtils.smoothstep(t,.352,.45));
}

function tangent(a,b,c,i) {
  if(!a||!c) return 0;
  const u=(b[i]-a[i])/(b[0]-a[0]),v=(c[i]-b[i])/(c[0]-b[0]);
  return u*v<=0?0:2*u*v/(u+v);
}
const angles=new Euler(0,0,0,'YXZ');
export function hatchetPose(action,time,sign,first,position,rotation) {
  const frames=action==='Slash'?(sign<0?rightCut:leftCut):action==='Stab'?chop:action==='KnifeDraw'?draw:null;
  sampleGrip(ready,frames,time,first,position,rotation);
}

export function sampleGrip(ready,frames,time,first,position,rotation) {
  const start=first?1:4;
  if(!frames) {
    position.fromArray(ready,start-1);
    if(first) position.y+=.003*Math.sin(time*Math.PI/.9);
    rotation.setFromEuler(angles.set(ready[7],ready[6],ready[8]));
    return;
  }
  let n=0;
  while(n<frames.length-2 && time>frames[n+1][0]) n++;
  const a=frames[n],b=frames[n+1],dt=b[0]-a[0],u=MathUtils.clamp((time-a[0])/dt,0,1);
  const sample=i=>a[i]+(b[i]-a[i])*u*u*(3-2*u)+dt*u*(1-u)*
    ((1-u)*tangent(frames[n-1],a,b,i)-u*tangent(a,b,frames[n+2],i));
  position.set(sample(start),sample(start+1),sample(start+2));
  rotation.setFromEuler(angles.set(sample(8),sample(7),sample(9)));
}

export function viewHatchet(blade,action,time,sign) {
  if(!blade?.userData.hatchet || blade.scale.x<.5) return;
  hatchetPose(action,time,sign,true,blade.position,blade.quaternion);
  blade.userData.support=supportingHand(action,time);
  blade.userData.withdraw=action==='Slash' && sign>0?withdrawHand(time):0;
}

// Each skeleton keeps its own bind and finger lengths. Decode the measured
// local rotations once per hand. Only the wrist is placed in weapon space.
export function hatchetGrip(hero,side,joints,first) {
  const data=(first?viewGrips:bodyGrips)[hero][side];
  const offset=new Vector3().fromArray(data).multiplyScalar(.001);
  const decode=i=>{
    const axis=new Vector3().fromArray(data,3+i*3),angle=axis.length()*.001;
    return new Quaternion().setFromAxisAngle(axis.normalize(),angle);
  };
  const wrist=decode(0),rotations=joints.map((_,i)=>decode(i+1));
  // Uncurl the support fingers in the plane perpendicular to the handle.
  // The thumb clears the opposite side before the palm turns back to guard.
  const open=rotations.map(r=>r.clone()),identity=new Quaternion();
  if(side==='L') for(let finger=0;finger<5;finger++) {
    const parent=wrist.clone();
    if(first && finger<4) parent.multiply(rotations[15+finger]);
    const spread=finger<4?[.55,.55,.29]:[-.84,-.42,-.22];
    for(let k=0;k<3;k++) {
      const i=3*finger+k;
      const axis=new Vector3(finger===0?-.48:0,1,!first && finger===0?-.23:0).normalize().applyQuaternion(parent.clone().invert());
      open[i].premultiply(new Quaternion().setFromAxisAngle(axis,spread[k]));
      const angle=open[i].angleTo(identity),limit=MathUtils.degToRad(80);
      if(angle>limit) open[i].rotateTowards(identity,angle-limit);
      parent.multiply(rotations[i]);
    }
  }
  const pose=new Quaternion();
  return {wrist,
    reach(weight) {return MathUtils.smoothstep(weight,0,.59);},
    target(point,weight) {
      point.copy(offset);
      point.x-=.128*MathUtils.smoothstep(1-weight,first?.045:0,.475);
      if(!first) point.y-=.038*MathUtils.smoothstep(1-weight,.09,.29);
      return point;
    },
    close(weight) {
      const reach=this.reach(weight),spread=Math.min(1,(1-weight)/.15);
      for(let i=0;i<joints.length;i++)
        joints[i].quaternion.slerp(pose.slerpQuaternions(rotations[i],open[i],spread),reach);
    }
  };
}
