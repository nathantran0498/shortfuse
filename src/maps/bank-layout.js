// +X is on the attackers' left. The west and east wings each have three
// stairways: the outer main, the Mid entrance and the staff exit.
const unit=1.82/1.7;
export const halfWidth=32*unit,halfLength=39*unit,storey=4.6;
export const staffLintel=3.56;
const clamp=t=>Math.min(1,Math.max(0,t));
export function bankGround(x,z) {
  return Math.sign(x)*storey*clamp((Math.abs(x)-9)/10)*clamp((z+9)/11) || 0;
}
// All navigable floor segments are linear between these stair landings.
// Only the solid walls between the stairs occupy the nonlinear corners.
export function bankOccludes(a,b) {
  for(const [axis,breaks] of [['x',[-19,-9,9,19]],['z',[-9,2]]]) {
    for(const k of breaks) {
      const t=(k-a[axis])/(b[axis]-a[axis]);
      if(t>0 && t<1 && a.y+(b.y-a.y)*t<bankGround(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)) return true;
    }
  }
  return false;
}

// The roof follows the same landings and slopes as the floor. The lobby
// steps up one unit. Keep the padded camera limits separate from the mesh.
export const bankRoof=(x,z)=>bankGround(x,z)+(z<-25?9:8);
// Radius and top of each drum, measured from the lobby floor.
export const chandelier=[[2.6,7.6],[1.96,6.93],[1.32,6.26]];
export const coffers=[];
for(const x of [-26,-6,6,26]) for(let z=-20;z<33;z+=6)
  coffers.push([x,bankGround(x,z)+6.8,z,Math.abs(x)>10?13.5:5.8,5.6]);
for(let x=-28;x<=28;x+=8) coffers.push([x,8.7,-33,7.8,14]);

const canopies=[
  [0,-25,2*halfWidth,.12,9,8],
  [0,-25.55,17.9,.5,6.425,3.175],
  ...coffers.flatMap(([x,y,z,w,d])=>[
    [x,z,w,d,y+.09,y-.09],[x,z,w-.38,d-.38,y-.065,y-.195]
  ])
];
// Inscribe strips in the round diffusers. Throws can still skim past their
// curved edges. These finite volumes never enter the pathfinding graph.
for(const [r,y] of chandelier) {
  const n=7,step=r/(n+.61);
  for(let j=-n;j<=n;j++) {
    const half=Math.sqrt(r*r-((Math.abs(j)+.5)*step)**2);
    canopies.push([0,-32+j*step,2*half,step,y+.07,y-.72]);
  }
}
canopies.push([0,-32,.38,.38,5.54,5.19]);
for(const s of [-1,1]) {
  const y=s*storey;
  canopies.push([25.5*s,5.9,5.55,1.68,y+7.915,y+3.965],
    [26*s,25.5,5.06,2.05,y+8,y+staffLintel]);
}

// Low signs and doorway lintels also stop high jumps and chase cameras.
export function bankCeiling(x,z) {
  const y=bankGround(x,z),u=Math.abs(x);
  if(u<9.2 && Math.abs(z+25.55)<.55) return 3.17;
  if(Math.abs(u-25.5)<3.05 && Math.abs(z-5.9)<1.15) return y+3.91;
  if(Math.abs(u-26)<2.85 && Math.abs(z-25.5)<1.36) return y+staffLintel;
  let top=y+6.35;
  if(z< -28) {
    const r=Math.hypot(x,z+32);
    if(r<2.17) top=6.16;
    if(r<1.55) top=5.49;
    if(r<.43) top=5.15;
  }
  // The last few steps of a flight rise towards a horizontal ceiling panel.
  if(u>19 && z> -12 && z<1)
    for(const [cx,cy,cz,w,d] of coffers)
      if(Math.abs(x-cx)<w/2+.15 && Math.abs(z-cz)<d/2+.15) top=Math.min(top,cy-.24);
  return top;
}

export function bankLayout() {
  const walls=[];
  // Heights in the collision graph are absolute. The final field records
  // the prop, allowing each perch to use its own silhouette and material.
  const wall=(x,z,w,d)=>walls.push([x,z,w,d,13,'wall',-5]);
  function item(kind,x,z,w,d,h,land=false) {
    const base=bankGround(x,z);
    walls.push([x,z,w,d,base+h,land?'perch':kind,base,kind]);
  }
  // Match the walkable tops to the desk slab, upholstery and bullion stacks.
  // Teller windows have full-height bars, unlike the open desks.
  const furniture=(kind,x,z,w,d)=>{
    const top={seats:.705,treasure:1.34,desks:.935,executive:.935}[kind];
    item(kind,x,z,w,d,top,true);
  };
  const column=(x,z)=>item('column',x,z,1.65,1.65,7.5);
  const perch=(kind,x,z,w,d,m)=>item(kind,x,z,w,d,m*unit,true);
  const barricade=(x,z,w,d)=>item('barricade',x,z,w,d,2.45);
  // Main hall with two teller islands. The centre line leads to the case.
  for(const s of [1,-1]) {
    column(9*s,-36);column(17*s,-28.5);
    item('teller',s*12,-31.7,9,2.3,1.33);
    furniture('seats',s*25,-36,9,2.5);
    wall(32*s,-25,5,2);
    // Three masonry cores separate the main stairs, Mid and staff stairs.
    wall(14*s,-9,10,32);
    wall(14*s,19.5,10,13);
    wall(14*s,(32+halfLength)/2,10,halfLength-32);
    furniture('desks',s*22.25,-21,6.5,3.2);
    wall(s*29,-15,11,2.1);
    column(s*21,-12);
    // Staggered stair screens stop end-to-end sniping down the main lanes.
    wall(s*22,-6,6,1.5);
    wall(s*31,-1,7,1.5);
    wall(s*21,5.9,4,1.5);
    wall(s*31.25,5.9,6.5,1.5);
    wall(s*22.6,10.35,1.2,7.6);
    // The inner and outer approaches meet only inside each site.
    wall(32*s,14,4.6,1.4);
    wall(31.2*s,25.5,6.6,2);
    wall(21*s,25.5,4,2);
    furniture(s>0?'executive':'treasure',s*26,23.375,6,2.25);
    item(s>0?'books':'lockers',s*(halfWidth-.825),18.8,1.65,8.2,2.6);
    perch(s>0?'partition':'broken',s*21,18,2.45,3.9,2.6);
    perch('files',s*(halfWidth-2.875),21,2.45,2.45,2.55);
    furniture(s>0?'seats':'treasure',s*(halfWidth-2.35),29,4.7,2.4);
    // Seal both rear corners out to the shell, including the strip beyond x=34.
    wall(s*(18+halfWidth)/2,(33+halfLength)/2,halfWidth-18,halfLength-33);
  }
  // A bent steel vault door has been thrown against the side of the opening.
  item('door',-32.32,9.125,2.7,4.95,4.95);
  wall(-(halfWidth+32.32)/2,9.3,halfWidth-32.32,5.4);
  furniture('treasure',-28.2875,13,2.825,2.2);
  furniture('desks',28.025,12.6,3.35,2.35);
  // Reinforced furniture and broken supports in the centre gallery.
  barricade(-3.3,-24,10,2.35);
  perch('broken',5.35,-19,2.65,2.65,2.68);
  barricade(3.2,-14.3,10,2.7);
  perch('files',-6.65,-10,3.25,2.45,2.55);
  barricade(-2,-5.8,9,2.6);
  perch('partition',5.7,-2,5,1.9,2.62);
  barricade(-5.9,2.6,6.2,2.3);
  // The service spine isolates the two Mid doors and the rear galleries.
  wall(0,19,2.6,30);
  wall(3,13,3.6,1.6);wall(-3,17,3.6,1.6);
  furniture('desks',6.65,20,4.7,2.6);
  barricade(-6.85,23,4.3,2.2);
  wall(3,27,3.6,1.5);wall(-3,29.5,3.6,1.5);
  return {name:'Bank',bounds:[halfWidth,halfLength],walls,canopies,ceilingSurface:bankRoof,overhead:bankCeiling,ground:bankGround,occludes:bankOccludes,
    sites:[{name:'A',x:26,z:19},{name:'B',x:-26,z:19}],bomb:[0,-32.5],
    attackSpawns:[0,3,-3,6,-6].map(x=>[x,-39]),spawns:[0,3,-3,6,-6].map(x=>[x,38])};
}
