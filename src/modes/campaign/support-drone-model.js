// Local +Z is the nose. Dimensions below are millimetres, returned rig in metres.
import * as T from '../../../vendor/three.module.min.js';
import {mergeGeometries} from '../../../vendor/BufferGeometryUtils.js';

const tau=2*Math.PI;
const templates=new Map();

function livery(medic){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  const ink=medic?'#203648':'#f5f3e8',trim=medic?'#008679':'#ff9315';
  c.fillStyle=medic?'#ecf2f1':'#343f4c';c.fillRect(0,0,512,512);
  c.fillStyle=trim;
  if(medic){
    c.fillRect(0,244,512,26);
    c.fillRect(140,0,232,512);c.fillStyle='#f5faf7';c.fillRect(149,0,214,512);
    c.fillStyle=trim;c.fillRect(228,145,56,174);c.fillRect(169,204,174,56);
  }else{
    c.fillRect(0,0,98,512);c.fillRect(414,0,98,512);
    for(const dy of [0,39]){
      c.beginPath();c.moveTo(157,309+dy);c.lineTo(256,349+dy);c.lineTo(355,309+dy);
      c.lineWidth=19;c.strokeStyle=trim;c.stroke();
    }
    c.fillStyle=ink;c.font='900 121px sans-serif';c.textAlign='center';c.fillText('09',256,270);
  }
  c.fillStyle=ink;c.font='bold 22px monospace';c.textAlign='center';
  c.fillText(medic?'SF   /   M-02':'SF   /   A-09',256,106);
  for(const x of [65,447]){
    c.save();c.translate(x,260);c.rotate(Math.PI/2);
    c.fillStyle=medic?'#152838':'#232c32';
    for(let i=0;i<18;i++)c.fillRect(-135+i*5,-14,i%3+1,28);
    c.font='bold 17px monospace';c.textAlign='left';c.fillText('OUTBREAK',-34,6);
    c.restore();
  }
  // Fine paint grain in the albedo, larger chips only along the outer rails.
  let seed=71;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<48000;i++){
    const x=rnd()*512,y=rnd()*512;
    c.fillStyle=rnd()>.5?'#0d122811':'#fffffb14';
    c.fillRect(x,y,1.6,1.3);
    if(i<140&&(x<77||x>435)){
      c.fillStyle='#b1bfca70';c.fillRect(x,y,1+rnd()*2,rnd()*12);
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// Rounded planform with a double bevel, one UV island across the upper deck.
function shell(w,h,d,r,b){
  const shape=new T.Shape(),x=w/2,z=d/2;
  shape.moveTo(-x+r,-z);shape.lineTo(x-r,-z);
  shape.quadraticCurveTo(x,-z,x,-z+r);shape.lineTo(x,z-r);
  shape.quadraticCurveTo(x,z,x-r,z);shape.lineTo(-x+r,z);
  shape.quadraticCurveTo(-x,z,-x,z-r);shape.lineTo(-x,-z+r);
  shape.quadraticCurveTo(-x,-z,-x+r,-z);
  const geo=new T.ExtrudeGeometry(shape,{depth:h-2*b,bevelThickness:b,bevelSize:b,bevelSegments:2,curveSegments:4});
  geo.translate(0,0,b-h/2).rotateX(-Math.PI/2);
  const {uv,position}=geo.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+position.getX(i)/(w+2*b),.5-position.getZ(i)/(d+2*b));
  return geo;
}
function build(medic){
  const rig=new T.Group(),batches=new Map();
  const paint=new T.MeshStandardMaterial({vertexColors:true,metalness:.23,roughness:.39});
  const alloy=new T.MeshStandardMaterial({vertexColors:true,metalness:.64,roughness:.29});
  const deck=new T.MeshStandardMaterial({map:livery(medic),vertexColors:true,roughness:.36,metalness:.18});
  const lit=new T.MeshBasicMaterial({vertexColors:true});
  const dark=0x182332,black=0x080f17,steel=0x8194a4,body=medic?0xd8e3e6:0x3c485a;
  const trim=medic?0x00a399:0xfa8516,led=medic?0x38ffdb:0xff6814;
  const add=(geo,mat,col,x,y,z,rx=0,ry=0,rz=0)=>{
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const n=geo.attributes.position.count,colors=new Float32Array(n*3),rgb=new T.Color(col);
    for(let i=0;i<n;i++)rgb.toArray(colors,i*3);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(geo.index?geo.toNonIndexed():geo);
  };
  const slab=(w,h,d,r,b,...args)=>add(shell(w,h,d,r,b),...args);
  const bar=(w,h,d,...args)=>add(new T.BoxGeometry(w,h,d),...args);
  const cyl=(r,h,...args)=>add(new T.CylinderGeometry(r,r,h,24),...args);
  const ring=(r,t,...args)=>add(new T.TorusGeometry(r,t,6,36),...args);
  const front=Math.PI/2;
  const nose=medic?107:119;
  // Split composite carapace, gasket, battery pack and armature.
  slab(173,71,nose*2,medic?70:36,8,paint,dark,0,1,0);
  slab(151,30,186,medic?63:27,7,alloy,0x415264,0,-35,-5);
  slab(164,14,193,medic?68:29,4,paint,trim,0,32,-6);
  slab(164,25,191,medic?68:29,7,deck,0xffffff,0,48,-7);
  slab(120,17,39,14,4,paint,body,0,30,nose-14,.16);
  slab(104,38,31,12,5,paint,black,0,-1,nose-3);
  slab(105,58,30,13,5,paint,body,0,0,-nose);
  for(let j=-3;j<=3;j++)bar(8,29,4,alloy,black,j*12,2,-nose-20,-.04);
  for(const side of [-1,1]){
    const x=side*179;
    slab(115,31,63,21,6,alloy,0x596b76,side*110,3,-12,0,-side*.18);
    slab(34,70,148,16,6,paint,body,side*81,-1,18,0,-side*.08);
    slab(25,12,86,10,4,paint,trim,side*82,35,15,0,-side*.08);
    for(let i=0;i<5;i++)bar(19,4,5,alloy,black,side*(84-i*.9),43,-7+i*11,0,-side*.16);
    for(const z of [-60,54]){
      cyl(4,3,alloy,steel,side*57,61,z);
      cyl(1.8,3,paint,black,side*57,62,z);
    }
    // Twin shrouded fans. The blade clusters rotate independently.
    const z=medic?-22:-37;
    ring(77,12,paint,body,x,9,z,front);
    ring(77,9,paint,dark,x,-3,z,front);
    ring(77,3,alloy,steel,x,19,z,front);
    ring(70,2.2,lit,led,x,15,z,front);
    ring(86,2,paint,trim,x,3,z,front);
    for(let j=0;j<3;j++){
      const a=j*tau/3;
      bar(9,6,62,alloy,0x415061,x+38*Math.sin(a),-2,z+38*Math.cos(a),0,a);
    }
    cyl(20,27,alloy,dark,x,9,z);
    cyl(16,5,paint,trim,x,24,z);
    cyl(8,6,alloy,steel,x,26,z);
    cyl(4,2,lit,led,x,30,z);
    const blades=[];
    for(let j=0;j<9;j++){
      const a=j*tau/9;
      blades.push(new T.BoxGeometry(15,2,48).rotateZ(side*.32).rotateY(.24*side).translate(0,0,41).rotateY(a));
    }
    const fan=new T.Mesh(mergeGeometries(blades),new T.MeshStandardMaterial({color:0x253445,roughness:.48,metalness:.3}));
    fan.position.set(x,8,z);rig.add(fan);fan.name=side>0?'rotorR':'rotorL';
    // Running lights and protected range finders.
    cyl(10,12,alloy,steel,side*39,0,nose+12,front);
    cyl(8,13,paint,black,side*39,0,nose+13,front);
    cyl(5,14,lit,led,side*39,0,nose+14,front);
    bar(7,10,35,lit,led,side*103,4,48,0,-side*.08);
    if(!medic){
      slab(54,48,131,13,6,paint,dark,side*62,-37,46);
      cyl(23,83,alloy,steel,side*62,-37,108,front);
      cyl(24,47,paint,0x303946,side*62,-37,116,front);
      cyl(22,8,paint,trim,side*62,-37,144,front);
      cyl(17,59,alloy,0x49535d,side*62,-37,162,front);
      for(const j of [0,1,2])cyl(20,4,alloy,steel,side*62,-37,155+j*9,front);
      cyl(20,15,paint,dark,side*62,-37,191,front);
      ring(14,3,alloy,steel,side*62,-37,199);
      cyl(12,4,paint,black,side*62,-37,198,front);
      ring(7,1.8,lit,led,side*62,-37,200);
    }else{
      // Diffuser cartridges on sprung mounts.
      cyl(22,49,alloy,dark,side*70,-35,42);
      cyl(23,27,paint,0x007c75,side*70,-42,42);
      for(let i=0;i<3;i++)cyl(23.5,4,lit,led,side*70,-34-i*9,42);
      cyl(25,10,paint,body,side*70,-60,42);
    }
  }
  if(medic){
    bar(12,36,5,lit,led,0,0,nose+19);
    bar(36,12,5,lit,led,0,0,nose+19);
    cyl(58,19,paint,dark,0,-50,-6);
    ring(49,5,lit,led,0,-60,-6,front);
    cyl(39,9,alloy,steel,0,-61,-6);
    cyl(32,6,lit,0xc0fff0,0,-66,-6);
  }else{
    cyl(28,24,alloy,steel,0,-1,nose+9,front);
    cyl(25,16,paint,black,0,-1,nose+16,front);
    ring(19,2,lit,led,0,-1,nose+25);
    cyl(14,6,alloy,0x802710,0,-1,nose+23,front);
    cyl(10,6,lit,led,0,-1,nose+24,front);
    cyl(6,6,lit,0xffe8a0,0,-1,nose+25,front);
  }
  for(const [m,parts] of batches)rig.add(new T.Mesh(mergeGeometries(parts),m));
  rig.scale.setScalar(.001);
  rig.name=medic?'Drone Trợ Thủ':'Drone Khai Hoả';
  return rig;
}
export function supportDrone(medic){
  if(!templates.has(medic))templates.set(medic,build(medic));
  const rig=templates.get(medic).clone();
  const a=rig.getObjectByName('rotorR'),b=rig.getObjectByName('rotorL');
  rig.spin=t=>{a.rotation.y=t*21;b.rotation.y=-t*21;};
  return rig;
}
