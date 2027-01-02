import {gridSteering} from './grid-steering.js';
// The public galleries and the retractable service decks share the art survey's footprint.
import {floor,walkable,obstacles,cols,cart,lanes,shortcuts} from '../../maps/mirage-layout.js';
import {cast,at} from './breach-path.js';
const W=157,N=W*446,step=.4;
const tile=(x,z)=>Math.round(x/step+78)+W*Math.round(z/step+365);
const point=i=>{const x=(i%W-78)*step,z=(Math.floor(i/W)-365)*step;return at(x,z,floor(x,z))};

let base;
function staticGrid(){
  if(base)return base;
  const free={post:[1,1],armour:[1,1,1],door:1};
  base=new Uint8Array(N);
  for(let i=0;i<N;i++){const p=point(i);base[i]=+(walkable(p.x,p.z,free)&&[-.152,.152].every(h=>walkable(p.x+h,p.z,free)&&walkable(p.x,p.z+h,free)))}
  return base;
}
export function labPath(s){
  const clearBase=staticGrid(),grid=clearBase.slice();
  const fixed=[],map=s.map;
  const wall=(x,z,w,l,h=8,base=-1)=>fixed.push([x,z,w,l,h,'wall',base]);
  for(const [x,z,w,l] of obstacles){
    if(w===2.92){
      // The capsule's walkable footprint stays solid. Its firing aperture is open above the plinth.
      const base=x>0?3.6:0;
      wall(x,z,w,l,base+.28);
      wall(x,z,w,l,11,base+3.71);
      wall(x,z-1.27,w,.13,base+3.71,base+.28);
      continue;
    }
    const h=w===2.46?.76:w===3.7?3.8:l===16?4.4:w===.1?3.2:w===1.85||l===1.85?1.08:w===.14?1.15:w>3?4:1.23;
    wall(x,z,w,l,h);
  }
  for(const k of [-1,1]){
    wall(1.36*k,1,.16,.2,.01);wall(k*2.74,1,.46,1.25,1.25);
    wall(8.05*k,0,10,.24);wall(3.09*k,-6,.19,12);
    for(const z of [-12,-36])wall(k*7.55,z,9.09,.25);
    wall(k*12,-16.5,.21,9);wall(k*12,-33.5,.21,9);
    wall(k*16,-19,.2,4);wall(k*16,-29,.2,4);
    wall(k*23,-17,14,.2);wall(k*23,-31,14,.2);
    wall(k*5,-40,4,.2);wall(k*5,-54,4,.2);
    wall(k*7,-47,.2,14);wall(k*3.08,-57,.16,6);
    for(const z of [-60,-88])wall(k*8,z,10,.2);
    wall(k*3.13,-92.6,.29,9.2);wall(k*3.13,-134,.29,5);
    for(const z of [-96.43,-131.57])wall(k*9,z,12,.24,12);
    for(const x of [9,13]){
      wall(x*k,-120,.06,4,4.66,3.6);
      for(let j=0;j<12;j++)wall(x*k,-106.5-j,.066,1,1.28+.3*j,.3*j);
    }
    wall(11*k,-122,4,.12,4.65,3.6);
  }
  wall(0,1,.46,1.24,1.25);
  wall(0,-24,5.7,5.7,8);wall(0,-24,8.14,8.14,1.1);
  // Cut the three openings out of the static walls at the return corridors.
  for(const [x,z,w,l] of shortcuts){
    for(let i=fixed.length-1;i>=0;i--){
      const [a,b,c,e]=fixed[i];
      if(Math.abs(b-z)>l/2+.01&&w<l||Math.abs(a-x)>w/2+.01&&w>l)continue;
      if(w<l&&e<.3&&Math.abs(x-a)<c/2){
        fixed.splice(i,1);const min=a-c/2,max=a+c/2;
        for(const [u,v] of [[min,x-w/2],[x+w/2,max]])if(v>u)wall((u+v)/2,b,v-u,e);
      }else if(w>l&&c<.3&&Math.abs(z-b)<e/2){
        fixed.splice(i,1);const min=b-e/2,max=b+e/2;
        for(const [u,v] of [[min,z-l/2],[z+l/2,max]])if(v>u)wall(a,(u+v)/2,c,v-u);
      }
    }
  }
  let boxes=[],stamp='',version=0;
  const battery=[-7,17,1.54,1.54,1.17,'cart',0];
  function refresh(){
    const [cx,cz]=cart(map.t,map.branch);battery[0]=cx;battery[1]=cz;
    const code=[s.phase,s.locked,s.done,map.door>=.95,s.shifted,...map.armour.map(q=>q>.97),...map.gate.map(q=>q>.46),...map.closed,...map.post.map(q=>q>.96),Math.round(cx*2),Math.round(cz*2)].join('/');
    if(code===stamp)return;
    stamp=code;version++;
    boxes=[...fixed,battery];
    const gate=(x,z,w,l=.23,h=12)=>boxes.push([x,z,w,l,h,'gate',-1]);
    if(s.phase===1)gate(0,-.34,6);
    if(s.phase===2)gate(0,-54,6);
    if(s.phase>1)gate(0,-11.9,6);
    if(s.phase>=3)gate(0,-60,6);
    if(map.door<.95)gate(0,-88,6);
    if(s.locked)gate(0,-96.58,7);
    if(!s.done)gate(0,-131.42,7);
    if(!s.shifted)gate(0,-117,5,.17,2.1);
    cols.forEach(([x,z,m],i)=>{if(!m||map.post[i-2]<.96)gate(x,z,2.46,2.46,4.24)});
    lanes.forEach((x,i)=>{if(map.closed[i]||map.gate[i]>.46)gate(x,-81,7.86,.24,4)});
    shortcuts.forEach(([x,z,w,l],i)=>{if(map.armour[i]<.98)gate(x,z,w,l)});
    grid.set(clearBase);
    for(let j=fixed.length;j<boxes.length;j++){
      const [x,z,w,h]=boxes[j];
      for(let a=Math.ceil((x-w/2-.34)/step);a<=(x+w/2+.34)/step;a++)
        for(let b=Math.ceil((z-h/2-.34)/step);b<=(z+h/2+.34)/step;b++)grid[78+a+(365+b)*W]=0;
    }
    if(s.locked)grid.fill(0,tile(-31,-96.6));
  }
  function can(x,z){
    if(s.locked&&(z> -97||z< -131))return false;
    if(s.phase===3&&z> -60.5||s.phase===2&&z> -12.36)return false;
    if(s.phase===1&&z<.08||s.phase===2&&z< -53.56||s.phase===3&&z< -87.53)return false;
    if(!s.done&&z< -131)return false;
    if(!s.shifted&&Math.abs(z+117)<.42&&Math.abs(x)<2.83)return false;
    if(s.phase===1&&Math.abs(x-battery[0])<1.1&&Math.abs(z-battery[1])<1.1)return false;
    return walkable(x,z,map);
  }
  const line=(a,b,pad=0)=>cast(a,b,boxes,pad,false);
  refresh();
  return {floor,can,...gridSteering({grid,W,step,tile,point,can,version:()=>version}),refresh,line,sight:(a,b)=>line(a,b)>.998,
    ceiling:p=>p.z< -96?10:p.z< -60?5.85:6.4,get boxes(){return boxes}};
}
