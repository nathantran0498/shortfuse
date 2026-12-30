// The same convex pieces drive the warning, liquid, damage and minimap.
// A pool can flow round the end of cover but not through a sealed partition.
const eps=1e-7;
const circle=Array.from({length:144},(_,i)=>{
  const angle=i*Math.PI/72;
  return {x:Math.cos(angle),z:Math.sin(angle)};
});
export const disc=(x,z,r)=>circle.map(p=>({x:x+p.x*r,z:z+p.z*r}));
const cross=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);

export function contains(poly,p){
  let a=poly.at(-1);
  for(const b of poly){
    if(cross(a,b,p)<-eps)return false;
    a=b;
  }
  return true;
}

// Keep the positive side. During subtraction each outside slice is already
// clear of this particular box and must not be cut by its remaining planes.
export function clip(poly,plane,outside){
  const inside=[],other=[];
  let a=poly.at(-1),da=plane(a);
  for(const b of poly){
    const db=plane(b);
    if((da>eps&&db< -eps)||(da< -eps&&db>eps)){
      const t=da/(da-db),p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
      inside.push(p);other.push(p);
    }
    if(db>=-eps)inside.push(b);
    if(db<=eps)other.push(b);
    a=b;da=db;
  }
  if(outside&&other.length>=3)outside.push(other);
  return inside.length>=3?inside:[];
}

function rectangle(x,z,w,d,c=1,s=0){
  const u=p=>(p.x-x)*c-(p.z-z)*s,v=p=>(p.x-x)*s+(p.z-z)*c;
  return [p=>w+u(p),p=>w-u(p),p=>d+v(p),p=>d-v(p)];
}
function top(box){
  const {min,max}=box.panel?.local||box;
  const m=box.panel?.matrix.elements;
  return rectangle(m?m[12]:(min.x+max.x)/2,m?m[14]:(min.z+max.z)/2,
    (max.x-min.x)/2,(max.z-min.z)/2,m?.[0],m?.[8]);
}

// Shared vertices alone are not a passage. Require an overlapping edge,
// including when a later cut subdivides one side of an earlier edge.
function connected(left,right){
  let a=left.at(-1);
  for(const b of left){
    const axis=Math.abs(a.x-b.x)>Math.abs(a.z-b.z)?'x':'z';
    const lo=Math.min(a[axis],b[axis]),hi=Math.max(a[axis],b[axis]);
    let c=right.at(-1);
    for(const d of right){
      if(Math.min(hi,Math.max(c[axis],d[axis]))-Math.max(lo,Math.min(c[axis],d[axis]))>eps&&
        Math.abs(cross(a,b,c))<eps&&Math.abs(cross(a,b,d))<eps)return true;
      c=d;
    }
    a=b;
  }
  return false;
}

function footprint(arena,pool,y){
  const {x,z,r,support}=pool;
  let floor=disc(x,z,r);
  const bounds=arena.bounds?rectangle(0,0,...arena.bounds):[];
  if(support)bounds.push(...top(support));
  for(const plane of bounds){
    floor=clip(floor,plane);
    if(!floor.length)return [];
  }
  let pieces=[floor];
  for(const b of arena.boxes){
    if(b.base>y+.035||b.height<=y+.035)continue;
    const {left,right,near,far,frame}=b;
    const planes=rectangle((left+right)/2,(near+far)/2,(right-left)/2,(far-near)/2,frame?.c,frame?.s);
    if(planes.some(plane=>plane(pool)<=-r))continue;
    const next=[];
    for(let part of pieces){
      for(const plane of planes){
        part=clip(part,plane,next);
        if(!part.length)break;
      }
    }
    pieces=next;
  }
  const seed=pieces.find(part=>contains(part,pool));
  if(!seed)return [];
  const wet=[seed];
  for(const part of wet){
    for(const other of pieces)if(!wet.includes(other)&&connected(part,other))wet.push(other);
  }
  return wet;
}

const cache=new WeakMap();
export function acidFootprint(arena,pool){
  const {x,z,r,support}=pool,y=pool.y??arena.ground(x,z);
  const prev=cache.get(pool);
  if(prev&&prev.boxes===arena.boxes&&prev.x===x&&prev.z===z&&prev.y===y&&prev.r===r&&prev.support===support)
    return prev.pieces;
  const pieces=footprint(arena,pool,y);
  cache.set(pool,{x,z,y,r,support,boxes:arena.boxes,pieces});
  return pieces;
}
