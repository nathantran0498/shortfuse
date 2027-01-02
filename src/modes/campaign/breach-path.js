// World-space queries shared by the director, shots and squad steering.
import {walls,doors,level,overhead,roofs,yard,gateBase,truckX} from '../../maps/breach-layout.js';
export const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
export const at=(x,z,y=level(x,z))=>({x,y,z});
export const raised=(p,h=1.38)=>at(p.x,p.z,p.y+h);
export const lerp=(a,b,t)=>at(a.x+t*(b.x-a.x),a.z+t*(b.z-a.z),a.y+t*(b.y-a.y));
export const towards=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
export const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const aim=(p,yaw,pitch,r)=>at(p.x+Math.sin(yaw)*Math.cos(pitch)*r,p.z+Math.cos(yaw)*Math.cos(pitch)*r,p.y+Math.sin(pitch)*r);
export function ball(a,b,c,r){
  const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,u=c.x-a.x,v=c.y-a.y,w=c.z-a.z,
    l=x*x+y*y+z*z,t=(u*x+v*y+w*z)/l,k=r*r-(u-t*x)**2-(v-t*y)**2-(w-t*z)**2;
  if(k<0||t<0)return Infinity;
  return Math.max(.0001,t-Math.sqrt(k/l));
}
// Slab intersection. Endpoints return a fraction of the line segment.
export function cast(a,b,boxes,pad,flat){
  const x=b.x-a.x,z=b.z-a.z,y=b.y-a.y,ix=1/(x||1e-10),iz=1/(z||1e-10),iy=1/(y||1e-10);
  let best=1;
  for(const w of boxes){
    const rx=w[2]*.5+pad,rz=w[3]*.5+pad;
    const x1=(w[0]-a.x-rx)*ix,x2=(w[0]-a.x+rx)*ix;
    let lo=Math.max(0,Math.min(x1,x2)),hi=Math.min(best,Math.max(x1,x2));
    if(hi<lo)continue;
    const z1=(w[1]-a.z-rz)*iz,z2=(w[1]-a.z+rz)*iz;
    lo=Math.max(lo,Math.min(z1,z2));hi=Math.min(hi,Math.max(z1,z2));
    if(hi<lo)continue;
    if(!flat){
      const y1=(w[6]-a.y-pad)*iy,y2=(w[4]-a.y+pad)*iy;
      lo=Math.max(lo,Math.min(y1,y2));hi=Math.min(hi,Math.max(y1,y2));
    }
    if(lo<=hi)best=lo;
  }
  return best;
}
const ceil=roofs.map(([x,z,w,h,y])=>[x,z,w,h,y+.32,'roof',y]);
// A position reached by sliding along cover must also be a valid path origin.
const radius=.32, W=125,H=353,N=W*H;
const node=(x,z)=>Math.round((z+88)*2)*W+Math.round((x+31)*2);
const point=i=>at(i%W*.5-31,Math.floor(i/W)*.5-88);
function paint(grid,boxes){
  for(const [x,z,w,h] of boxes){
    for(let i=Math.max(1,Math.ceil((x+31-w*.5-.355)*2));i<=Math.min(W-2,(x+31+w*.5+.355)*2);i++)
      for(let j=Math.max(1,Math.ceil((z+88-h*.5-.355)*2));j<=Math.min(H-2,(z+88+h*.5+.355)*2);j++)grid[j*W+i]=1;
  }
}
const base=new Uint8Array(N);
paint(base,walls);
for(let i=0;i<N;i++){
  const {x,z}=point(i);
  if(z>81||z< -87||Math.abs(x)>(z>38?13.8:z>2?26.9:z> -22.5?16.8:z> -30?5.05:z> -74?29.9:4.25))base[i]=1;
}
export function navigation(){
  const grid=base.slice(),dist=new Float32Array(N),prev=new Int32Array(N),done=new Uint8Array(N);
  const gates={},truck=[truckX,67,3,7.5,3.7,'truck',0];
  let extra=[],boxes=[],bullets=[],dirty=true,signature='';
  const api={
    gates,truck,
    get boxes(){return boxes},
    update(wanted,dt,people,vehicle,temporary=[]){
      extra=[truck,...temporary];
      for(const [k,[x,z,w,h,top]] of Object.entries(doors)){
        const old=gates[k]??0;
        const stop=!wanted[k]&&old>0&&people.some(p=>p.hp&&Math.abs(x-p.x)<w/2+.4&&Math.abs(p.z-z)<h/2+.4);
        gates[k]=clamp(old+(wanted[k]?dt:stop?0:-dt),0,1);
        if(gates[k]*top<1.97)extra.push([x,z,w,h,top+gateBase(k),'gate',gateBase(k)]);
      }
      if(vehicle){
        const a=Math.abs(Math.cos(vehicle.yaw)),b=Math.abs(Math.sin(vehicle.yaw));
        extra.push([vehicle.x,vehicle.z,4.86*a+7.24*b,7.24*a+4.86*b,yard+3.55,'boss',yard]);
      }
      const key=extra.map(o=>Math.round(o[0]*2)+'/'+Math.round(o[1]*2)+'/'+Math.round(o[2]*2)).join(' ');
      if(key!==signature){signature=key;dirty=true}
      boxes=walls.concat(extra);
      bullets=walls.concat(ceil,extra.filter(o=>o[5]!=='boss'));
    },
    line(a,b,pad=0){return cast(a,b,bullets,pad,false)},
    sight(a,b){return cast(a,b,bullets,0,false)>.999},
    clear(a,b){return cast(a,b,boxes,radius-1e-7,true)===1},
    can(x,z,pad=radius,feet=-Infinity){
      if(Math.abs(x)>30||z>82||z< -88)return false;
      for(const w of boxes)if(feet<w[4]&&Math.abs(x-w[0])<w[2]*.5+pad&&Math.abs(z-w[1])<w[3]*.5+pad)return false;
      return true;
    },
    move(p,dx,dz){
      const n=Math.ceil(Math.hypot(dx,dz)/.15)||1;
      for(let i=0;i<n;i++){
        const x=p.x+dx/n,z=p.z+dz/n;
        const feet=p.air>0?p.y:-Infinity;
        if(api.can(x,p.z,radius,feet))p.x=x;
        if(api.can(p.x,z,radius,feet))p.z=z;
      }
    },
    route(a,b){
      if(api.clear(a,b))return [b];
      if(dirty){grid.set(base);paint(grid,extra);dirty=false}
      function closest(p){
        const o=node(p.x,p.z);
        if(!grid[o])return o;
        for(let k=1;k<=9;k++)for(let j=-k;j<=k;j++)for(let i=-k;i<=k;i++){
          if(Math.abs(i)!==k&&Math.abs(j)!==k)continue;
          const h=o+j*W+i;
          if(grid[h]===0&&api.clear(p,point(h)))return h;
        }
        return -1;
      }
      const start=closest(a),end=closest(b);
      if(start<0||end<0)return [];
      const heap=[],push=(i,cost)=>{
        let p=heap.length;
        while(p&&heap[(p-1)>>1][1]>cost){heap[p]=heap[(p-1)>>1];p=(p-1)>>1}
        heap[p]=[i,cost];
      };
      dist.fill(Infinity);done.fill(0);dist[start]=0;push(start,0);
      while(heap.length){
        const [i]=heap[0],last=heap.pop();
        if(heap.length){
          let p=0;
          while(2*p+1<heap.length){
            let k=2*p+1;if(k+1<heap.length&&heap[k+1][1]<heap[k][1])k++;
            if(heap[k][1]>=last[1])break;
            heap[p]=heap[k];p=k;
          }
          heap[p]=last;
        }
        if(i===end){
          const path=[];
          for(let j=i;j!==start;j=prev[j])path.push(point(j));
          path.reverse();if(api.clear(path.at(-1)||a,b))path.push(b);
          return path;
        }
        if(done[i])continue;
        done[i]=1;
        for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
          const k=i+x+z*W;
          if(done[k]||grid[k]||grid[i+x]||grid[i+z*W])continue;
          const g=dist[i]+(x&&z?1.4142:1);
          if(g>=dist[k])continue;
          dist[k]=g;prev[k]=i;
          push(k,g+Math.hypot(k%W-end%W,Math.floor(k/W)-Math.floor(end/W)));
        }
      }
      return [];
    },
    steer(p,b,speed,dt,stop=.45){
      if(d(p,b)<=stop)return;
      p.repath=(p.repath||0)-dt;
      if(!p.dest||d(p.dest,b)>1.2||p.repath<=0){
        p.dest=at(b.x,b.z);p.path=api.route(p,p.dest);p.repath=p.path.length?1.1:.67;
      }
      const path=p.path;
      while(path.length&&d(p,path[0])<.19)path.shift();
      if(!path.length){if(d(p,b)>1.3)return;path.push(b)}
      while(path.length>1&&api.clear(p,path[1]))path.shift();
      const g=path[0],n=Math.min(1,speed*dt/(d(p,g)||1));
      api.move(p,(g.x-p.x)*n,(g.z-p.z)*n);
    }
  };
  return api;
}
