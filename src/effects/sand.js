// World-space distances use the same scale as the existing ability volumes.
export const metre=1.82/1.7;
export const sand={
  wallTravel:12.5*metre,wallSpeed:4.5*metre,wallWidth:8*metre,wallHeight:3*metre,wallTime:10,
  slowTime:6,slowFactor:.35,cloudDelay:.45,cloudTime:14.5,
  stormTime:20,stormRise:1.35,stormWarning:2,nearTime:2.5,sight:7*metre
};

// A curtain blocks the sight segment only where it crosses the finite panel.
export function crossesWall(a,b,o,ground) {
  const {x,z}=o.dir,ax=a.x-o.x,az=a.z-o.z;
  const side=ax*x+az*z,change=(b.x-a.x)*x+(b.z-a.z)*z;
  if(!change) return false;
  const t=-side/change;
  if(t<0 || t>1) return false;
  const dx=ax+(b.x-a.x)*t,dz=az+(b.z-a.z)*t;
  if(Math.abs(dx*z-dz*x)>o.w/2) return false;
  // On a ramp the intersection can be several metres above or below the centre.
  const y=a.y+(b.y-a.y)*t-(ground?ground(o.x+dx,o.z+dz):o.y);
  return y>=0 && y<=o.h;
}

// A hollow storm. Two actors inside it can see one another, but neither
// can see out. An outside sight line can also cross both sides of the storm.
export function crossesStorm(a,b,o) {
  const ax=a.x-o.x,az=a.z-o.z,dx=b.x-a.x,dz=b.z-a.z;
  const len=dx*dx+dz*dz,r2=o.radius**2;
  if(!len || (ax*ax+az*az<r2 && (ax+dx)**2+(az+dz)**2<r2)) return false;
  const t=Math.max(0,Math.min(1,-(ax*dx+az*dz)/len));
  return (ax+dx*t)**2+(az+dz*t)**2<r2;
}

// Sample outwards from the impact in short steps. Ramps are continuous,
// but a drop off the side of the temple bridge ends that strip of sand.
export const poolRings=48;
export function poolStep(o,x,z,ground,previous) {
  if(o.support){
    const y=o.support.max.y;
    return o.support.distanceToPoint({x,y,z})<1e-5?y:null;
  }
  const y=ground?ground(x,z):o.y-.08;
  return previous===undefined || Math.abs(y-previous)<=.11?y:null;
}

// Shared by ground fields. Trace the intervening slope, not just the
// endpoint height, so the far bank of a gap cannot receive the effect.
export function poolHeight(o,x,z,ground) {
  const dx=x-o.x,dz=z-o.z,d=Math.hypot(dx,dz);
  if(d>o.radius+1e-8) return null;
  if(o.support) return poolStep(o,x,z,ground);
  const steps=Math.max(1,Math.ceil(poolRings*d/o.radius));
  let y=poolStep(o,o.x,o.z,ground);
  for(let i=1;i<=steps && y!==null;i++)
    y=poolStep(o,o.x+dx*i/steps,o.z+dz*i/steps,ground,y);
  return y;
}

export function inSand(p,o,ground) {
  const y=poolHeight(o,p.x,p.z,ground);
  return y!==null && Math.abs((p.ground||0)+p.height-y)<.85*metre;
}
