import {ground,allowed,roof,ladders,center} from '../../maps/transit-layout.js';
import {at,cast,d} from './breach-path.js';

// All tests are evaluated in train space. A moving girder never moves the AI grid.
export function railPath(blocks){
  let step=-1,cabin=false,boarded=false,flank=false,boxes=[],solids=[],curr;
  const side=1/3,width=100,rows=356,size=width*rows;
  const tile=(x,z)=>Math.round(x/side+88)+Math.round(z/side+26)*width;
  const point=i=>at((i%width-88)*side,(Math.floor(i/width)-26)*side,0);
  const height=new Float32Array(size),queue=new Int32Array(size),adj=new Map();
  function can(x,z,up=false){
    if(boarded&&step===3&&(z<83||x<=-1.99))return false;
    if(cabin&&(z<9.32||z>62.13||up===true))return false;
    if(flank&&step>=4&&step<=5&&up!==true&&x<=-1.99){
      const delta=Math.abs(z-72);
      return x> -3.45&&delta<5.21&&(x< -2.74||delta>3.16);
    }
    return allowed(x,z,step,up===true,blocks);
  }
  const floor=(x,z,y=0)=>ground(x,z,step,y>=roof-.01&&step>=4&&step<=5)??ground(x,z,step)??0;
  function ceiling(p){
    if(step<4)return p.y<-.8&&p.z<87&&p.z>73?.8:12;
    return p.up||Math.abs(p.z-54)<8.18?15:3.09;
  }
  function refresh(next,lock=false,open=flank){
    if(next===step&&lock===cabin&&open===flank)return;
    flank=open;
    step=next;cabin=lock;curr={};
    const station=step<4;
    boxes=blocks.filter(([x,z])=>station?x< -3||step===3&&z>82:x> -3&&(step<6?z>44:z<63))
      .map(([x,z,w,l,y,h])=>[x,z,w,l,y+(h??2),'cover',y]);
    const wall=(x,z,w,l,h=3.3,lo=0,kind='wall')=>boxes.push([x,z,w,l,h,kind,lo]);
    if(station){
      wall(-20,79,8,10,3.15);wall(-26,80,4,14,1.26,.85);
      for(const s of [-1,1]){
        wall(-20+3.93*s,79,.15,10,6.7,3.15);
        for(const a of [-1,1])wall(-20+a*2.8,79+5*s,2.4,.23,6.7,3.15);
      }
      for(let i=0;i<20;i++){
        for(const k of [-1,1])wall(-20,79+k*(12.8-i*.4),3.2,.4,(i+1)*.16);
      }
      wall(-24.15,80,.12,14,1,-1.7);
    }else{
      for(let n=step>=6?4:6;n>=1;n--){
        const z=center(n);
        if(n===4)continue;
        for(const s of [-1,1]){
          if(n===5&&s<0&&flank){
            for(const [offset,len] of [[-7.04,2.85],[0,5.6],[7.04,2.85]])wall(-2.32,z+offset,.24,len);
            wall(-2.32,z,.2,16.95,3.44,2.6);
            continue;
          }
          wall(2.32*s,z,.19,16.95,1.22);
          wall(2.32*s,z,.19,16.95,3.44,2.57);
          if(n===1||n===5||n===6)wall(2.32*s,z,.19,16.95);
          for(const a of [-1,1])wall(1.86*s,z+8.48*a,1.16,.22);
        }
        const hatch=n===6?94:n===5?68:null;
        if(!hatch)wall(0,z,4.96,17.24,roof,3.23,'roof');
        else{
          for(const k of [-1,1]){
            wall(1.71*k,hatch,1.4,2,roof,3.23,'roof');
            const end=z+k*8.62;
            wall(0,(hatch+k+end)/2,4.96,Math.abs(hatch+k-end),roof,3.23,'roof');
          }
        }
      }
      for(const [z,opens] of [[63.52,5],[44.48,6],[27.52,10]])if(step<opens)wall(0,z,2.6,.21,2.7,0,'gate');
      if(cabin){wall(0,8.48,5,.22,3.53,0,'gate');wall(0,62.54,5,.22,3.53,0,'gate')}
    }
    solids=boxes;
    const list=api.boxes=boxes.filter(a=>a[5]!=='roof');
    if(!station)for(const s of [-1,1])list.push([s*2.4,43,.075,102,1,'edge',0]);
    adj.clear();height.fill(-99);
    for(let i=0;i<size;i++){
      const p=point(i);
      if(station?p.z<58||p.z>109:Math.abs(p.x)>3.55)continue;
      if(can(p.x,p.z))height[i]=floor(p.x,p.z);
    }
    const valid=(i,k)=>height[k]>-10&&Math.abs(height[k]-height[i])<.16;
    for(let i=0;i<size;i++)if(height[i]>-10){
      const hops=[];
      for(const a of [-1,1]){
        if(valid(i,i+a))hops.push(i+a);
        if(valid(i,i+a*width))hops.push(i+a*width);
        for(const b of [-width,width])if(valid(i,i+b)&&valid(i,i+a)&&valid(i,i+a+b))hops.push(i+a+b);
      }
      adj.set(i,hops);
    }
  }
  function nearest(p){
    const base=tile(p.x,p.z);
    // Rounding a position at a stair rail can put it on the floor below.
    const h=ground(p.x,p.z,step),same=i=>h==null||Math.abs(height[i]-h)<.16;
    if(adj.has(base)&&same(base))return base;
    let best=-1,min=Infinity;
    for(let r=1;r<=10;r++){
      for(let x=-r;x<=r;x++)for(let z=-r;z<=r;z++){
        if(Math.abs(x)!==r&&Math.abs(z)!==r)continue;
        const k=base+x+z*width;
        if(!adj.has(k)||!same(k))continue;
        const delta=d(point(k),p)+Math.abs((p.y??height[k])-height[k])*.12;
        if(delta<min){min=delta;best=k}
      }
      if(best>=0)return best;
    }
    return -1;
  }
  function route(p,q){
    const a=nearest(p),b=nearest(q);
    if(a<0||b<0)return [];
    let n=1;queue[0]=a;
    const links=curr.links??=new Int32Array(size);
    links.fill(-1);links[a]=a;
    for(let j=0;j<n&&links[b]===-1;j++){
      const k=queue[j];
      for(const l of adj.get(k))if(links[l]<0){links[l]=k;queue[n++]=l}
    }
    if(links[b]<0)return [];
    const line=[];
    for(let k=b;k!==a;k=links[k])line.push(point(k));
    return line.reverse();
  }
  function move(p,dx,dz){
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.092));
    const ok=(x,z)=>can(x,z,p.up)&&Math.abs(ground(x,z,step,p.up)-ground(p.x,p.z,step,p.up))<.155;
    for(let j=0;j<n;j++){
      if(ok(p.x+dx/n,p.z))p.x+=dx/n;
      if(ok(p.x,p.z+dz/n))p.z+=dz/n;
    }
  }
  function clear(p,q){
    const n=Math.ceil(d(p,q)*7);let h=ground(p.x,p.z,step);
    for(let i=1;i<=n;i++){
      const x=p.x+(q.x-p.x)*i/n,z=p.z+(q.z-p.z)*i/n,y=ground(x,z,step);
      if(!can(x,z)||Math.abs(y-h)>.155)return false;
      h=y;
    }
    return true;
  }
  function steer(p,q,speed,dt,stop=.3){
    if(!q||d(p,q)<stop&&Math.abs((q.y??0)-p.y)<2.3)return;
    p.repath=(p.repath||0)-dt;
    if(p.grid!==curr||p.repath<=0||!p.dest||d(p.dest,q)>1.1){
      p.grid=curr;p.dest={x:q.x,z:q.z};p.repath=.68;
      p.path=clear(p,q)?[]:route(p,q);
    }
    const path=p.path;
    while(path.length&&d(p,path[0])<.125)path.shift();
    if(path.length>1&&clear(p,path[1]))path.shift();
    const next=path[0]||q,k=Math.min(1,speed*dt/(d(p,next)||.001));
    move(p,(next.x-p.x)*k,(next.z-p.z)*k);
  }
  const line=(a,b,pad=0)=>cast(a,b,solids,pad,false);
  const api={boxes,aboard(){boarded=true},can,steer,move,refresh,clear,route,nearest:p=>point(nearest(p)),floor,ceiling,line,sight:(a,b)=>line(a,b)>=.998};
  return api;
}
