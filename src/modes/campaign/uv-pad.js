import * as T from 'three';
import {paint} from './scenario-scenery.js';
import {uv} from './scenario-stages.js';

const tau=Math.PI*2;
export function pad(scene,p,i){
  const r=uv.radius,group=new T.Group();
  group.position.set(p.x,.012,p.z);group.rotation.x=-Math.PI/2;scene.add(group);
  const map=paint(512,512,c=>{
    c.translate(256,256);c.fillStyle='#112033';c.fillRect(-256,-256,512,512);
    c.strokeStyle='#9579df';c.lineWidth=3;
    for(const rad of [147,154,222,248]){c.beginPath();c.arc(0,0,rad,0,tau);c.stroke();}
    c.fillStyle='#eee8ff';c.textAlign='center';c.font='900 108px sans-serif';c.fillText(i?'B':'A',0,70);
    c.font='900 44px sans-serif';c.fillText('UV',0,-41);
    for(let j=0;j<60;j++){
      c.fillStyle=j%5?'#706293':'#b5acff';c.fillRect(-3,-216,6,j%5?21:49);c.rotate(tau/60);
    }
  });
  const face=new T.Mesh(new T.CircleGeometry(r,72),new T.MeshBasicMaterial({map}));
  group.add(face);
  function ring(a,b,y,color){
    const m=new T.Mesh(new T.RingGeometry(a,b,96),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    m.position.z=y;group.add(m);return m;
  }
  const rim=ring(r-.076,r,.013,0xaf84ff),fill=ring(r-.215,r-.11,.014,0xf6ffff);
  const wave=ring(.972,1,.04,0x7dbbff);
  wave.material.transparent=true;wave.material.depthWrite=false;wave.material.blending=T.AdditiveBlending;
  const column=new T.Mesh(new T.CylinderGeometry(r,r,.8,64,1,true),new T.MeshBasicMaterial({
    map:paint(8,64,c=>{
      const g=c.createLinearGradient(0,0,0,64);g.addColorStop(0,'#af7fff00');g.addColorStop(1,'#af7fffad');
      c.fillStyle=g;c.fillRect(0,0,8,64);
    }),blending:T.AdditiveBlending,depthWrite:false,transparent:true,side:T.DoubleSide
  }));
  column.rotation.x=Math.PI/2;column.position.z=.4;group.add(column);
  return (time,lamp)=>{
    const ready=lamp?.index===i&&!lamp.cooldown;
    face.material.color.setScalar(ready?1:.32);
    rim.material.color.setHex(ready?0xecdfff:0x594579);
    column.visible=ready;
    column.material.opacity=.74+.24*Math.sin(time*5);
    fill.visible=ready&&lamp.progress>0;
    if(fill.visible)fill.geometry.setDrawRange(0,6*Math.ceil(96*lamp.progress/uv.charge));
    const age=lamp?.active?uv.expose-lamp.active:Infinity;
    wave.visible=age<1.1&&lamp.index===i;
    if(wave.visible){wave.scale.setScalar(r+age*34);wave.material.opacity=1-age/1.1;}
  };
}
