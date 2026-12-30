import * as T from 'three';
import {distance} from '../../maps/arena.js';
import {attacks} from './scenario-stages.js';
import {paint} from './scenario-scenery.js';

// Draw each decal once. Scrolling UVs indicate direction, even on a long lane.
const shoePrint=()=>paint(256,256,c=>{
  c.translate(128,128);
  c.fillStyle='#071b27d9';c.beginPath();c.arc(0,0,108,0,Math.PI*2);c.fill();
  c.strokeStyle='white';c.lineWidth=5;
  for(let i=0;i<4;i++){
    c.beginPath();c.arc(0,0,105,.08,1.49);c.stroke();
    c.fillStyle='white';c.fillRect(-3,-126,6,31);c.rotate(Math.PI/2);
  }
  for(const k of [-1,1]){
    c.save();c.translate(k*32,k*12);c.rotate(k*.16);
    c.beginPath();c.moveTo(-16,16);c.bezierCurveTo(-46,-84,46,-84,16,16);c.closePath();c.fill();
    c.beginPath();c.moveTo(-15,23);c.lineTo(15,23);c.bezierCurveTo(20,66,-20,66,-15,23);c.fill();
    c.restore();
  }
});
const trail=()=>paint(128,256,c=>{
  c.strokeStyle='white';c.lineWidth=14;c.lineJoin='round';
  c.beginPath();c.moveTo(13,28);c.lineTo(64,70);c.lineTo(115,28);c.stroke();
  c.fillStyle='#ffffffaa';c.fillRect(56,105,16,115);
});
const arrow=()=>paint(128,256,c=>{
  c.fillStyle='white';c.strokeStyle='#071927';c.lineWidth=5;
  c.beginPath();c.moveTo(49,2);c.lineTo(79,2);c.lineTo(79,155);
  c.lineTo(124,128);c.lineTo(64,249);c.lineTo(4,128);c.lineTo(49,155);
  c.closePath();c.fill();c.stroke();
});

export function baitView(scene){
  const group=new T.Group();scene.add(group);
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  function decal(map,geometry=plane){
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    group.add(mesh);mesh.renderOrder=3;return mesh;
  }
  const lane=decal(trail()),stand=decal(shoePrint()),escape=decal(arrow());
  const {radius,halfAngle}=attacks.Cleave;
  const fan=decal(null,new T.RingGeometry(radius-.078,radius,56,1,-Math.PI/2-halfAngle,2*halfAngle).rotateX(-Math.PI/2));
  const halo=decal(null,new T.RingGeometry(.92,1,48).rotateX(-Math.PI/2));
  const scroll=lane.material.map;
  scroll.wrapT=T.RepeatWrapping;
  function strip(mesh,a,b,width,y){
    const length=distance(a,b);
    mesh.position.set((a.x+b.x)/2,y,(a.z+b.z)/2);
    mesh.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
    mesh.scale.set(width,1,Math.max(.01,length));
    return length;
  }
  return (t,g)=>{
    group.visible=!!g?.from;
    if(!group.visible)return;
    const pulse=.5+.5*Math.sin(t*6);
    const color=g.locked?0xfffaf1:g.state==='ready'?0x65ffd7:0xffc25d;
    lane.visible=!g.locked||!!g.goal;
    const length=strip(lane,g.from,g.end,g.locked?.26:.4,.059);
    scroll.repeat.y=Math.max(1,length/1.38);scroll.offset.y=t*(g.locked?2.8:1.03)%1;
    lane.material.color.setHex(color);lane.material.opacity=g.locked?.96:.82;
    fan.visible=g.sweep!=null;
    if(fan.visible){
      fan.position.set(g.from.x,.053,g.from.z);fan.rotation.y=g.sweep;
      fan.material.color.setHex(color);fan.material.opacity=.59+.23*pulse;
    }
    stand.visible=halo.visible=g.state==='place';
    if(stand.visible){
      stand.position.set(g.stand.x,.072,g.stand.z);
      stand.rotation.y=lane.rotation.y;stand.scale.setScalar(1.69);
      stand.material.color.setHex(0x69ffeb);
      halo.position.copy(stand.position);halo.scale.setScalar(.87+.15*pulse);
      halo.material.color.setHex(0x64ffdd);halo.material.opacity=.84-.59*pulse;
    }
    escape.visible=!!g.dodge;
    if(g.dodge){
      strip(escape,g.player,g.dodge,.85,.088);
      escape.material.color.setHex(0x7affea);
    }
  };
}
