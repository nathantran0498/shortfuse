import {metre} from './sand.js';

export const labHeight=7.6;
export const tank={x:19,z:21,r:3.15};
const w=28.25*metre,l=44.5*metre;

// The outer airlocks follow the rooms. +X is left from the attackers' end.
const sections=[
  [-39,-14,16],[-32,-20,24],[-24,-24,27],[-14,-24,w],
  [-6,-27,w],[4,-23,28],[10,-25,w],[26,-w,w],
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

  // Wide freight concourse, luggage inspection and the three exit gates.
  block(-12,-30,-7,9);
  block(8,-33,15,10);
  rack(-6,-35,5,2.5);bench(9,-37,4,1.8);
  box(1,-30,7,2,3.5,'rack');
  perch(5.8,-25.8,2.6,2.5,2.55);
  // Long A winds around a cryogenic store. The transfer lock breaks the long sightline.
  block(15,-22,22,-18);
  rack(26,-11.5,8,3.6);
  perch(16.7,-7.4,3.4,3,2.58);
  block(15,-2,22,2);
  block(26,6,w,10);
  block(14,7,20,10);
  rack(24.5,-29,5,3);
  // Short B is a tighter passage through two staggered decontamination bays.
  rack(-22,-22,4,4.2);
  block(-17,-14,-12,-10);
  perch(-24,-9.5,3,3.1,2.64);
  block(-23,-4,-18,0);
  rack(-13.65,3.5,3.3,3.5);
  block(-25,7,-20,10);block(-15,7,-7,10);
  // Mid relay hall. The fork is divided all the way to the rear circulation corridor.
  block(-7,-20,.6,-16.8);
  rack(5.4,-10,5.2,3.3);
  perch(-4.6,-7,3,3,2.55);
  block(-7,-1.5,-.6,1.5);
  bench(6,3.5,4,2);
  block(-1.5,7,1.5,31.5);
  block(8,10,10,13);block(8,18,10,29);
  block(-10,10,-7,19);block(-10,24,-7,30);
  rack(-2.7,16.5,2.4,3.8);
  rack(6.8,24,2.4,3.4);
  // A: circular containment vessel. Thin chords approximate the curved perimeter
  // for movement, vision and devices. Bullet rays hit the cylinder mesh itself.
  const {x,z,r}=tank;
  const slices=13;
  for(let i=0;i<slices;i++) {
    const dz=r*((i+.5)*2/slices-1);
    box(x,z+dz,2*Math.sqrt(r*r-dz*dz),2*r/slices,labHeight,'vessel');
  }
  perch(12.4,12.65,3.1,3,2.65);
  rack(28.8,14,2.8,4.5);
  bench(12.6,23,5.2,2);
  perch(26,27.6,3.5,3,2.54);
  block(9,30,15,32);block(21,30,w,32);
  // B: research tables around the suspended fragment and specimen lockers.
  rack(-25.5,12.2,5,2.6);
  bench(-26,17,2.5,5);
  box(-21.8,23,4.2,4.2,labHeight,'reactor');
  bench(-14,23,4.5,1.9);
  rack(-11.8,15,3.6,3);
  perch(-25.9,21.4,2.6,3.5,2.62);
  perch(-12.4,27,3.2,3.4,2.57);
  block(-26,28,-19,31);block(-14,29,-7,31);
  // Entrance hall, two security desks and an offset circulation spine.
  block(-6,35,3.5,37.4);
  bench(12.7,35,5,2);
  rack(-12,39,4,2.2);
  const routes={
    A:[[12,-35],[18,-31],[19,-25],[24.8,-24],[24.8,-15],[19,-14],[19,-4],[24,-4],[23,6],[23,13]],
    B:[[-12,-33],[-16,-29],[-16,-17],[-20,-16],[-20,-7],[-15,-6],[-15,-2],[-17.6,3],[-17.6,12]],
    mid:[[5.8,-31],[3.6,-22],[3.6,-14],[0,-13],[0,-4],[2,-2],[2.4,5]],
    links:{A:[[5,9],[5,15.5],[14,15.5],[23.5,15.5]],B:[[-5,5],[-5.7,12],[-5.7,21.4],[-17,21.4]]},
    rear:{A:[[5.2,9],[4,20],[4,33.5],[18,33.5],[18,26]],B:[[-5,5],[-5.6,12],[-5.6,23],[-4,33],[-16.5,33],[-16.5,25]]},
    posts:[[23,13,23,6],[-17.6,13,-17.6,6],[12,15.7,5,15.7],[-12,20.8,-6,20.8],[4.7,12.6,4.7,5]]
  };
  return {name:'Lab',bounds:[w,l],outline:[...west,...east.reverse()],walls,routes,
    ground:()=>0,overhead:()=>labHeight,
    sites:[{name:'A',x:25.6,z:20},{name:'B',x:-18,z:17}],
    bomb:[0,-39.5],spawns:[0,3,-3,6,-6].map(x=>[x,43.5]),
    attackSpawns:[0,3,-3,6,-6].map(x=>[x,-44])};
}
