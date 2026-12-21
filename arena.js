// The floor plan is stored in each map asset, in metres on the XZ plane.
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const radius = .33;

export const feet=p=>(p.ground||0)+p.height;
function buildArena({bounds,walls,spawns,attackSpawns,ground=()=>0,roof,overhead}) {
  function ceiling(x,z) {
    if(overhead) return overhead(x,z);
    return roof && Math.abs(x-roof[0])<roof[2]/2 && Math.abs(z-roof[1])<roof[3]/2?roof[5]:Infinity;
  }
  const boxes = walls.map(([x,z,w,d,h,kind,base=0]) => ({
    base,perch:kind==='perch',left:x-w/2, right:x+w/2, near:z-d/2, far:z+d/2, height:h
  }));

  const perches=boxes.filter(b=>b.perch);
  const touches=(b,x,z)=>x>=b.left-radius && x<=b.right+radius && z>=b.near-radius && z<=b.far+radius;
  const perchAt=(x,z)=>perches.find(b=>touches(b,x,z));

  // Dropped objectives and weapons must remain reachable without a movement skill.
  function dropPoint(p) {
    const b=perchAt(p.x,p.z);
    if(!b) return;
    const pad=radius+.29;
    const edges=[{x:b.left-pad,z:p.z},{x:b.right+pad,z:p.z},
      {x:p.x,z:b.near-pad},{x:p.x,z:b.far+pad}];
    return edges.sort((a,b)=>distance(p,a)-distance(p,b)).find(q=>clear(q.x,q.z));
  }

  // Quay's original three spawns fit between the two new outer slots.
  // Leave the GLB's metadata intact when rebuilding around temporary walls.
  if(attackSpawns?.length===3 && spawns.length===3) {
    const extend=points=>[...points,[6,points[0][1]],[-6,points[0][1]]];
    spawns=extend(spawns);
    attackSpawns=extend(attackSpawns);
  }
  // Buy barriers constrain players and tossed items. Defensive posts are all
  // on the spawn side of the line, so the same graph works during setup.
  let limits=null;
  function setGates(lines) {limits=lines;}
  function clear(x,z,y=-Infinity) {
    if(limits?.some(line=>Math.abs(z-line)<=radius)) return false;
    return Math.abs(x)<bounds[0]-radius && Math.abs(z)<bounds[1]-radius &&
      boxes.every(b=>!touches(b,x,z) || (b.perch && y>=b.height));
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
    // A bot can land on the stone during a fight. Rejoin the floor graph
    // at the rim, also when investigating a contact on top.
    const exit=dropPoint(a);
    if(exit) return exit;
    b=dropPoint(b)??b;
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
    const y=(p.ground||0)+(p.height||0);
    const before=perchAt(p.x,p.z);
    if(clear(p.x+dx,p.z,y) && (!overhead || y<=ceiling(p.x+dx,p.z)-1.88)) p.x+=dx;
    if(!limits?.some(line=>(p.z-line)*(p.z+dz-line)<=0) &&
       clear(p.x,p.z+dz,y) && !(y>ceiling(p.x,p.z+dz)-1.88)) p.z+=dz;
    const after=perchAt(p.x,p.z);
    p.ground=after?.height??ground(p.x,p.z);
    // Transfer the current world height, so entering a ledge never adds a
    // second jump and leaving it starts a fall instead of snapping to the floor.
    if(before!==after) p.height=Math.max(0,y-p.ground);
    if(roof || overhead) p.headroom=ceiling(p.x,p.z)-p.ground-1.88;
  }
  function spawn(team,slot) {
    if(team && attackSpawns) {const [x,z]=attackSpawns[slot];return {x,z};}
    const [x,z]=spawns[slot], side=team?-1:1;
    return {x:side*x,z:side*z};
  }
  return {ground,ceiling,boxes,clear,open,next,move,spawn,setGates,perchAt,dropPoint};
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
