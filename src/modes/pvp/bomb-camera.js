// The bomb is stationary, so sample the whole orbit just once. The clearance
// also covers the distance between adjacent rays and the camera near plane.
const turn=2*Math.PI, samples=144, radius=4.6;
function orbitRadii(arena,center) {
  const limits=new Float64Array(samples);
  for(let i=0;i<samples;i++) {
    const angle=i*turn/samples, dx=Math.sin(angle),dz=Math.cos(angle);
    const clear=r=>arena.open(center,{x:center.x+dx*r,z:center.z+dz*r},.24);
    let lo=0,hi=radius;
    if(clear(hi)) lo=hi;
    else while(hi-lo>.01) {
      const mid=(lo+hi)/2;
      if(clear(mid)) lo=mid;
      else hi=mid;
    }
    limits[i]=lo;
  }
  // Ease inward before a corner and outward after it, in either direction.
  for(const dir of [1,-1]) {
    for(let i=0;i<2*samples;i++) {
      const k=(2*samples+dir*i)%samples;
      limits[k]=Math.min(limits[k],limits[(k+samples-dir)%samples]+.16);
    }
  }
  return limits;
}

export function createBombCamera(arena,position) {
  const limits=orbitRadii(arena,position);
  let angle=limits.indexOf(Math.max(...limits))*turn/samples;
  let height=2.85,manual=0;
  return {
    turn(dx,dy) {
      if(!dx && !dy) return;
      angle-=dx*.004;
      height=Math.min(5,Math.max(1.45,height+dy*.009));
      manual=2;
    },
    update(camera,dt) {
      const auto=Math.max(0,dt-manual);
      manual=Math.max(0,manual-dt);
      angle=((angle+auto*turn/18)%turn+turn)%turn;
      const u=angle*samples/turn,i=Math.floor(u);
      const r=limits[i]+(limits[(i+1)%samples]-limits[i])*(u-i);
      const {x,z}=position,base=arena.ground?.(x,z)||0;
      camera.position.set(x+r*Math.sin(angle),base+height,z+r*Math.cos(angle));
      camera.lookAt(x,base+.14,z);
      camera.updateMatrixWorld();
    }
  };
}

// Roster order stays stable even as teammates die or switch sides.
export function spectateTarget(roster,viewer,current,step=0) {
  const eligible=p=>p!==viewer && p.team===viewer.team && p.hp>0;
  if(!step && current && eligible(current)) return current;
  const direction=step<0?-1:1;
  const start=roster.indexOf(current);
  for(let i=1;i<=roster.length;i++) {
    const p=roster[(start+i*direction+roster.length*2)%roster.length];
    if(eligible(p)) return p;
  }
  return null;
}
