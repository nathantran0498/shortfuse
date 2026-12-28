import {metre,sand} from '../../effects/sand.js';

export const surge={range:20*metre,width:9*metre,delay:2,duration:4.25};
export const interference={radius:3.25*metre,height:2.75*metre,delay:.45,duration:4.5};

export function dashDirection(yaw,keys) {
  const down=k=>Number(!!keys?.has('Key'+k));
  const opposite=down('W')&&down('S') || down('A')&&down('D');
  const x=opposite?0:down('D')-down('A');
  const z=opposite?-1:down('S')-down('W')||(!x?-1:0);
  const length=Math.hypot(x,z);
  return {x:(x*Math.cos(yaw)+z*Math.sin(yaw))/length,z:(z*Math.cos(yaw)-x*Math.sin(yaw))/length};
}

export function startDash(p,yaw,keys) {
  const dir=dashDirection(yaw,keys);
  p.kit.dash={...dir,elapsed:0,remaining:7*metre*(p.kit.quicksand?sand.slowFactor:1),slot:p.motion?.slot};
  p.motion?.reset();
  const mount=p.model?.scene?.getObjectByName('WeaponMount');
  if(mount) mount.visible=false;
  p.showCase?.(false);
}

export function advanceDash(p,arena,dt) {
  const d=p.kit.dash;
  // The same collision and ledge rules as walking, even during long frames.
  d.elapsed+=dt;
  let travel=Math.min(d.remaining,dt*7*metre/.22);
  while(p.hp && travel>1e-7) {
    const step=Math.min(.09,travel),{x,z}=p;
    arena.move(p,step*d.x,step*d.z);
    if(Math.hypot(p.x-x,p.z-z)<step-.00001) {d.remaining=0;break;}
    d.remaining-=step;
    travel-=step;
  }
  if(!p.hp || d.remaining<=1e-7) endDash(p);
}

export function endDash(p) {
  const dash=p.kit?.dash;
  if(!dash) return;
  p.kit.dash=null;
  const mount=p.model?.scene?.getObjectByName('WeaponMount');
  if(mount) mount.visible=true;
  if(p.hp) p.motion?.equip(dash.slot,true);
}

export function inSurge(p,o) {
  const dx=p.x-o.x,dz=p.z-o.z;
  const along=dx*o.dir.x+dz*o.dir.z;
  return along>0 && along<=surge.range+1e-8 && Math.abs(dx*o.dir.z-dz*o.dir.x)<=surge.width/2+1e-8;
}

// Clip to the vertical slab, then find the closest point on the sight line
// within that interval. Both occupants and observers outside lose sight.
export function crossesStatic(a,b,o) {
  const dy=b.y-a.y,dx=b.x-a.x,dz=b.z-a.z;
  let lo=0,hi=1;
  if(Math.abs(dy)<1e-8) {
    if(a.y<o.y || a.y>o.y+interference.height) return false;
  } else {
    const base=(o.y-a.y)/dy,top=(o.y+interference.height-a.y)/dy;
    lo=Math.max(0,Math.min(base,top));
    hi=Math.min(1,Math.max(base,top));
    if(hi<lo) return false;
  }
  const x=a.x-o.x,z=a.z-o.z;
  const t=Math.max(lo,Math.min(hi,-(x*dx+z*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x+dx*t,z+dz*t)<=o.radius;
}
