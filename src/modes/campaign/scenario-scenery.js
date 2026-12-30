import * as T from 'three';
import {mergeGeometries} from '../../../vendor/BufferGeometryUtils.js';

export function paint(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
// Batch opaque and emissive parts separately. Maps own all of their textures.
export function scenery(scene){
  const solid=[],lit=[];
  function box(x,y,z,w,h,d,color,ry=0,rz=0,glow=false){
    const g=new T.BoxGeometry(w,h,d).rotateZ(rz).rotateY(ry).translate(x,y,z);
    batch(g,color,glow);
  }
  function cylinder(x,y,z,r,h,color,rx=0,rz=0,glow=false,top=r){
    batch(new T.CylinderGeometry(top,r,h,16).rotateX(rx).rotateZ(rz).translate(x,y,z),color,glow);
  }
  function batch(g,color,glow){
    const col=new T.Color(color),rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)col.toArray(rgb,i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));(glow?lit:solid).push(g);
  }
  const plane=new T.PlaneGeometry(1,1),signs=new Map();
  function sign(x,y,z,rot,w,h,txt,bg,fg){
    const key=txt+bg+fg;
    if(!signs.has(key)){
      const map=paint(512,128,(c,w,h)=>{
        c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=fg;
        c.font='900 86px sans-serif';c.textAlign='center';c.fillText(txt,w/2,96,466);
        c.strokeStyle=fg;c.lineWidth=4;c.strokeRect(6,6,500,116);
      });
      signs.set(key,new T.MeshBasicMaterial({map,color:txt.startsWith('GATE')?0xffe4dd:0xaec5e4}));
    }
    const m=new T.Mesh(plane,signs.get(key));m.scale.set(w,h,1);m.position.set(x,y,z);m.rotation.y=rot;scene.add(m);return m;
  }
  const halo=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [f,a] of [[0,1],[.12,.4],[.5,.09],[1,0]])g.addColorStop(f,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  function light(x,y,z,color,size){
    const lamp=new T.Sprite(new T.SpriteMaterial({map:halo,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    lamp.position.set(x,y,z);lamp.scale.set(size,size,1);scene.add(lamp);return lamp;
  }
  function finish(){
    for(const [gs,mat] of [[solid,new T.MeshLambertMaterial({vertexColors:true})],[lit,new T.MeshBasicMaterial({vertexColors:true})]]){
      if(!gs.length){mat.dispose();continue;}
      const m=new T.Mesh(mergeGeometries(gs),mat);scene.add(m);gs.forEach(g=>g.dispose());
    }
  }
  return {box,cylinder,sign,light,finish};
}
