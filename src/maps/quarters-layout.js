import {streets,ceilings,cover,paths} from './quarters-plan.js';

export const unit=1.82/1.7;
export const worldPoint=([u,v])=>[34-u,42-v];
const at=(a,b,c,d)=>[34-(a+c)/2,42-(b+d)/2,c-a,d-b];
const path=points=>points.map(worldPoint);
const point=([u,v])=>({x:34-u,z:42-v});

// Partition the orthogonal floor by every change of width. Using the
// complement for masonry leaves no sightline through adjacent shop lots.
function partition(rings,exterior=false) {
  const ys=[...new Set([...rings.flat().map(p=>p[1]),...(exterior?[0,84]:[])])].sort((a,b)=>a-b);
  const result=[];
  for(let j=1;j<ys.length;j++) {
    const v=ys[j-1],bottom=ys[j],cross=exterior?[0,68]:[];
    for(const ring of rings) for(let i=1;i<ring.length;i++) {
      const [x,y]=ring[i-1],z=ring[i][1];
      if(Math.min(y,z)<=v && Math.max(y,z)>v) cross.push(x);
    }
    cross.sort((a,b)=>a-b);
    for(let k=0;k<cross.length;k+=2) {
      const left=cross[k],right=cross[k+1];
      const prior=result.find(r=>r[0]===left && r[2]===right && r[3]===v);
      if(prior)prior[3]=bottom;
      else result.push([left,v,right,bottom]);
    }
  }
  return result;
}
export const paving=partition(streets);
export const marketHeight=u=>unit*(7.2-3*((u-56.75)/9.75)**2);
export const landing=.86,stairs=[[50.2,54.15],[57.8,61.75]];
export function quartersGround(x,z) {
  const u=34-x,v=42-z;
  if(u<50.2 || u>61.75 || v<13.76 || v>=17.62)return 0;
  if(v<=16)return landing;
  return stairs.some(([a,b])=>u>=a&&u<=b)?landing*(17.62-v)/1.62:0;
}

function covers() {
  const result=[];
  for(const [i,rings] of ceilings.entries()) for(const [a,b,c,d] of partition(rings)) {
    const add=(l,r,h,t=.25)=>result.push([...at(l,b,r,d),h+t,h]);
    if(i!==2) {add(a,c,(i===3?3.4:3.8)*unit);continue;}
    // B's arched roof is solid, including the translucent central strip.
    // The same slices supply the render mesh and utility colliders.
    if(a<47)add(a,Math.min(c,47),3.8*unit);
    for(let n=0;n<39;n++) {
      const l=Math.max(a,47+n*.5),r=Math.min(c,47.5+n*.5);
      if(r>l)add(l,r,marketHeight((l+r)/2),.39);
    }
  }
  // Rejoin neighbouring strips across door openings to keep the physical
  // query count independent of how many shopfronts the arcade has.
  const joined=[];
  for(const slab of result) {
    const [x,z,w,d,top]=slab;
    const old=joined.find(a=>x===a[0] && w===a[2] && top===a[4] && Math.abs(a[1]-a[3]/2-z-d/2)<1e-7);
    if(old) {old[1]-=d/2;old[3]+=d;}else joined.push(slab);
  }
  return joined;
}
function lanes(){
  const link=paths.flank.slice(1);
  const posts=[
    [8.8,26.1,8,33,8,30,5.2,27.3],
    [60,25.4,60.7,33,60.7,30,62.1,28.4],
    [26.9,26.1,27.4,33.2,27.1,30,28.4,28.3],
    [45.4,25.25,44.7,34,44.8,30,43.85,27.2],
    [40.5,24.7,39.8,34,40,30,38.9,27]
  ];
  const doors=posts.map(([u,v,w,y,e,f,c,d])=>[...worldPoint([w,y]),...worldPoint([e,f]),...worldPoint([u,v]),...worldPoint([c,d])]);
  const routes={
    A:path([[13,71],...paths.am.slice(0,-1)]),B:path([[54.7,71],...paths.bm.slice(0,-1)]),
    short:{A:path([[13,71],[13,65],...paths.linka,...paths.as.slice(6,-1)]),
      B:path([[54.7,71],[54.7,65],...paths.linkb.slice().reverse(),...paths.bs.slice(6,-1)])},
    mid:path([[33,71],...paths.bs.slice(0,5)]),
    links:{A:path(paths.as.slice(5,-1)),B:path(paths.bs.slice(5,-1))},
    rear:{
      A:path([...paths.bs.slice(5,9),...link,...paths.rot.slice(2,6).reverse(),[12.3,16.5]]),
      B:path([...paths.bs.slice(5,9),...link,...paths.rot.slice(6,8),[53.4,8.3],[53.4,19.8]])
    },
    posts:doors.map(([a,b,,,x,z])=>[x,z,a,b])
  };
  // Short opens out well before the plant zones. The initial sentries hold
  // the entrances, while rotating players cross to the courtyard ends.
  const supportPosts={
    2:[{x:12.5,z:22.7},{x:11.4,z:20.5}],
    3:[{x:-14,z:16.8},{x:-15.5,z:15.8}]
  };
  return {routes,doors,supportPosts};
}
export const spans=[[-13,-4],[4,10.5]];
// Trunk centres and crown offsets in world units. Every trunk starts in a
// pavement opening. Neighbouring trees at the viaduct share a branching crown.
export const streetTrees=[
  [-6.27,2.43, 1.78,.33,1.18],
  [9.38,3.48, -2.15,.72,1.06],
  [16.15,19.46, 1.9,1.46,1.05],
  [30.15,13.82, -3.52,.42,.88],
  [-30.21,8.04, 1.92,-.59,.83],
  [26.72,-13.54,-2.31,.54,1.03],
  [-23.64,-8.25, -1.32,1.42,.91],
  [4.47,-26.73, -1.85,-1.65,1.12],
  [-10.73,36.03, 1.88,-1.5,.96],
  [-4.7,-14.62, 1.82,.3,.86]
];
export function quartersLayout(){
  const walls=partition(streets,true).map(r=>[...at(...r),8.8,'wall']);
  cover.forEach(([a,b,c,d,tall],i)=>{
    const h=tall?2.62:[7,10,13,15,16,20,24,25].includes(i)?1.03:1.51;
    walls.push([...at(a,b,c,d),h,'perch',0,i]);
  });
  // Central face of the loading platform. The adjacent flights are nav floor.
  walls.push([...at(54.15,13.76,57.8,16),landing,'perch',0,'platform']);
  for(const [x,z,,,size] of streetTrees)walls.push([x,z,.36*size,.36*size,2.84,'tree']);
  const canopies=covers(),bridgeStart=canopies.length;
  for(const [left,right] of spans) {
    // Equal angles keep the collision steps small near the piers.
    const n=36,r=(right-left)/2,center=left+r;
    for(let i=0;i<n;i++){
      const a=i*Math.PI/n,b=(i+1)*Math.PI/n;
      const l=center-r*Math.cos(a),h=center-r*Math.cos(b);
      const bottom=2.85+3.03*Math.sin((a+b)*.5);
      canopies.push([(l+h)/2,8.48,h-l,1.05,6.8,bottom]);
    }
  }
  // A glazed end light across the market, above the loading steps.
  const overhangs=Array.from({length:18},(_,i)=>{
    const x=-13-(i+3.5)*.8125;
    return [x,27.53,.8125,.08,marketHeight(34-x)-.19,4.54];
  });
  function overhead(x,z) {
    let y=Infinity;
    for(const [cx,cz,w,d,,bottom] of canopies)
      if(Math.abs(x-cx)<=w/2+.1 && Math.abs(z-cz)<=d/2+.1)y=Math.min(y,bottom);
    return y;
  }
  const spawn=(x,z)=>[0,-1,1,-2,2].map(i=>worldPoint([x+i*1.37,z]));
  return {name:'Quarters',bounds:[34,42],outline:path(streets[0]),walls,ground:quartersGround,canopies,overhangs,bridgeStart,overhead,
    sites:[{name:'A',...point([11.5,21])},{name:'B',...point([56.5,23])}],
    attackSpawns:spawn(33.7,76.88),spawns:spawn(34,4.02),bomb:[0,-33.7],...lanes()};
}
