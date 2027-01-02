import {regions,free,boxes,mobile,inside} from '../../maps/nexus-layout.js';
import {cast,at} from './breach-path.js';
import {gridSteering} from './grid-steering.js';

const W=101,step=.4,N=W*461;
const tile=(x,z)=>Math.round(x/step+50)+W*Math.round(z/step+396);
const point=i=>at((i%W-50)*step,(Math.floor(i/W)-396)*step,0);
let base;
const wall=([x,z,w,l,h],type='wall')=>[x,z,w,l,h,type,-.25];
const fixed=boxes.map(row=>wall(row));
for(const [w,a,b] of regions)if(a>=-113)for(const side of [-1,1])
  fixed.push(wall([side*(w+.1),(a+b)/2,.2,b-a,13]));
// Transform both endpoints into the local frame of a diagonal shield.
function angled([x,z,w,l,h,yaw]){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const local=p=>at((p.x-x)*c-(p.z-z)*s,(p.x-x)*s+(p.z-z)*c,p.y);
  const block=[wall([0,0,w,l,h])];
  return (a,b,pad)=>cast(local(a),local(b),block,pad,false);
}
export function nexusPath(s){
  if(!base)base=Uint8Array.from({length:N},(_,i)=>{const p=point(i);return +free(p.x,p.z,[],.37)});
  let moving=[],shots=[],radar=[],slabs=[],version=0,key='';
  const grid=base.slice(),m=s.map;
  function refresh(){
    const phase=s.phase,lo=[0,-16,-46,s.step===0?-65:s.step===1?-80.8:-97,s.step===0?-113:-149][phase],
      hi=[0,22,-10,m.printLock?-65:-46,m.lock?-113:-97][phase];
    const code=[lo,hi,m.shield,m.lock,m.printLock,m.swing>.001,...m.slides,...m.broken,...m.shutters,m.show,...s.locks,s.wall?.x,s.wall?.z].join('/');
    if(code===key)return;
    key=code;version++;
    moving=mobile(m);
    const body=m.show?moving.at(-1):null;
    if(phase===1)s.locks.forEach((locked,i)=>{
      if(locked)moving.push([i?7.31:-7.31,2.6,3.28,.22,2.44]);
    });
    if(s.wall)moving.push([s.wall.x,s.wall.z,3,.31,2.1]);
    moving.push([0,lo,40,.4,20],[0,hi,40,.4,20]);
    shots=fixed.filter(o=>o[1]+o[3]/2>=lo&&o[1]-o[3]/2<=hi);
    slabs=[];radar=shots.slice();
    for(const row of moving){
      const o=wall(row,row===body?'boss':'gate');
      if(row[1]<=hi&&row[1]>=lo)radar.push(o);
      if(row===body)continue;
      if(row[5])slabs.push(angled(row));else shots.push(o);
    }
    if(phase===2)m.shutters.forEach((v,i)=>{
      if(v<.9)shots.push([0,-26-i*10,.49,7.68,7.6-7.69*v,'gate',1.5-7.69*v]);
    });
    grid.fill(0);
    const start=tile(-20,lo),end=tile(-20,hi)+W;
    grid.set(base.subarray(start,end),start);
    for(const row of moving){
      const [x,z,w,l,,angle]=row,R=angle?Math.hypot(w,l)/2+.44:0;
      if(z<lo-l||z>hi+l)continue;
      for(let a=Math.ceil((x-(R||w/2+.39))/step);a<=(x+(R||w/2+.39))/step;a++)
        for(let b=Math.ceil((z-(R||l/2+.39))/step);b<=(z+(R||l/2+.39))/step;b++)
          if(inside(a*step,b*step,row,.37))grid[50+a+(396+b)*W]=0;
    }
  }
  function line(a,b,pad=0){
    let hit=cast(a,b,shots,pad,false);
    if(s.phase===4)for(const f of slabs)hit=Math.min(hit,f(a,b,pad));
    return hit;
  }
  const can=(x,z)=>(!m.lock||z< -113&&z> -149)&&(!m.printLock||z< -65&&z> -97)&&free(x,z,moving);
  refresh();
  return {can,refresh,line,sight:(a,b)=>line(a,b)>.998,floor:()=>0,ceiling:p=>p.z< -113?12:6,
    ...gridSteering({grid,W,step,tile,point,can,version:()=>version}),get boxes(){return radar}};
}
