// The floor plan is stored in each map asset, in metres on the XZ plane.
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const radius = .33;

function buildArena({bounds, walls, spawns, attackSpawns}) {
  const boxes = walls.map(([x,z,w,d,h]) => ({
    left:x-w/2, right:x+w/2, near:z-d/2, far:z+d/2, height:h
  }));

  // Temporary barriers constrain movement, camera and tossed items. They are
  // removed before pathfinding resumes, so the static graph stays reusable.
  let limits=null;
  function setGates(lines) {limits=lines;}
  function clear(x,z) {
    if(limits?.some(line=>Math.abs(z-line)<=radius)) return false;
    return Math.abs(x)<bounds[0]-radius && Math.abs(z)<bounds[1]-radius &&
      boxes.every(b => x<b.left-radius || x>b.right+radius || z<b.near-radius || z>b.far+radius);
  }

  // Clip a segment to each obstacle. Expand the boxes for walking, but not aiming.
  function open(a,b,pad=0) {
    const dx=b.x-a.x, dz=b.z-a.z;
    for(const wall of boxes) {
      let start=0, end=1;
      if(dx===0) {
        if(a.x<wall.left-pad || a.x>wall.right+pad) continue;
      } else {
        const t1=(wall.left-pad-a.x)/dx, t2=(wall.right+pad-a.x)/dx;
        start=Math.max(start, Math.min(t1,t2));
        end=Math.min(end, Math.max(t1,t2));
        if(start>end) continue;
      }
      if(dz===0) {
        if(a.z<wall.near-pad || a.z>wall.far+pad) continue;
      } else {
        const t1=(wall.near-pad-a.z)/dz, t2=(wall.far+pad-a.z)/dz;
        start=Math.max(start, Math.min(t1,t2));
        end=Math.min(end, Math.max(t1,t2));
      }
      if(start<=end) return false;
    }
    return true;
  }

  // Visibility graph. Cache the cost and first hop between all pairs of corners.
  const nodes=[];
  for(const b of boxes) {
    for(const x of [b.left-.47,b.right+.47])
      for(const z of [b.near-.47,b.far+.47]) if(clear(x,z)) nodes.push({x,z});
  }
  const costs=nodes.map(a=>nodes.map(b=>open(a,b,radius)?distance(a,b):Infinity));
  const hops=nodes.map(()=>nodes.map((_,i)=>i));
  for(let k=0;k<nodes.length;k++) for(let i=0;i<nodes.length;i++) for(let j=0;j<nodes.length;j++) {
    const cost=costs[i][k]+costs[k][j];
    if(cost<costs[i][j]) {
      costs[i][j]=cost;
      hops[i][j]=hops[i][k];
    }
  }

  function next(a,b) {
    if(open(a,b,radius)) return b;
    const ends=nodes.map(n=>open(n,b,radius)?distance(n,b):Infinity);
    let best=Infinity, goal;
    nodes.forEach((n,i)=>{
      if(!open(a,n,radius)) return;
      const first=distance(a,n);
      ends.forEach((end,j)=>{
        const cost=first+costs[i][j]+end;
        if(cost<best) {
          best=cost;
          goal=first<.06 ? nodes[hops[i][j]] : n;
        }
      });
    });
    return goal;
  }
  function move(p,dx,dz) {
    if(clear(p.x+dx,p.z)) p.x+=dx;
    if(limits?.some(line=>(p.z-line)*(p.z+dz-line)<=0)) return;
    if(clear(p.x,p.z+dz)) p.z+=dz;
  }
  function spawn(team,slot) {
    if(team && attackSpawns) {const [x,z]=attackSpawns[slot];return {x,z};}
    const [x,z]=spawns[slot], side=team?-1:1;
    return {x:side*x,z:side*z};
  }
  return {boxes,clear,open,next,move,spawn,setGates};
}

// Rebuild the visibility graph only when a temporary wall appears or falls.
// Keep the public object stable for bots, the bomb, camera and dropped items.
export function createArena(layout) {
  let gates=null;
  const base=buildArena(layout);
  const arena={...base};
  function use(graph) {
    graph.setGates(gates);
    Object.assign(arena,graph,{setGates(lines){gates=lines;graph.setGates(lines);}});
  }
  arena.setWalls=extra=>use(extra.length?buildArena({...layout,walls:layout.walls.concat(extra)}):base);
  use(base);
  return arena;
}
