import {metre} from '../effects/sand.js';

// Coordinates use the same scale as Quay. Positive z leads to the defenders.
export const bridge={left:1,right:8,levels:[[-20,0],[-12,3.2],[-3,3.2],[5,0]]};
export function templeGround(x,z) {
  if(x<bridge.left || x>bridge.right) return 0;
  return Math.max(0,Math.min(3.2,(z+20)*.4,(5-z)*.4));
}
// The bridge is piecewise linear, so a sightline above the floor at the
// two crests stays above the ramps all the way to either end.
export function bridgeOccludes(a,b) {
  if(a.z===b.z) return false;
  for(const [z,y] of bridge.levels) {
    if(!y) continue;
    const t=(z-a.z)/(b.z-a.z);
    if(t<=0 || t>=1) continue;
    const x=a.x+t*(b.x-a.x);
    if(x>=bridge.left && x<=bridge.right && a.y+t*(b.y-a.y)<y) return true;
  }
  return false;
}
export const tunnelRoof=[-4.5,-7.5,7.4,25,3.6,3.14];
// Keep the entire base of each scenic peak outside the playable rectangle.
export function peakDistance(angle,radius,base,bounds) {
  const across=(bounds[0]+base+1)/Math.abs(Math.cos(angle));
  const along=(bounds[1]+base+1)/Math.abs(Math.sin(angle));
  return Math.max(radius,Math.min(across,along));
}

// Each row gives the end of a terrace and its west/east limits. The same
// steps generate the playable outline and the solid stone retaining walls.
const terraces=[
  [-40.6,-11,10],[-38.5,-18,20],[-33,-25,23],[-28,-29,28],
  [-21,-26,31],[-13,-31,29],[-6,-28,25],[2,-26,31],
  [10,-29,29],[15,-25,31],[24,-29,30],[29,-27,26],
  [33,-22,29],[36,-24,22],[39,-19,18],[43,-10,12]
];
export const galleryRoof=[4.5,-7.5,7.4,25,7.44,6.88];
const canopies=[tunnelRoof,galleryRoof];
export const portals=[
  [4.5,-20,7,6.89],[-4.5,-20,7,3.16],[4.5,5,7,6.89],[-4.5,5,7,3.16],
  [21.5,8,6.1,5.8],[20.5,-29,11,4.5],[-16.55,9.6,4.9,5.6],[-20.2,-26.2,7.6,5.6]
];
export const galleryBeams=[-20,-16,-12,-8,-4,0,4.9],tunnelBeams=[-19,-15,-11,-7,-3,1,5];
const overhangs=portals.flatMap(([x,z,w,h])=>[
  [x,z,w+1,.82,h+.5,h],[x,z,w+1.5,1.15,h+.715,h+.51]
]);
// The glazed hips are wider than the lintel. Two finite slabs catch throws
// from either side, leaving the playable opening below the stone beam intact.
for(const [x,z,w,h] of portals) if(Math.abs(x)>10)
  overhangs.push([x,z,w+1.55,1.76,h+.91,h+.585],[x,z,w+.95,.94,h+1.43,h+.91]);
overhangs.push([21,23.6,8.78,4.55,10.04,9.375],[21,23.6,7.2,2.55,11.1,10.04]);
for(const z of galleryBeams) overhangs.push([4.5,z,7.15,.36,galleryRoof[5]+.02,galleryRoof[5]-.04]);
for(const z of tunnelBeams) overhangs.push([-4.5,z,7.2,.52,3.15,3.125]);

function overhead(x,z) {
  for(const [cx,cz,w,d,,bottom] of canopies)
    if(Math.abs(x-cx)<=w/2 && Math.abs(z-cz)<=d/2) return bottom;
  return Infinity;
}

export function templeLayout() {
  const walls=[],west=[],east=[];
  const wall=(x,z,w,d,h=4.4,kind='wall')=>walls.push([x,z,w,d,h,kind]);
  const pillar=(x,z,w=1.65,h=5.5)=>wall(x,z,w,w,h,'pillar');
  const shrine=(x,z,w=4,d=3,h=3.7)=>wall(x,z,w,d,h,'shrine');
  const perch=(x,z,w,d,h)=>wall(x,z,w,d,h*metre,'perch');
  const bounds=[31,43];
  let start=-bounds[1];
  for(const [end,left,right] of terraces) {
    west.push([left,start],[left,end]);east.push([right,start],[right,end]);
    for(const edge of [left,right]) {
      const w=bounds[0]-Math.abs(edge);
      if(w) wall((edge+Math.sign(edge)*bounds[0])/2,(start+end)/2,w,end-start,
        6.2+Math.abs(edge%5)*.41,'edge');
    }
    start=end;
  }
  const outline=[...west,...east.reverse()];

  // The covered gallery ascends beside the low aqueduct.
  wall(0,-7.5,2,25,7.45);
  // Unbroken outer cloister walls shield both Main lanes, even at the
  // highest boost. After the roof, step the abutments out to keep the
  // crossing and the turns into the courts wide enough for team rotations.
  const flank=(left,right,near,far)=>wall((left+right)/2,(near+far)/2,right-left,far-near,8.45);
  flank(-10,-8,-27,8.6);
  flank(-10.6,-9.65,8.6,9.65);
  flank(8,10,-20,8.6);
  pillar(-7.25,-13,1.5,3.14);pillar(-1.75,-5,1.5,3.14);
  wall(-3,-16.9,4,1.45,2.18,'screen');
  wall(-6,-9.5,4,1.65,2.58,'screen');
  wall(-3,1.05,4,1.45,2.03,'screen');
  pillar(1.925,-10,1.85,6.88);pillar(7.1,-4.6,1.8,6.88);
  // The bell tower separates the planting courts along their entire depth.
  shrine(.3,10.35,5,4.2,6);
  wall(.3,16.3,3.4,14.1,10.6);
  wall(-4.25,14,3.1,1.6);
  wall(4.6,19,3.5,1.85);
  wall(-4.5,23.4,8,2.3);
  wall(4.2,28.1,8.4,2.4);
  shrine(-1,33,7,2.6,4.5);
  pillar(8,31);pillar(-8.2,29.4);
  shrine(0,-27.6,8,3.2,4.9);
  pillar(.3,-21.8,2,6);
  perch(-7,-25.4,2.2,2.6,2.53);
  perch(-5.2,30.3125,2.8,2.775,2.65);

  // Main A: a processional court with successive gates.
  shrine(13,-34,5,4);
  pillar(8,-31);pillar(19,-36);
  wall(12.2,-19.1,4.4,19.8,5.2);
  shrine(19.8,-23.7,5.2,3.2);
  wall(27.5,-26.4,7,2.5,5);
  wall(29.5,-27.825,3,.35,5);
  pillar(14.6,-29,1.12,4.5);pillar(26,-29,1.12,4.5);
  pillar(16,-17.8);perch(24.6,-17.7,2.8,2.7,2.6);
  wall(23,-12,12,3.4,4.5);
  wall(13,-6.9,6,3.2,5);
  shrine(12.9,-1.6,5.8,5.1,4.8);
  pillar(22,-6.7);pillar(27,-3.5);
  wall(20,-.4,8.6,3.4,4.3);
  wall(16.8,5.075,2.2,8.25,5.7);
  perch(26.6,3.4,2.55,2.5,2.52);
  wall(27.5,8,5,3.6,5.6);
  pillar(18.45,8,1.1,5.8);
  pillar(24.55,8,1.1,5.8);
  // A: open bell court, elevated western flank, rear colonnade.
  wall(12,5.7,4.8,5.6);
  wall(8.8,17.6,2.4,12.2,6.4);
  wall(14,15.6,2.8,5.2);
  pillar(17.15,12.6);pillar(27.2,18,2.2,7);
  perch(23.9,13.75,2.5,2.35,2.55);
  perch(18.15,18.55,2.35,2.3,2.65);
  wall(21,23.6,7,3.8,4.6,'bell');
  wall(13.3,24.6,2.8,8.6);
  wall(24.9,31,8.2,4,5.8);
  shrine(15,34,6,4,4.1);
  pillar(19,29,1.8);pillar(10,37.6,1.7);

  // Main B: broken spillways send players first outwards, then through
  // a narrow sluice gate. A second path skirts the reflecting pool.
  wall(-10.8,-33,3.2,6,4.8);
  shrine(-19,-31.8,5.8,3.6,4.6);
  wall(-13.2,-23.9,6.4,6.2,5.4);
  pillar(-24,-26.2,2.2);
  wall(-16,-17.6,12,3.3,5.8);
  perch(-25,-13.2,2.4,2.2,2.56);
  wall(-24.6,-7.9,6.8,3.8,4.7);
  shrine(-14.4,-10,4.2,5.8,5);
  pillar(-17,-4.6,2.6,5.8);pillar(-23,-2.7,1.7,4.9);
  wall(-12.1,.1,4.2,7.4,5.8);
  wall(-22.15,3.6,7.7,3.2,5,'spring');
  perch(-13.2,6.5,2.3,2.3,2.7);
  wall(-22,9.6,6,2,4.1);
  pillar(-14.1,9.6,1.45,5.6);
  // B: the approach from Mid exits beside the cistern, behind Main B.
  wall(-8.9,17.4,2.6,12.4,7.5);
  wall(-15.1,14.1,3.8,3,5.2);
  pillar(-22.8,13.6,2.2,6.2);
  wall(-25.6,17.6,3.6,5.8,4.9,'spring');
  perch(-16,17.0375,2.3,2.875,2.62);
  perch(-21.5,21.8,2.45,2.5,2.53);
  wall(-18.7,26,6.6,3.4,5.4,'spring');
  wall(-12.4,26.7,2.4,7.2,4.7);
  pillar(-24,24.6,1.8,5.6);
  wall(-18.7,33.2,6.6,3.4,4.3);
  shrine(-10.5,35.5,4.6,3.1,4.8);
  // Step back at the foot of the bridge so attackers can still regroup
  // along the east edge of the buy barrier before it drops.
  flank(9.45,10,-29,-20);
  return {name:'Temple',bounds,outline,walls,sites:[{name:'A',x:21,z:16},{name:'B',x:-18.7,z:19.5}],
    bomb:[0,-35.5],spawns:[0,3,-3,6,-6].map(x=>[x,40]),attackSpawns:[0,3,-3,6,-6].map(x=>[x,-40]),
    ground:templeGround,overhead,canopies,overhangs,roof:tunnelRoof,occludes:bridgeOccludes};
}
