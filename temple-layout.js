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

export function templeLayout() {
  const walls=[];
  const wall=(x,z,w,d,h=4.4,kind='wall')=>walls.push([x,z,w,d,h,kind]);
  const pillar=(x,z,w=1.65,h=5.5)=>wall(x,z,w,w,h,'pillar');
  const shrine=(x,z,w=4,d=3,h=3.7)=>wall(x,z,w,d,h,'shrine');
  // The two long walls seal the sides of the ramps. Both paths meet a
  // staggered junction, never a straight firing lane from site to site.
  wall(0,-7.5,2,25,4.65);
  wall(-9,-7,2,26,5.5);wall(9,-7.5,2,25,4.65);
  pillar(-6.9,-13);pillar(-2.1,-5);
  // Three alternating screens cut the sightline through the wet passage.
  wall(-3,-16.9,4,1.45,2.18,'screen');
  wall(-6,-9.5,4,1.65,2.58,'screen');
  wall(-3,1.05,4,1.45,2.03,'screen');
  pillar(2.15,-10,1.85,7.2);pillar(6.85,-4.6,1.8,7);
  shrine(0,-27.6,8,3.2,4.9);
  pillar(0,-21.9,2.1,5.6);
  shrine(0,10.2,4,3.2,5.2);
  // Rear cloisters. Alternating alcoves take a longer route to spawn.
  wall(0,14.7,2.6,10.6,5.8);
  wall(-3.8,13.7,3.2,1.4);
  wall(4.3,18.8,3.4,1.6);
  wall(-3.8,23.5,7.6,2.1);
  wall(4,28,8,2.2);
  shrine(-1,33,7,2.6,4.5);
  for(const s of [-1,1]) {
    // Solid stepped retaining walls meet the rear and side boundaries.
    wall(20.5*s,-42,21,2,4.8);
    wall(26*s,-39.5,10,3,5.7);
    wall(20.5*s,41.5,21,3,4.8);
    wall(27*s,38.25,8,3.5,5.7);
    // Attack court, recessed gates, outer mains and flanking galleries.
    shrine(13*s,-34,5,4);
    pillar(8*s,-31);pillar(20*s,-37);
    wall(s*12.4,-18.5,4.8,18.6,5.2);
    shrine(s*20,-23.8,5,3);
    wall(s*28,-29,6,3);
    pillar(15*s,-29,1.12,4.5);pillar(18.2*s,8,1.1,4.3);
    pillar(16*s,-17.8);pillar(27*s,-16.8);
    wall(24*s,-12,14,3.5,4.2);
    wall(s*14,-6.9,8,2.8,5);
    shrine(s*13,-1.5,6,5.5,4.8);
    pillar(s*22,-6.7);pillar(27*s,-3.5);
    wall(s*21,-.4,10,3.2,3.9);
    wall(17*s,5.1,2,8,5.7);
    wall(28*s,7.8,6,3.7);
    pillar(21*s,6.7,2.15);pillar(29*s,13);
    // Offsetting the inner gates forces a turn on both entries.
    wall(s*12,s>0?6:4,4.8,s>0?5.7:2.3);
    wall(s*8.8,17.6,2.4,12.2,5.3);
    wall(s*14.1,15.1,2.7,5.2);
    pillar(s*18,12.5,1.75);
    pillar(s*26.4,18.7,2.4,6);
    // Opposite corners leave a continuous ground-level route to the plant mark.
    const metre=1.82/1.7;
    wall(s*23.9,13.75,2.5,2.35,2.55*metre,'perch');
    wall(s*18.15,18.55,2.35,2.3,2.65*metre,'perch');
    shrine(21*s,23.6,7,3.8,4.6);
    wall(13.3*s,24,2.8,9.5);
    pillar(7*s,30.4,1.9);
    wall(s*26,31,10,4.1);
    shrine(15*s,34,5,3.6,4.1);
    pillar(10*s,39,2.3);
    pillar(19*s,29,1.8);
  }
  return {name:'Temple',bounds:[31,43],walls,sites:[{name:'A',x:21,z:16},{name:'B',x:-21,z:16}],
    bomb:[0,-35.5],spawns:[0,3,-3,6,-6].map(x=>[x,40]),attackSpawns:[0,3,-3,6,-6].map(x=>[x,-40]),
    ground:templeGround,roof:tunnelRoof,occludes:bridgeOccludes};
}
