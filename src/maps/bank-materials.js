import * as T from '../../vendor/three.module.min.js';
import {GLTFLoader} from '../../vendor/GLTFLoader.js';
import {batch} from './map-geometry.js';
import {halfWidth,halfLength} from './bank-layout.js';

export async function bankMaterials() {
  const names=['marble','paving','paving-n','walnut','panel','panel-n','satin','rug'];
  const images=new T.TextureLoader();
  async function load(loader,path) {
    const url='./assets/'+path+'?v=aurelia2';
    try {return await loader.loadAsync(url);}
    catch {return loader.loadAsync(url+'&retry=1');}
  }
  const [kit,...loaded]=await Promise.all([
    load(new GLTFLoader(),'models/HeistKit.glb'),
    ...names.map(name=>load(images,'textures/heist/'+name+'.webp')),
    document.fonts.load('800 32px "Be Vietnam"').catch(()=>{})
  ]);
  const maps={},parts={};
  names.forEach((name,i)=>{
    const map=maps[name]=loaded[i];
    if(!name.endsWith('-n')) map.colorSpace=T.SRGBColorSpace;
    if(name!=='rug') map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=4;
  });
  kit.scene.traverse(o=>{
    if(!o.isMesh) return;
    const g=parts[o.name]=o.geometry,p=g.attributes.position;
    const uv=new Float32Array(p.count*2);
    for(let i=0;i<p.count;i++) {
      uv[2*i]=p.getX(i)+p.getY(i);
      uv[2*i+1]=p.getZ(i)+p.getY(i);
    }
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
  });
  return {maps,parts};
}

export function bankLighting(world,sky,sun) {
  sky.color.setHex(0xfff4e1);
  sky.groundColor.setHex(0xa6b5ca);
  sky.intensity=1.94;
  sun.color.setHex(0xffdaaa);
  sun.intensity=1.32;
  sun.position.set(7,36,-12);
  world.fog=new T.FogExp2(0x4d555e,.012);
  world.background=new T.Color(0x172027);
  // Each pool stops within its own wing. The ceiling stays opaque.
  for(const [x,y,z,color,power,reach] of [
    [0,5.35,-32,0xffd598,46,15],[26,9.6,19.3,0xffc584,38,13],
    [-26.4,.5,13.35,0xc4eaff,32,12],[-26.5,-.5,22,0xffe1a6,12,6.6]
  ]) {
    const lamp=new T.PointLight(color,power,reach,1.8);
    lamp.position.set(x,y,z);
    world.add(lamp);
  }
}

// The same soft panels are reflected by the bevels of the brass, the
// brushed steel and the gold. No scene capture or per-frame cube render.
export function bankReflections() {
  const faces=Array.from({length:6},(_,i)=>{
    const c=document.createElement('canvas');
    c.width=c.height=128;
    const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,128);
    for(const [offset,color] of [[0,'#534d43'],[.31,'#d3e3ed'],[.42,'#938576'],[.62,'#322f30'],[1,'#78684f']])
      g.addColorStop(offset,color);
    ctx.fillStyle= i===2?'#e4d6c1':i===3?'#343437':g;
    ctx.fillRect(0,0,128,128);
    if(i!==3) for(const x of [18,35,89]) {
      ctx.fillStyle=i===1?'#c6e6fc':'#fff3de';
      ctx.fillRect(x,12,14,63);
      ctx.fillStyle='#292c32';ctx.fillRect(x+14,8,3,74);
    }
    return c;
  });
  const cube=new T.CubeTexture(faces);
  cube.colorSpace=T.SRGBColorSpace;cube.needsUpdate=true;
  return cube;
}

// Keep the scale of the stone, walnut and steel independent of wall size.
// Texture entire batches after the local prop transforms have been baked.
export function clad(scene,map,normalMap,size,solid=true) {
  const group=batch(scene,new T.MeshStandardMaterial({
    vertexColors:true,map,normalMap,roughness:.59,side:T.DoubleSide
  }),solid,false);
  const finish=group.finish;
  group.finish=()=>{
    const mesh=finish();
    mesh.userData.unlit=!solid;
    const {position:p,normal:n,uv,color}=mesh.geometry.attributes;
    for(let i=0;i<p.count;i++) {
      uv.setXY(i,(Math.abs(n.getX(i))>.6?p.getZ(i):p.getX(i))/size,
        (Math.abs(n.getY(i))>.6?p.getZ(i):p.getY(i))/size);
      // A recessed plinth and a soft gradient under the cornice.
      if(solid && Math.abs(n.getY(i))<.1 && p.getY(i)<-4.9)
        color.setXYZ(i,color.getX(i)*.59,color.getY(i)*.59,color.getZ(i)*.59);
    }
    return mesh;
  };
  return group;
}

// Bake contact shade around structural cores. A second UV set keeps the
// light anchored to the room across both flights of stairs and the lobby.
export function groundLight(mesh,layout) {
  const c=document.createElement('canvas'),scale=20;
  c.width=Math.ceil(2*halfWidth*scale);c.height=Math.ceil(2*halfLength*scale);
  const ctx=c.getContext('2d');
  ctx.fillStyle='#ddd';ctx.fillRect(0,0,c.width,c.height);
  ctx.translate(c.width/2,c.height/2);ctx.scale(scale,scale);
  for(const s of [-1,1]) for(let z=-37;z<34;z+=7) {
    ctx.save();ctx.translate(s*halfWidth,z);ctx.transform(-s,0,0,1,0,0);
    const light=ctx.createLinearGradient(0,0,12,0);
    light.addColorStop(0,'white');light.addColorStop(1,'#ffffff00');
    ctx.fillStyle=light;
    for(let i=-2;i<=2;i++) {
      ctx.beginPath();ctx.moveTo(0,i*.87);ctx.lineTo(0,i*.87+.76);
      ctx.lineTo(12,i*.87-3.1);ctx.lineTo(12,i*.87-3.86);ctx.fill();
    }
    ctx.restore();
  }
  ctx.shadowColor='#000e';ctx.fillStyle='#3e3e3e';
  for(const [x,z,w,d,,kind] of layout.walls) {
    if(kind!=='wall' && kind!=='column' && kind!=='barricade')continue;
    for(const blur of [27,8]) {
      ctx.shadowBlur=blur;
      ctx.fillRect(x-w/2,z-d/2,w,d);
    }
  }
  const p=mesh.geometry.attributes.position;
  const uv=new T.BufferAttribute(new Float32Array(p.count*2),2);
  for(let i=0;i<p.count;i++) uv.setXY(i,.5+p.getX(i)*scale/c.width,.5-p.getZ(i)*scale/c.height);
  mesh.geometry.setAttribute('uv1',uv);
  const ao=new T.CanvasTexture(c);ao.channel=1;
  mesh.material.aoMap=ao;mesh.material.aoMapIntensity=.92;
}
