import * as T from '../../vendor/three.module.min.js';
import {streetTrees} from './quarters-layout.js';

const tau=2*Math.PI;

// Centre lines start at the pavement, never at a roof or shop header.
// Leave clearance for balconies, the market vault and the moving silks.
export function growTrees(layout,{wood,limbs,leaves,stone,pole,shadow}){
  const obstacles=layout.walls.filter(w=>w[5]==='wall')
    .concat(layout.canopies,[[30.88,20.85,4.82,10.54]]);
  function gap(x,z){
    let d=Infinity;
    for(const [cx,cz,w,h] of obstacles){
      const a=Math.max(0,Math.abs(x-cx)-w/2),b=Math.max(0,Math.abs(z-cz)-h/2);
      d=Math.min(d,a*a+b*b);
    }
    return Math.sqrt(d);
  }
  let seed=40185;
  const rnd=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;

  // Sweep the same irregular cross section through successive branch joints.
  function stem(layer,points,sides,color){
    const rings=points.map(([x,y,z,r],i)=>{
      const a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)];
      const up=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      const tangent=new T.Vector3(up.y,-up.x,0).normalize();
      const other=new T.Vector3().crossVectors(up,tangent);
      return Array.from({length:sides},(_,k)=>{
        const angle=tau*k/sides;
        const rad=r*(1+.085*Math.sin(5*angle+i*.25));
        const pt=new T.Vector3(x,y,z).addScaledVector(tangent,rad*Math.cos(angle))
          .addScaledVector(other,rad*Math.sin(angle));
        return pt.toArray();
      });
    });
    for(let i=1;i<rings.length;i++)for(let k=0;k<sides;k++){
      const j=(k+1)%sides;
      layer.quad(rings[i-1][k],rings[i-1][j],rings[i][j],rings[i][k],
        new T.Color(color).multiplyScalar(.88+.17*rnd()),.17,.91);
    }
  }
  function crown(x,y,z,r){
    const d=Math.min(r,(gap(x,z)-1.05)*.67);
    if(d<.38)return;
    for(let j=0;j<4;j++){
      const a=j*1.97+.9*rnd(),c=Math.cos(a)*d,s=Math.sin(a)*d;
      const incline=[.38,.85,-.74,-.31][j],f=Math.sqrt(1-incline**2);
      const at=(u,v)=>[x+c*u-s*v*f,y+incline*d*v,z+s*u+c*v*f];
      leaves.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1),[0xf9efaa,0xecf6bd,0xd8ee97,0xffffcc][j]);
    }
  }
  for(const [x,z,dx,dz,s] of streetTrees){
    const base=layout.ground(x,z),X=x+dx,Z=z+dz;
    shadow(x,z,2.28,2.28,base+.011);
    pole(0x4f3a24,x,base+.038,z,.91,.06,.91);
    for(const k of [-1,1]){
      stone(0xa89b80,x+k*.45,base+.048,z,.106,.092,1);
      stone(0xaa9e88,x,base+.048,z+k*.45,.8,.092,.104);
    }
    const foot=[x,base-.02,z,.263*s],joint=[x+.036*dx,base+2.84,z+.036*dz,.155*s];
    stem(wood,[foot,[x,base+.29,z,.207*s],[x-.02,base+1.32,z+.02,.176*s],joint],12,0x795c47);
    for(let i=0;i<6;i++){
      const a=i*tau/6+rnd()*.37,u=Math.cos(a),v=Math.sin(a);
      stem(limbs,[[x+.39*u,base+.057,z+.39*v,.035],[x+.24*u,base+.136,z+.24*v,.069],
        [x+.14*u,base+.43,z+.14*v,.054]],6,0x79553a);
    }
    const top=base+5.28+s*.43;
    const fork=[x+dx*.28,base+3.85,z+dz*.28,.142*s];
    stem(limbs,[joint,fork,[x+dx*.62,top-.94,z+dz*.63,.128*s],[X,top,Z,.082*s]],10,0x855e3f);
    crown(X,top+.36,Z,1.57*s);
    // Branches turn into free space instead of being clipped by buildings.
    for(let i=0;i<9;i++){
      const a=i*2.4+.4*rnd(),dist=(1.65+rnd()*1.95)*s;
      let reach=dist;
      const du=Math.cos(a),dv=Math.sin(a);
      while(reach>.42 && gap(X+du*reach,Z+dv*reach)<2.32)reach-=.19;
      if(reach<=.42)continue;
      const tx=X+du*reach,tz=Z+dv*reach,ty=top+.54+rnd()*1.38;
      const from=i%3===0?fork:[X,top,Z,.079*s];
      const mx=from[0]*.36+tx*.64,mz=from[2]*.36+tz*.64;
      if(gap(mx,mz)<1.25)continue;
      const branch=[mx,ty-.87,mz,.058*s];
      stem(limbs,[[...from.slice(0,3),.09*s],branch,[tx,ty,tz,.019]],7,0x805b3b);
      crown(tx,ty,tz,(1.23+rnd()*.76)*s);
      const sx=mx-.72*dv,sz=mz+.72*du;
      if(gap(sx,sz)>2){
        stem(limbs,[[mx,ty-.87,mz,.041],[sx,ty-.49,sz,.013]],5,0x704b35);
        crown(sx,ty-.49,sz,1.08*s);
      }
    }
  }
}
