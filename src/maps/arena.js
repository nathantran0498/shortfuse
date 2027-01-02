// The floor plan is stored in each map asset, in metres on the XZ plane.
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const radius = .33;

export const feet=p=>(p.ground||0)+p.height;
function buildArena({bounds,walls,spawns,attackSpawns,baseLine,patrol,ground=()=>0,roof,overhead},roster=[],baseGraph={}) {
  const inBase=p=>!!baseLine && (p.team?-p.z:p.z)>=baseLine;
  // A spawn places the agent inside. After crossing out, even a partial step
  // through the barrier must keep moving out until the whole body is clear.
  function respectsBase(p,z) {
    if(!baseLine) return true;
    const team=p.team??p.owner?.team;
    if(team===undefined)return true;
    const sign=team?-1:1,home=p.z*sign,to=z*sign;
    return to>=-baseLine+radius && (home>=baseLine || to<=Math.max(baseLine-radius,home));
  }
  function ceiling(x,z) {
    if(overhead) return overhead(x,z);
    return roof && Math.abs(x-roof[0])<roof[2]/2 && Math.abs(z-roof[1])<roof[3]/2?roof[5]:Infinity;
  }
  const boxes = walls.map(([x,z,w,d,h,kind,base=0,yaw]) => ({
    frame:kind==='fortification' && yaw ? {x,z,c:Math.cos(yaw),s:Math.sin(yaw)} : null,
    base,perch:kind==='perch',left:x-w/2, right:x+w/2, near:z-d/2, far:z+d/2, height:h
  }));

  const perches=boxes.filter(b=>b.perch);
  // Test movement and sight in a panel's unrotated frame. Its navigation
  // corners are mapped back to the world before connecting the graph.
  function touches(b,x,z) {
    const f=b.frame;
    if(f) {
      const dx=x-f.x,dz=z-f.z;
      x=f.x+dx*f.c-dz*f.s;
      z=f.z+dx*f.s+dz*f.c;
    }
    return x>=b.left-radius && x<=b.right+radius && z>=b.near-radius && z<=b.far+radius;
  }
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
  function open(a,b,pad=0,fromY,toY) {
    return clearSegment(boxes,a,b,pad,fromY,toY);
  }
  function clearSegment(obstacles,a,b,pad,fromY,toY) {
    const vx=b.x-a.x,vz=b.z-a.z;
    const left=Math.min(a.x,b.x)-pad,right=Math.max(a.x,b.x)+pad;
    const near=Math.min(a.z,b.z)-pad,far=Math.max(a.z,b.z)+pad;
    for(const wall of obstacles) {
      if(!wall.frame && (wall.left>right || wall.right<left || wall.near>far || wall.far<near)) continue;
      let start=0,end=1,x=a.x,z=a.z,dx=vx,dz=vz;
      const f=wall.frame;
      if(f) {
        x=f.x+(a.x-f.x)*f.c-(a.z-f.z)*f.s;
        z=f.z+(a.x-f.x)*f.s+(a.z-f.z)*f.c;
        dx=vx*f.c-vz*f.s;
        dz=vx*f.s+vz*f.c;
      }
      if(dx===0) {
        if(x<wall.left-pad || x>wall.right+pad) continue;
      } else {
        const t1=(wall.left-pad-x)/dx, t2=(wall.right+pad-x)/dx;
        start=Math.max(start, Math.min(t1,t2));
        end=Math.min(end, Math.max(t1,t2));
        if(start>end) continue;
      }
      if(dz===0) {
        if(z<wall.near-pad || z>wall.far+pad) continue;
      } else {
        const t1=(wall.near-pad-z)/dz, t2=(wall.far+pad-z)/dz;
        start=Math.max(start, Math.min(t1,t2));
        end=Math.min(end, Math.max(t1,t2));
      }
      if(start>end) continue;
      // Cover tests include elevation. Ordinary navigation stays on the floor plan.
      if(fromY!==undefined) {
        const entry=fromY+(toY-fromY)*start,exit=fromY+(toY-fromY)*end;
        if(Math.min(entry,exit)>wall.height || Math.max(entry,exit)<wall.base) continue;
      }
      return false;
    }
    return true;
  }

  // Only new panels can invalidate an existing line between two static
  // corners. Reuse the original edges for both physics and team knowledge.
  const extra=boxes.slice(baseGraph.wallCount??0);
  const nodes=baseGraph.nodes?.filter(q=>!extra.some(b=>touches(b,q.x,q.z)))??[];
  for(const b of extra) {
    for(const x of [b.left-.47,b.right+.47])
      for(const z of [b.near-.47,b.far+.47]) {
        const f=b.frame;
        const node=f?{x:f.x+(x-f.x)*f.c+(z-f.z)*f.s,z:f.z-(x-f.x)*f.s+(z-f.z)*f.c}:{x,z};
        if(clear(node.x,node.z)) nodes.push(node);
      }
  }
  function graph(nodes,source,panels) {
    const edges=nodes.map(()=>[]);
    const index=new Map(nodes.map((node,i)=>[node,i]));
    function link(i,j,cost){
      edges[i].push({to:j,cost});
      edges[j].push({to:i,cost});
    }
    for(let i=0;i<nodes.length;i++){
      const a=nodes[i],prior=source.index?.get(a);
      if(prior!==undefined){
        for(const edge of source.edges[prior]){
          const j=index.get(source.nodes[edge.to]);
          if(j!==undefined && j<i && (!panels || clearSegment(panels,a,nodes[j],radius)))
            link(i,j,edge.cost);
        }
      }else{
        for(let j=0;j<i;j++)if(open(a,nodes[j],radius))link(i,j,distance(a,nodes[j]));
      }
    }
    return {nodes,index,edges,approaches:new Map()};
  }
  const full=graph(nodes,baseGraph,extra),regions=new Map();
  if(!baseGraph.nodes)Object.assign(baseGraph,{nodes,index:full.index,edges:full.edges,wallCount:boxes.length});
  // A shortest path between two legal buy positions can leave spawn and
  // re-enter it. Restrict every intermediate corner, not just the last step.
  function region(a,b) {
    // Geometry queries between map points have no team. Only actors need
    // directional access checks, both on the goal and on intermediate turns.
    if(!respectsBase(a,b.z)) return;
    if(baseLine && (a.team??a.owner?.team)!==undefined && Math.abs(a.z)<baseLine) {
      if(!regions.has('field')) regions.set('field',graph(nodes.filter(q=>Math.abs(q.z)<=baseLine-radius),full));
      return regions.get('field');
    }
    if(!limits) return full;
    let low=-Infinity,high=Infinity;
    for(const gate of limits) {
      if(a.z<gate) high=Math.min(high,gate-radius);
      else low=Math.max(low,gate+radius);
    }
    if(b.z<=low || b.z>=high) return;
    const key=low+','+high;
    if(!regions.has(key)) regions.set(key,graph(nodes.filter(q=>q.z>low && q.z<high),full));
    return regions.get(key);
  }

  // Run Dijkstra backwards from a requested goal. All actors heading
  // there share the result. Avoid an all-pairs rebuild on a wall change.
  function approach({nodes,edges,approaches},goal){
    const key=goal.x+','+goal.z;
    if(approaches.has(key))return approaches.get(key);
    const costs=new Float64Array(nodes.length),hops=new Uint32Array(nodes.length);
    const visited=new Uint8Array(nodes.length);
    for(let i=0;i<nodes.length;i++){
      costs[i]=open(nodes[i],goal,radius)?distance(nodes[i],goal):Infinity;
      hops[i]=i;
    }
    while(true){
      let best=Infinity,next=-1;
      for(let i=0;i<nodes.length;i++)if(!visited[i] && costs[i]<best){
        best=costs[i];next=i;
      }
      if(next<0)break;
      visited[next]=1;
      for(const {to,cost} of edges[next])if(best+cost<costs[to]){
        costs[to]=best+cost;hops[to]=next;
      }
    }
    if(approaches.size>=128)approaches.delete(approaches.keys().next().value);
    const route={costs,hops};
    approaches.set(key,route);
    return route;
  }
  function next(a,b) {
    // A bot can land on the stone during a fight. Rejoin the floor graph
    // at the rim, also when investigating a contact on top.
    const exit=dropPoint(a);
    if(exit) return exit;
    b=dropPoint(b)??b;
    const paths=region(a,b);
    if(!paths) return;
    if(open(a,b,radius)) return b;
    const {nodes}=paths,{costs,hops}=approach(paths,b);
    let best=Infinity,goal;
    for(let i=0;i<nodes.length;i++){
      const n=nodes[i],first=distance(a,n),cost=first+costs[i];
      if(cost>=best || !open(a,n,radius))continue;
      best=cost;
      goal=first<.06 ? nodes[hops[i]] : n;
    }
    return goal;
  }
  // Live bodies block travel, not line of sight, projectiles or the route graph.
  const diameter=2*radius;
  function blocker(p,x,z,y) {
    for(const q of roster) {
      if(q===p || !q.hp || q.kit?.pulling) continue;
      const dx=x-q.x,dz=z-q.z;
      if(dx*dx+dz*dz>=diameter*diameter-1e-9) continue;
      const bottom=(q.ground||0)+(q.height||0);
      if(y<bottom+1.82-.44*(q.duck||0) && bottom<y+1.82-.44*(p.duck||0)) return q;
    }
  }
  // Respawns, landings and returns to an anchor may start inside another body.
  // Find a free point on this side of walls and gates without pushing the other actor.
  function separate(p) {
    if(!p.hp || p.kit?.cocoon || p.kit?.pulling) return;
    const y=(p.ground||0)+(p.height||0),q=blocker(p,p.x,p.z,y);
    if(!q) return;
    const angle=Math.atan2(p.z-q.z,p.x-q.x);
    const gap=diameter-distance(p,q);
    for(let r=gap;r<=diameter*3;r+=radius/2) for(let i=0;i<16;i++) {
      const a=angle+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/8;
      const x=p.x+r*Math.cos(a),z=p.z+r*Math.sin(a);
      if(!respectsBase(p,z) || !clear(x,z,y) || blocker(p,x,z,y) || !open(p,{x,z}) ||
          limits?.some(line=>(p.z-line)*(z-line)<=0) || y>ceiling(x,z)-1.88) continue;
      moveTerrain(p,x-p.x,z-p.z);
      return;
    }
  }
  function move(p,dx,dz) {
    if(p.kit?.cocoon) return;
    if(!roster.includes(p) || !p.hp) return moveTerrain(p,dx,dz);
    // Short steps also cover dashes and knockback. Project contact onto the
    // outside of the blocking circle so oblique movement slides past it.
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.16));
    dx/=steps;dz/=steps;
    for(let i=0;i<steps;i++) {
      const x=p.x,z=p.z,height=p.height,groundY=p.ground,y=(groundY||0)+(height||0);
      let nx=x+dx,nz=z+dz;
      const q=blocker(p,nx,nz,y);
      if(q) {
        const d=Math.hypot(nx-q.x,nz-q.z);
        if(d<1e-8) break;
        nx=q.x+(nx-q.x)*diameter/d;
        nz=q.z+(nz-q.z)*diameter/d;
      }
      for(const field of p.kit?.bindings||[]) {
        const d=Math.hypot(nx-field.x,nz-field.z);
        if(d>field.radius) {
          nx=field.x+(nx-field.x)*field.radius/d;
          nz=field.z+(nz-field.z)*field.radius/d;
        }
      }
      moveTerrain(p,nx-x,nz-z);
      if(blocker(p,p.x,p.z,(p.ground||0)+(p.height||0))) {
        // The wall may have rejected one axis of the slide.
        p.x=x;p.z=z;p.height=height;p.ground=groundY;
        if(roof || overhead) p.headroom=ceiling(x,z)-(groundY||0)-1.88;
        break;
      }
    }
  }
  function moveTerrain(p,dx,dz) {
    const y=(p.ground||0)+(p.height||0);
    const before=perchAt(p.x,p.z);
    if(clear(p.x+dx,p.z,y) && (!overhead || y<=ceiling(p.x+dx,p.z)-1.88)) p.x+=dx;
    if(respectsBase(p,p.z+dz) && !limits?.some(line=>(p.z-line)*(p.z+dz-line)<=0) &&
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
  return {bounds,ground,ceiling,boxes,clear,open,next,move,separate,spawn,inBase,respectsBase,patrol,setGates,perchAt,dropPoint};
}

// Rebuild the visibility graph only when a temporary wall appears or falls.
// Keep the public object stable for bots, the bomb, camera and dropped items.
export function createArena(layout,roster=[]) {
  let gates=null;
  const baseGraph={},base=buildArena(layout,roster,baseGraph);
  const arena={...base};
  function use(graph) {
    graph.setGates(gates);
    Object.assign(arena,graph,{setGates(lines){gates=lines;graph.setGates(lines);}});
  }
  // Physics always has every wall. Route planning receives a subset identified
  // by the team, sharing the original graph until a panel is actually observed.
  let panels=[];
  const paths=new Map();
  arena.knownMap=known=>{
    if(!known.length) return base;
    if(known.length===panels.length) return arena;
    const key=known.join(',');
    if(!paths.has(key)) paths.set(key,buildArena({...layout,walls:layout.walls.concat(known.map(i=>panels[i]))},[],baseGraph));
    return paths.get(key);
  };
  arena.setWalls=extra=>{
    panels=extra;paths.clear();
    use(extra.length?buildArena({...layout,walls:layout.walls.concat(extra)},roster,baseGraph):base);
  };
  use(base);
  return arena;
}
