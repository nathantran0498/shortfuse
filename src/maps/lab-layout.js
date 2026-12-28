import {metre} from '../effects/sand.js';

export const labHeight=7.6;
export const tank={x:19,z:21,r:3.15};
const w=28.25*metre,l=44.5*metre;

export const rails=[-28,-18,-6,1,11,26];
export const crossbars=Array.from({length:14},(_,i)=>-46+i*7);
export const fixtures=[];
for(let z=-42;z<=42;z+=7) for(const x of [-23,-16,-4,4,13,23]) {
  if(Math.hypot(x-19,z-21)>6 && Math.hypot(x+22,z-23)>5) fixtures.push([x,z]);
}

// Trim batches skip raycasts. Include the exposed faces of the ceiling,
// crossbars and light housings in the same world coordinates as the deck.
const overhangs=[
  [0,0,2*w,2*l,labHeight+.24,labHeight],
  ...crossbars.map(z=>[0,z,2*w,.4,labHeight,labHeight-.425]),
  ...rails.map(x=>[x,0,.58,2*l,7.56,7.14]),
  ...fixtures.map(([x,z])=>[x,z,1.12,3.9,7.15,6.89])
];

// The outer airlocks follow the rooms. +X is left from the attackers' end.
const sections=[
  [-39,-14,16],[-32,-20,24],[-24,-26,27],[-14,-28,w],
  [-6,-w,w],[4,-27.5,29],[10,-29,w],[26,-w,w],
  [31,-26,w],[36,-23,26],[41,-17,19],[l,-12,12]
];

export function labLayout() {
  const walls=[],west=[],east=[];
  const box=(x,z,width,depth,h=labHeight,kind='wall')=>walls.push([x,z,width,depth,h,kind]);
  const block=(x1,z1,x2,z2)=>box((x1+x2)/2,(z1+z2)/2,x2-x1,z2-z1);
  const perch=(x,z,width,depth,h)=>box(x,z,width,depth,h*metre,'perch');
  const rack=(x,z,width,depth)=>box(x,z,width,depth,3.65,'rack');
  const bench=(x,z,width,depth)=>box(x,z,width,depth,1.09,'bench');
  let from=-l;
  for(const [to,left,right] of sections) {
    west.push([left,from],[left,to]);east.push([right,from],[right,to]);
    for(const x of [left,right]) {
      const outside=Math.sign(x)*(w+.5);
      box((outside+x)/2,(from+to)/2,Math.abs(outside-x),to-from,labHeight,'edge');
    }
    from=to;
  }
  for(const z of [-l-.25,l+.25]) box(0,z,2*w+1,.5,labHeight,'edge');

  // Keep Mid isolated. Each pair of outer lanes shares one marked crossover.
  block(-9,-31,-7,10);
  block(8,-33,10,10);
  const canopies=[];
  for(const [x,from] of [[19,-29],[-17.5,-28]]) {
    block(x-1,from,x+1,-16);
    block(x-1,-12,x+1,10);
    canopies.push([x,-14,2,4,labHeight,3.5]);
  }
  function overhead(x,z) {
    for(const [cx,cz,width,depth,,bottom] of canopies)
      if(Math.abs(x-cx)<=width/2 && Math.abs(z-cz)<=depth/2) return bottom;
    return labHeight;
  }
  rack(-6,-35,5,2.5);bench(10,-38.5,4,1.8);
  rack(1,-30,7,2);
  perch(5.8,-25.8,2.6,2.5,2.55);

  // A Long: wide cryogenic freight bays with a return around the last freezer.
  block(20,-20,25.8,-17);
  block(24.1,-12,w,-9);
  block(20,-4,26,-1);
  bench(21.8,-6.1,3.6,1.9);
  block(23.9,3,29,5);
  block(20,8,24.7,10);
  rack(w-1.3,-13.9,2.6,1.9);
  // A Short: pass the sample counter and turn through a narrow clean room.
  block(10,-17,14.2,-14);
  block(13.6,-9,18,-6);
  block(10,0,14.5,2);
  block(14,7,18,10);
  perch(11.475,-2.45,2.95,2.7,2.58);

  // B Long: the outside loading dock widens into a staggered inspection loop.
  block(-28,-19,-22.5,-16);
  block(-25.8,-12,-18.5,-8);
  block(-27.5,-3,-22.3,.5);
  block(-24.3,5,-18.5,10);
  perch(-20.15,-5.75,3.3,2.8,2.64);
  rack(-24.65,-26,2.7,3.2);
  // B Short: decontamination booths, with the final door facing the labs.
  block(-13,-18,-9,-15);
  block(-16.5,-11,-12,-8);
  rack(-15.35,-5,2.3,2.8);
  block(-13.2,-1,-9,2.5);
  block(-16.5,7,-12.5,10);

  // Mid: both turns are structural, including above the boost crates.
  block(-7,-20,1,-17);
  block(-1,-12,8,-9);
  perch(-5.55,-6.8,2.9,3,2.55);
  block(-7,-3,1.5,0);
  bench(6,3.5,4,2);
  block(-1.5,7,1.5,31.5);
  block(8,10,10,23.7);block(8,28.8,10,30);
  block(1.5,11.5,4,14.5);
  block(-10,10,-7,19);block(-10,24,-7,30);
  rack(-2.7,16.5,2.4,3.8);
  rack(6.8,18.5,2.4,3.4);
  // A: circular containment vessel. Thin chords approximate the curved perimeter
  // for movement, vision and devices. Bullet rays hit the cylinder mesh itself.
  const {x,z,r}=tank;
  const slices=13;
  for(let i=0;i<slices;i++) {
    const dz=r*((i+.5)*2/slices-1);
    box(x,z+dz,2*Math.sqrt(r*r-dz*dz),2*r/slices,labHeight,'vessel');
  }
  perch(16.325,11.8,3.35,3.6,2.65);
  rack(w-1.4,14,2.8,4.5);
  bench(13.45,20,6.9,2);
  perch(26,27.6,3.5,3,2.54);
  block(9,30,15,32);block(21,30,w,32);
  // B: research tables around the suspended fragment and specimen lockers.
  rack(-21.4,12,4.8,2.6);
  bench(-26,17,2.5,5);
  box(-21.8,23,4.2,4.2,labHeight,'reactor');
  bench(-14,23,4.5,1.9);
  rack(-11.7,16,3.4,2.6);
  perch(-25.9,21.25,2.6,3.5,2.62);
  perch(-12.4,27.3,3.2,3.4,2.57);
  block(-26,28,-19,31);block(-14,29,-7,31);
  // Entrance hall, two security desks and an offset circulation spine.
  block(-6,35,3.5,37.4);
  bench(12.7,35,5,2);
  rack(-12,39,4,2.2);
  const routes={
    // These centrelines are shared by floor markings and bot missions.
    A:[[12,-35],[18,-32],[22.5,-30],[22.5,-25],[26.9,-22],[28,-21],[28,-16.7],[26.6,-15.8],[22,-13.5],[22,-8.4],[24.6,-7.9],[27.7,-5.4],[27.7,.25],[22,2.25],[22,6.3],[26.5,7],[26.5,13],[25.6,17]],
    B:[[-10,-37],[-16,-32],[-21,-30],[-21,-25],[-20.5,-20],[-20.5,-15],[-26.8,-13.2],[-28,-12.5],[-28,-7.3],[-22.6,-4.1],[-22.35,-3.7],[-20.3,-3.7],[-20.3,1.3],[-26.5,3.7],[-26.5,11],[-26.5,13.85],[-23,13.95],[-21,15.3]],
    short:{
      A:[[12,-35],[14,-32],[14,-24],[15.4,-19],[15.4,-13],[12.6,-10.4],[12.6,-5.4],[15.4,-3],[15.4,3],[13,5.8],[12,13],[13.3,15.5],[22.8,15.5],[24.5,17]],
      B:[[-10,-37],[-12,-33],[-12,-24],[-14.9,-20],[-14.9,-14.5],[-11,-12.5],[-11,-5.7],[-13.6,-3.2],[-14.8,-2.4],[-14.8,3.4],[-10.8,6],[-10.8,12.6],[-14.3,13.7],[-16,14]]
    },
    crossovers:{
      A:[[22,-13.5],[20.5,-14],[17.5,-14],[15.4,-13]],
      B:[[-20.5,-15],[-19,-14],[-16,-14],[-14.9,-14.5]]
    },
    mid:[[5.8,-32],[5.8,-29],[3.4,-28],[3.4,-16],[-2.7,-13.6],[-2.7,-8],[-1.4,-6.7],[3.3,-4.4],[3.3,1.5],[2.4,5]],
    links:{A:[[5.9,9],[5.9,15.1],[3.7,16.3],[3.7,23],[6.4,26.1],[14.3,26.1],[21.5,25],[24,23]],
      B:[[-5,5],[-5.7,12],[-5.7,21],[-16,21],[-17,20]]},
    rear:{A:[[5.9,9],[5.9,15.1],[3.7,16.3],[3.7,23],[4,33.5],[18,33.5],[18,26]],B:[[-5,5],[-5.6,12],[-5.6,23],[-4,33],[-16.5,33],[-16.5,25]]},
    posts:[[26,13,26.5,7],[-26.6,13,-26.5,5],[12,13,12,6],[-11,12.8,-10.8,6],[4.7,12.6,4.7,5]],
    innerPosts:[[12,25.7,5,25.7],[-12,20.8,-6,20.8]]
  };
  return {name:'Lab',bounds:[w,l],outline:[...west,...east.reverse()],walls,routes,
    ground:()=>0,canopies,overhangs,overhead,
    sites:[{name:'A',x:25.6,z:20},{name:'B',x:-18,z:17}],
    bomb:[0,-39.5],spawns:[0,3,-3,6,-6].map(x=>[x,43.5]),
    attackSpawns:[0,3,-3,6,-6].map(x=>[x,-44])};
}
