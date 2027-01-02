import * as T from '../../vendor/three.module.min.js';
import {generator} from './breach-geometry.js';
import {walls,yard} from './breach-layout.js';

function skin(parent,material,name){
  const positions=[],indices=[],uv=[],colors=[];
  function add(x,y,z,u,v,l){
    positions.push(x,y,z);uv.push(u,v);colors.push(l*.88,l*.94,l);
    return positions.length/3-1;
  }
  function finish(){
    const g=new T.BufferGeometry();
    for(const [key,array,size] of [['position',positions,3],['uv',uv,2],['color',colors,3]]){
      g.setAttribute(key,new T.Float32BufferAttribute(array,size));
    }
    g.setIndex(indices);g.computeVertexNormals();
    const mesh=new T.Mesh(g,material);mesh.name=name;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  return {add,indices,finish};
}
export function accumulation(world,roof,mats){
  const rng=generator(9973);
  const bank=skin(world,mats.snow,'Packed snow / leeward edges');
  function snowbank(x,y,z,angle,len,w,h){
    const a=Math.cos(angle),b=Math.sin(angle),count=Math.ceil(len*2.6);
    const seed=rng()*60;
    for(let i=0;i<=count;i++){
      const u=i/count,k=(u-.5)*len;
      const envelope=Math.pow(Math.sin(Math.PI*u),.37);
      const H=h*envelope*(.81+.16*Math.sin(k*2+seed)+rng()*.12);
      const W=w*envelope*(.83+.18*Math.cos(k*3+seed)+rng()*.2);
      for(let j=0;j<5;j++){
        const t=j/4,offset=W*t-.035;
        const down=Math.pow(1-t,1.36);
        const id=bank.add(x+a*k-b*offset,y+H*(down+.066*Math.sin(Math.PI*t)+rng()*.04)-.029,
          z+b*k+a*offset,k/3,t*.37,.54+.37*Math.sin(t*2.6)+rng()*.1);
        if(i&&j)bank.indices.push(id-6,id-5,id,id-6,id,id-1);
      }
    }
  }
  for(const [x,z,w,d,top,k,y] of walls){
    if(k==='fence'&&d>w){
      const long=d/Math.ceil(d/7.5);
      for(let i=0;i<d/long;i++){
        snowbank(x-Math.sign(x)*w/2,y,z-d*.5+(i+.5)*long,Math.sign(x)*Math.PI/2,long+.36,1.2+rng()*.8,.28+rng()*.31);
      }
    }
    if((k==='cargo'||k==='container'||k==='barrier'||k==='pier')&&(z< -30||z>52||z>2&&z<38)){
      const low=k==='barrier';
      for(const s of [-1,1]){
        snowbank(x,y,z+s*d/2,s>0?0:Math.PI,w+.36,low?.38:.64,low?.13:.31);
        if(!low)snowbank(x+s*w/2,y,z,-s*Math.PI/2,d+.36,.55,.31);
      }
    }
  }
  for(let s of [-1,1]){
    for(const z of [-73.45,-30.55])for(const x of [10,18,26]){
      snowbank(x*s,yard,z,z< -50?0:Math.PI,7.6,.82,.32);
    }
    snowbank(s*8,0,2.54,0,7,.94,.39);
    snowbank(s*17.5,0,37.45,Math.PI,9,.74,.43);
  }
  bank.finish();
  const ice=skin(roof,mats.snow,'Rime / roof lips');
  function drip(x,y,z){
    const radius=.016+rng()*.055,h=.1+Math.pow(rng(),2)*.47;
    const tip=ice.add(x,y-h,z,.25,.16,.76);
    for(let j=0;j<6;j++){
      const a=j*Math.PI/2.5;
      const id=ice.add(x+radius*Math.cos(a),y,z+radius*Math.sin(a),.1*j,0,.81+rng()*.18);
      if(j)ice.indices.push(tip,id-1,id);
    }
  }
  for(const [x,y,z,w] of [[-2.6,7.48,52.62,7.8],[0,8.1,2.65,7.4],[-19,7.04,11.94,8.4],[19,5.64,11.94,8.4],[0,7.54,-73.25,9.1],[0,6.8,37.39,9]]){
    for(let i=0;i<w*9;i++){
      const f=rng()-.5;
      if(Math.abs(f)<.32&&z===52.62)continue;
      drip(x+f*w,y,z+.035*rng());
    }
  }
  ice.finish();
}
// Section across the canopy. Fabric dips between the seven metal hoops.
export function canvasCover(truck,mats){
  const fabric=skin(truck,mats.canvas,'Cargo canopy / canvas'),snow=skin(truck,mats.snow,'Snow / canopy');
  const path=[[-1.414,2.11],[-1.421,2.46],[-1.417,2.9],[-1.404,3.24],[-1.327,3.4],[-1.14,3.51],[-.63,3.59],[0,3.62],[.63,3.59],[1.14,3.51],[1.327,3.4],[1.404,3.24],[1.417,2.9],[1.421,2.46],[1.414,2.11]];
  for(let i=0;i<=42;i++){
    const z=i/42*4.86-1.28,dip=Math.sin(i/7*Math.PI)**2;
    for(let j=0;j<path.length;j++){
      const [x,y]=path[j],crease=(.037+.016*Math.sin(11*j+i*.71))*dip;
      const px=x*(1-crease*.67),py=y-crease*Math.max(0,y-2.55);
      const n=fabric.add(px,py,z,j/8,i/19,.63+.24*Math.sin(j*.224)-.07*dip);
      if(i&&j)fabric.indices.push(n-16,n-1,n,n-16,n,n-15);
      if(j<4||j>10)continue;
      const k=snow.add(px,py+.032+.017*Math.sin(3*i+j),z,j*.13,i*.04,.84+.1*Math.sin(j));
      if(i&&j>4)snow.indices.push(k-8,k-1,k,k-8,k,k-7);
    }
  }
  fabric.finish().castShadow=true;snow.finish();
}
