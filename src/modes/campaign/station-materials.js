// Shared rolling-stock / cargo drone finishes. Generated once per STATION,
// including in the single-file playtest. All distances here are in metres.
import * as T from 'three';
import {mergeGeometries} from '../../../vendor/BufferGeometryUtils.js';
import {paint} from './scenario-scenery.js';

export const sides=[-1,1];
export function mount(parent,name,x=0,y=0,z=0){
  const g=new T.Group();
  g.position.set(x,y,z);g.name=name;parent.add(g);return g;
}

// A soft reflection of the tiled platform and the fluorescent light banks.
// This map only lights the vehicles; the rest of the arena keeps its own lighting.
function concourse(){
  const map=paint(1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [at,color] of [[0,'#8ca1af'],[.21,'#344553'],[.38,'#182538'],[.47,'#506677'],
      [.55,'#192530'],[.82,'#546067'],[1,'#18202b']])g.addColorStop(at,color);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<16;i++){
      const x=i*64;c.fillStyle='#13212e';c.fillRect(x,205,7,88);
      c.fillStyle=i%4?'#91aabb':'#ffe0ac';c.fillRect(x+10,227,39,22);
      c.fillStyle='#0d575f';c.fillRect(x,255,63,8);
      c.fillStyle='#cda864';c.fillRect(x,276,63,3);
    }
    for(let i=0;i<8;i++){
      const x=128*i;
      c.fillStyle=i%3?'#edffff':'#ffe8c6';
      c.fillRect(x+7,89,114,21);c.fillRect(x+3,170,120,8);
      c.fillRect(x+13,189,5,75);c.fillRect(x+12,315,88,2);
    }
  });
  map.mapping=T.EquirectangularReflectionMapping;
  return map;
}

// Packed PBR map. Green is surface roughness, blue is metalness and red
// carries fine height variations. The same UV scale is used on adjacent parts.
function surface(kind){
  const size=256,data=new Uint8Array(size*size*4);
  let seed=19531;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
  for(let y=0;y<size;y++){
    const streak=rand();
    for(let x=0;x<size;x++){
      const i=4*(y*size+x),speck=rand();
      const weave=((x>>2)^(y>>2))&1?Math.sin(x*Math.PI/2):Math.sin(y*Math.PI/2);
      const value=kind==='carbon'?weave*.36+speck*.24:kind==='alloy'?streak*.65+speck*.32:speck*.46;
      data[i]=128+value*124;
      data[i+1]=191+value*100;
      data[i+2]=240+value*24;data[i+3]=255;
    }
  }
  const map=new T.DataTexture(data,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}

export function finishes(){
  const envMap=concourse();
  const coat=surface('paint'),brush=surface('alloy'),weave=surface('carbon');
  function material(name,metalness,roughness,map,bumpScale,envMapIntensity=1){
    const mat=new T.MeshStandardMaterial({name,vertexColors:true,metalness,roughness,envMap,envMapIntensity});
    if(map)Object.assign(mat,{metalnessMap:map,roughnessMap:map,bumpMap:map,bumpScale});
    return mat;
  }
  const basic=new T.MeshBasicMaterial({name:'Light',vertexColors:true});
  const paint=material('Satin enamel',.24,.43,coat,.0019,.88);
  const alloy=material('Brushed stainless steel',.81,.46,brush,.0027,1.3);
  const carbon=material('Carbon composite',.27,.65,weave,.004,.61);
  const gasket=material('Rubber',.04,.82,null,0,.28);
  const glass=material('Optical glass',.54,.135,null,0,1.36);
  return {paint,alloy,carbon,gasket,glass,basic};
}

// A low-poly fillet keeps a broad, perfectly flat middle on each face.
// One or two segments around a bevel suffice at first-person distances.
function fillet(w,h,d,r,n){
  if(!r)return new T.BoxGeometry(w,h,d);
  r=Math.min(w/2,h/2,d/2,r);
  const size=[w,h,d],count=n*2+1;
  const g=new T.BoxGeometry(w,h,d,count,count,count);
  const {position:p,normal}=g.attributes;
  const v=new T.Vector3(),core=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    for(let a=0;a<3;a++){
      const k=v.getComponent(a),s=Math.sign(k),half=size[a]/2;
      const step=Math.round((half-Math.abs(k))*count/size[a]);
      core.setComponent(a,s*(half-r));
      v.setComponent(a,s*(n-step)/n);
    }
    v.normalize();
    normal.setXYZ(i,v.x,v.y,v.z);
    core.addScaledVector(v,r);p.setXYZ(i,core.x,core.y,core.z);
  }
  return g;
}

export function trim(parent,mats){
  const batches=new Map();
  function add(g,mat,color,x=0,y=0,z=0,rot=null){
    if(rot)g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rot)));
    g.translate(x,y,z);
    const p=g.attributes.position;
    const rgb=new Float32Array(p.count*3),col=new T.Color(color);
    let uv=g.attributes.uv;
    if(!uv){uv=new T.BufferAttribute(new Float32Array(p.count*2),2);g.setAttribute('uv',uv);}
    for(let i=0;i<p.count;i++){
      col.toArray(rgb,i*3);
      if(mat.bumpMap){
        const scale=mat===mats.carbon?6:1.16;
        uv.setXY(i,(p.getZ(i)+p.getX(i)*.83)*scale,(p.getY(i)+p.getX(i)*.12+p.getZ(i)*.008)*scale);
      }
    }
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    if(!g.index)g.setIndex(Array.from({length:p.count},(_,i)=>i));
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(g);
  }
  function box(mat,color,x,y,z,w,h,d,r=0,rot=null,n=1){
    add(fillet(w,h,d,r,n),mat,color,x,y,z,rot);
  }
  function cylinder(mat,color,x,y,z,r,h,rot=null,segments=16,top=r){
    add(new T.CylinderGeometry(top,r,h,segments),mat,color,x,y,z,rot);
  }
  function bar(mat,color,a,b,r,segments=8){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start);
    const center=start.addScaledVector(axis,.5);
    const g=new T.CylinderGeometry(r,r,axis.length(),segments);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()));
    add(g,mat,color,...center.toArray());
  }
  // Rounded, flush inset, with undistorted UVs for lenses, livery and labels.
  function panel(mat,color,x,y,z,w,h,r,ry=0,tilt=0){
    const shape=new T.Shape(),a=w/2,b=h/2;
    r=Math.min(r,a,b);shape.moveTo(-a+r,-b);
    shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r);shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);
    shape.lineTo(-a+r,b);shape.quadraticCurveTo(-a,b,-a,b-r);shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b);
    const g=new T.ShapeGeometry(shape,4),{position:p,uv}=g.attributes;
    for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/w,p.getY(i)/h+.5);
    add(g,mat,color,x,y,z,[tilt,ry,0,'YXZ']);
  }
  function finish(){
    for(const [mat,gs] of batches){
      const mesh=new T.Mesh(mergeGeometries(gs),mat);
      mesh.name=mat.name;parent.add(mesh);
      for(const g of gs)g.dispose();
    }
    batches.clear();
  }
  return {add,box,cylinder,bar,panel,finish};
}
