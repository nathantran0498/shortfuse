// World-space distances use the same scale as the existing ability volumes.
export const metre=1.82/1.7;
export const sand={
  wallSpeed:4.5*metre,wallWidth:8*metre,wallHeight:3*metre,wallTime:10,
  slowTime:6,slowFactor:.35,cloudDelay:.45,cloudTime:14.5,
  stormTime:20,nearTime:2.5,sight:7*metre
};

// A curtain blocks the sight segment only where it crosses the finite panel.
export function crossesWall(a,b,o) {
  const {x,z}=o.dir,ax=a.x-o.x,az=a.z-o.z;
  const side=ax*x+az*z,change=(b.x-a.x)*x+(b.z-a.z)*z;
  if(!change) return false;
  const t=-side/change;
  if(t<0 || t>1) return false;
  const y=a.y+(b.y-a.y)*t-o.y;
  return y>=0 && y<=o.h && Math.abs((ax+(b.x-a.x)*t)*z-(az+(b.z-a.z)*t)*x)<=o.w/2;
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

export function inSand(p,o) {
  return Math.abs((p.ground||0)+p.height-o.y)<.85*metre &&
    Math.hypot(p.x-o.x,p.z-o.z)<=o.radius;
}
