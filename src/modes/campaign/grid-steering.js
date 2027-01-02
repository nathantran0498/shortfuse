import {d} from './breach-path.js';
// Route on a cached floor grid and replan when the physical cover changes.
export function gridSteering({grid,W,step,tile,point,can,version}){
  const N=grid.length,seen=new Uint32Array(N),back=new Int32Array(N),queue=new Int32Array(N);
  const around=[-1,1,W,-W,1+W,1-W,-1+W,-1-W];
  let gen=0;
  function near(p,from){
    const k=tile(p.x,p.z);if(grid[k])return k;
    let best=-1,cost=Infinity;
    for(let n=1;n<=22;n++){
      for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++){
        if(Math.max(Math.abs(a),Math.abs(b))!==n)continue;
        const i=k+a+b*W;
        if(!grid[i])continue;
        const q=point(i),v=d(p,q)+(from?d(q,from)*.27:0);
        if(v<cost){cost=v;best=i}
      }
      if(best>=0&&n*step>d(point(best),p)+.38)break;
    }
    return best;
  }
  const nearest=p=>{const i=near(p);return i<0?p:point(i)};
  function route(p,q){
    const start=near(p),end=near(q,p);if(start<0||end<0)return [];
    const list=[];gen++;queue[0]=start;seen[start]=gen;
    for(let i=0,n=1;i<n&&seen[end]!==gen;i++){
      const k=queue[i];
      for(const off of around){
        const j=k+off;if(!grid[j]||seen[j]===gen)continue;
        if(Math.abs(off)>1&&Math.abs(off)!==W){
          const a=off>0?W:-W;if(!grid[k+a]||!grid[j-a])continue;
        }
        queue[n++]=j;seen[j]=gen;back[j]=k;
      }
    }
    if(seen[end]!==gen)return [];
    for(let i=end;i!==start;i=back[i])list.push(point(i));
    return list.reverse();
  }
  function move(p,x,z){
    const n=Math.max(1,Math.ceil(Math.hypot(x,z)/.085));
    for(let i=0;i<n;i++){
      if(can(p.x+x/n,p.z))p.x+=x/n;
      if(can(p.x,p.z+z/n))p.z+=z/n;
    }
  }
  function clear(p,q){
    const n=Math.ceil(d(p,q)*6);
    for(let i=1;i<=n;i++)if(!can(p.x+(q.x-p.x)*i/n,p.z+(q.z-p.z)*i/n))return false;
    return true;
  }
  function steer(p,q,speed,dt,stop=.45){
    if(!q||d(p,q)<=stop)return;
    p.repath=(p.repath||0)-dt;
    if(p.repath<=0||!p.dest||d(p.dest,q)>1.22||version()!==p.ver){
      p.ver=version();p.repath=.59;p.dest={...q};p.path=clear(p,q)?[]:route(p,q);
    }
    const a=p.path;
    while(a.length&&d(p,a[0])<.155)a.shift();
    if(a.length>1&&clear(p,a[1]))a.shift();
    if(a.length&&d(p,a[0])<.55&&!clear(p,a[0])){const k=near(p);if(k>=0&&clear(p,point(k)))a.unshift(point(k))}
    const v=a[0]||q,k=Math.min(1,speed*dt/(d(p,v)||.001));
    move(p,(v.x-p.x)*k,(v.z-p.z)*k);
  }
  return {nearest,route,move,clear,steer};
}
