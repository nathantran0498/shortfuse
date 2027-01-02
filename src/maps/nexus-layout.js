// Metres, +Y up. Flight through the core is constrained separately from the rectangular wings.
export const regions=[
 [3,16,22],[9,-10,16],[3,-16,-10],[15,-46,-16],[3,-50,-46],
 [8,-65,-50],[13.5,-97,-65],[3,-101,-97],[7,-113,-101],[3,-116,-113],[3,-155,-146]
];
export const docks=[-7.95,-2.65,2.65,7.95];
export const arcZ=-131;
export const walls=[[-1,1],[1,1],[-1,-1],[1,-1]];
export function slab([s,j],u){
  const a=s*j*.54;
  return [s*(6.8-2.7*u),arcZ+j*(7.2+1.9*u),4.6,.86,2.59,a];
}
export const boxes=[
 [1.92,-8.54,1.05,.73,1.58],[0,-1,2,.94,1.1],
 [0,-60.5,2.8,1.9,1.28],[2.34,-58.7,1,.68,1.6],
 [-2,-106.1,1.1,.76,1.6]
];
for(const s of [-1,1]){
  for(const z of [16,-16,-46,-50,-65,-97,-101,-113,-149])boxes.push([s*10.5,z,15,.64,10]);
  boxes.push([s*3,-7,1.49,1,2.42],[s*5.28,2.6,.97,3.4,2],[s*6.7,10,2.5,1.4,1.34],
    [s*7.05,-5,2,1.3,1.25],[s*7.9,-20.6,4.3,1.4,1.4],[s*7.9,-41.4,4.3,1.4,1.4],
    [s*12.95,-31,1.35,2.12,2.3],[s*3.96,-31,1.31,2.05,1.27],
    [s*6.86,-57.6,2,9.9,2.34],[s*3.74,-55,1.85,1.5,1.22],[s*4.19,-62.3,2.6,1.4,1.25],
    [s*5,-108.6,2.5,1.75,1.48],[s*14,-131,1.22,1.44,1.58],
    [s*10.8,arcZ+s*3.7,2.3,2.3,6.8]);
  for(const j of [-1,1]){
    boxes.push([s*11.5,-31+j*6,.98,4.3,2.75],[s*5.45,-31+j*5.7,.92,2.9,1.2],
      [s*11.93,-81+j*5.9,2.64,3.2,3.7],[s*7.09,-81+j*5.05,3.3,1.15,1.35],
      [s*2.36,-81+j*3.16,1.38,1.38,2.06],[s*9.32,-81+j*1.9,1.8,1.14,1.13]);
  }
}
for(const x of docks)boxes.push([x,-92,3,3,3.86]);
for(const z of [-26,-36])boxes.push([0,z,4.46,7.8,1.12]);
export function onDeck(x,z){
  return regions.some(([r,a,b])=>Math.abs(x)<=r&&z>=a&&z<=b)||Math.hypot(x,z-arcZ)<17.96;
}
export function inside(x,z,[a,b,w,d,h,yaw=0],r=.34){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 const dx=Math.max(0,Math.abs((x-a)*c-(z-b)*s)-w/2),dz=Math.max(0,Math.abs((x-a)*s+(z-b)*c)-d/2);
 return dx*dx+dz*dz<r*r;
}
export function mobile(st){
 const v=walls.map((a,i)=>slab(a,st.slides[i])).filter((_,i)=>!st.broken?.[i]);
 if(st.shield>.02)v.push([0,-81,27,.22,st.shield*5.2]);
 if(st.lock>.01)for(const z of [-113,-149])v.push([0,z,6,.6,6]);
 if(st.printLock>.01)for(const z of [-65,-97])v.push([0,z,6,.6,6]);
 if(st.swing>.001)v.push([0,-13,6,6,4]);
 if(st.show!==false)v.push([0,arcZ,2.14,1.98,4.5]);
 return v;
}
export function free(x,z,extra=[],r=.34){
  for(const [u,v] of [[r,0],[-r,0],[0,r],[0,-r],[r*.71,r*.71],[-r*.71,r*.71],[r*.71,-r*.71],[-r*.71,-r*.71]])if(!onDeck(x+u,z+v))return false;
  return !boxes.some(o=>inside(x,z,o,r))&&!extra.some(o=>inside(x,z,o,r));
}
export function mapState(){
 return {slides:[0,0,0,0],swing:0,shield:0,lock:0,printLock:0,override:0,shutters:[1,0],scan:-1,beam:0,press:0,relay:[false,false],show:true,reflections:true};
}
export function stepBlocks(st,dt,people){
 for(let i=0;i<4;i++){
  if(st.broken?.[i])continue;
  const target=st.targets?.[i]??(st.lock>.98&&st.override<.5?1:0),n=st.slides[i],next=n+Math.sign(target-n)*Math.min(.47*dt,Math.abs(target-n));
  if(!people.some(o=>inside(o.x,o.z,slab(walls[i],next),.39)))st.slides[i]=next;
 }
}
