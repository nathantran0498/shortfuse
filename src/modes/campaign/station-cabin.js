// Passenger saloon and driving desks share the exterior's coordinate system.
// The passenger floor is at .68 m. Nothing crosses the aisle below 2.67 m.
import * as T from 'three';
import {paint} from './scenario-scenery.js';
import {sides} from './station-materials.js';

const dark=0x182a35,graphite=0x354854,steel=0x9eafb3,porcelain=0xe6e6d9,
  gold=0xffb337,lagoon=0x00848a,amber=0xe89129,warm=0xfff2cd;
const half=Math.PI/2;
function fabric(){
  const map=paint(128,128,(c,w,h)=>{
    c.fillStyle='#ededed';c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=4){
      c.fillStyle='#13293438';c.fillRect(0,y,w,1);
      for(let x=0;x<w;x+=8){
        c.fillStyle='#ffffff98';c.fillRect(x+y%8,y+1,2,2);
        c.fillStyle='#18323f24';c.fillRect(x+2+y%8,y+1,2,3);
      }
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return new T.MeshStandardMaterial({name:'Woven seat inserts',map,roughness:.91,vertexColors:true});
}

// Keep the floor and headliner inside the tapered ends of the car.
function taper(geometry,tip){
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const z=Math.abs(p.getZ(i));
    if(z>5.81)p.setX(i,p.getX(i)*(1-.095*(z-5.81)/(tip-5.81)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function flooring(kit){
  // Centre aisle and non-slip mat, with recessed service panels and contact
  // darkening underneath the seat bases. UVs are independent of car scale.
  const map=paint(384,1536,(c,w,h)=>{
    c.fillStyle='#485961';c.fillRect(0,0,w,h);
    for(let j=0;j<6;j++){
      const y=j*256;
      c.fillStyle='#0d1f2a';c.fillRect(0,y,w,2);
      c.fillStyle='#88999d';c.fillRect(0,y+2,w,1);
    }
    for(const sign of sides){
      c.save();c.translate(sign===1?w:0,0);c.scale(-sign,1);
      const g=c.createLinearGradient(0,0,116,0);
      g.addColorStop(0,'#041526fa');g.addColorStop(.57,'#061421b3');g.addColorStop(1,'#0b182100');
      c.fillStyle=g;c.fillRect(0,0,116,h);
      c.fillStyle='#7b9493';c.fillRect(96,291,2,954);
      c.fillStyle='#273c44';c.fillRect(98,291,2,954);c.restore();
    }
    for(let i=1;i<26000;i++){
      c.fillStyle=i%2?'#ffffff1c':'#02071539';
      c.fillRect((i*1729+i*i*11)%w,(i*47+Math.floor(i*.31))%h,1,1);
    }
  });
  const mat=new T.MeshStandardMaterial({name:'Aisle rubber',map,roughness:.84});
  kit.add(taper(new T.PlaneGeometry(3.178,13.2,1,16).rotateX(-half),6.6),mat,0xffffff,0,.68,0);
}

function routeBoard(){
  const map=paint(1024,160,(c,w,h)=>{
    c.fillStyle='#0b222d';c.fillRect(0,0,w,h);
    c.textAlign='center';c.font='bold 40px sans-serif';
    const points=[131,468,847];
    c.fillStyle='#069e9b';c.fillRect(0,98,w,9);
    for(const [i,stop] of ['DOCK 07','STATION','GREENHOUSE'].entries()){
      const x=points[i];c.fillStyle=i===1?'#ffbe51':'#ebffff';c.fillText(stop,x,65);
      c.beginPath();c.arc(x,102,19,0,Math.PI*2);c.fill();
      c.fillStyle='#0b222d';c.beginPath();c.arc(x,102,9,0,Math.PI*2);c.fill();
    }
  });
  return new T.MeshBasicMaterial({name:'Route diagram',map});
}

function seats(kit,m,side,centres,cloth){
  const {box,add,bar}=kit,{alloy,paint:enamel}=m;
  const centre=(centres[0]+centres.at(-1))/2,len=centres.length*.56;
  box(alloy,dark,side*1.398,.877,centre,.301,.388,len-.08,.038);
  box(alloy,steel,side*1.308,.989,centre,.47,.086,len-.01,.024);
  for(const z of centres){
    const priority=Math.abs(z)>1&&Math.abs(z)<1.6;
    // A swept scoop instead of separate blocks for the seat and back.
    const profile=new T.Shape();
    profile.moveTo(.99,1.038);profile.lineTo(.99,1.104);
    profile.quadraticCurveTo(1.003,1.141,1.072,1.139);
    profile.lineTo(1.304,1.105);profile.quadraticCurveTo(1.409,1.09,1.412,1.207);
    profile.lineTo(1.47,1.585);profile.quadraticCurveTo(1.473,1.623,1.514,1.62);
    profile.lineTo(1.546,1.615);profile.lineTo(1.546,1.037);profile.closePath();
    const bucket=new T.ExtrudeGeometry(profile,{depth:.494,curveSegments:4,
      bevelThickness:.018,bevelSize:.014,bevelSegments:2}).translate(0,0,-.247);
    if(side<0)bucket.rotateY(Math.PI);
    const color=priority?amber:lagoon;
    add(bucket,enamel,color,0,0,z);
    // Fabric grain follows the tilted back and the seat cushion.
    for(const [x,y,w,h,angle] of [[1.437,1.396,.021,.356,-.149],[1.197,1.129,.335,.027,-.133]]){
      const g=new T.BoxGeometry(w,h,.431);
      const {position,uv}=g.attributes;
      for(let i=0;i<uv.count;i++){
        uv.setXY(i,position.getZ(i)*3,(position.getY(i)+position.getX(i))*3);
      }
      add(g,cloth,priority?0xffb64b:0x189498,side*x,y,z,[0,0,side*angle]);
    }
  }
  for(const sign of sides){
    const z=centre+sign*len/2;
    bar(alloy,steel,[side*1.47,1.321,z],[side*1.068,1.321,z],.021);
    bar(alloy,steel,[side*1.068,1.321,z],[side*1.068,1.01,z],.021);
  }
}

function saloon(kit,m,side,display){
  const {box,panel,bar,cylinder,add}=kit,{alloy,gasket,basic,paint:enamel}=m;
  const cloth=fabric(),route=routeBoard();
  flooring(kit);
  box(alloy,graphite,0,.625,0,2.96,.084,13.32);
  add(taper(new T.BoxGeometry(3.234,.128,13.02,1,1,18),6.51),enamel,porcelain,0,3.026,0);
  for(const k of sides){
    // Sill, acoustic ceiling, continuous light diffusers and grilles.
    box(enamel,porcelain,k*1.53,2.873,0,.193,.228,11.62,.041,[0,0,-k*.52]);
    box(alloy,steel,k*1.43,2.764,0,.084,.03,11.5);
    box(alloy,graphite,k*.669,2.949,0,.245,.032,12.89);
    for(let i=-3;i<=3;i++)box(basic,warm,k*.669,2.927,1.839*i,.184,.02,1.794);
    for(let j=0;j<5;j++)box(gasket,0x475c62,k*(1.153+j*.041),2.953,0,.019,.022,12.48);
    for(let j=-4;j<=4;j++)box(alloy,0x7a8a8c,0,2.957,j*1.41,2.849,.014,.018);
    for(const sign of sides){
      box(enamel,porcelain,k*1.525,1.136,sign*3.416,.099,.996,4.806);
      box(alloy,steel,k*1.512,1.641,sign*3.417,.168,.033,4.799);
      seats(kit,m,k,[1.438,1.998,2.558,3.118,3.678].map(z=>sign*z),cloth);
    }
    // Pair of overhead grab rails with hanging triangular grips.
    bar(alloy,steel,[k*.868,2.649,-4.095],[k*.868,2.649,4.095],.025,12);
    for(const z of [-3.926,-1.098,1.098,3.926]){
      cylinder(alloy,steel,k*.868,1.824,z,.023,2.278,null,12);
      cylinder(enamel,gold,k*.868,1.784,z,.027,1.331,null,12);
      for(const y of [.706,2.64,2.939])cylinder(alloy,graphite,k*.868,y,z,.046,.05);
    }
    for(const j of sides)for(let n=0;n<5;n++){
      const z=j*(1.444+.529*n);
      box(gasket,dark,k*.868,2.557,z,.039,.22,.042,.008);
      const grip=new T.Shape();
      grip.moveTo(-.097,-.047);grip.lineTo(-.022,.078);grip.quadraticCurveTo(0,.109,.022,.078);
      grip.lineTo(.097,-.047);grip.quadraticCurveTo(.12,-.09,.065,-.09);
      grip.lineTo(-.065,-.09);grip.quadraticCurveTo(-.12,-.09,-.097,-.047);
      const hole=new T.Path();hole.moveTo(0,.047);hole.lineTo(-.069,-.061);hole.lineTo(.069,-.061);hole.closePath();
      grip.holes.push(hole);
      const loop=new T.ExtrudeGeometry(grip,{depth:.023,curveSegments:3,bevelEnabled:false});
      add(loop,enamel,gold,k*.868-.011,2.372,z,[0,half-.27*k,0]);
    }
  }
  box(enamel,porcelain,-side*1.525,1.136,0,.099,.996,2.03);
  seats(kit,m,-side,[-.56,0,.56],cloth);
  for(const k of sides){
    // The passenger doorway into each cab is aligned with the aisle.
    const yaw=k>0?Math.PI:0;
    box(enamel,porcelain,0,2.825,k*4.142,3.118,.336,.128);
    box(gasket,dark,0,2.81,k*4.066,1.472,.255,.047,.018);
    panel(display,0xffffff,0,2.81,k*4.038,1.343,.202,.012,yaw);
    for(const j of sides){
      box(enamel,porcelain,j*1.037,1.66,k*4.142,1.048,2.007,.131);
      box(enamel,0x176968,j*1.037,1.02,k*4.142,1.052,.673,.147);
      box(alloy,graphite,j*.51,1.665,k*4.142,.059,2.006,.151);
      box(enamel,gold,j*.512,1.665,k*4.061,.028,2.01,.021);
      box(alloy,steel,j*1.045,2.116,k*4.065,.93,.193,.038);
      panel(route,0xffffff,j*1.045,2.116,k*4.04,.886,.143,.006,yaw);
    }
    box(gasket,graphite,0,2.641,k*4.142,1.059,.047,.147);
    box(alloy,steel,0,.685,k*4.142,1.01,.014,.148);
  }
}

function instruments(){
  const map=paint(1024,320,(c,w,h)=>{
    c.fillStyle='#091922';c.fillRect(0,0,w,h);
    c.fillStyle='#153541';c.fillRect(0,0,w,48);
    c.font='bold 25px monospace';c.fillStyle='#bef5e7';
    c.fillText('SF   /   METRO',23,33);c.fillText('STATION   02',423,33);
    c.fillStyle='#ffca75';c.fillText('CAB  •  LOCAL',800,33);
    c.strokeStyle='#294a59';c.lineWidth=3;
    for(const x of [305,716]){c.beginPath();c.moveTo(x,63);c.lineTo(x,h-14);c.stroke();}
    c.textAlign='center';c.font='bold 20px monospace';c.fillStyle='#a8c5c9';
    c.fillText('TRACTION',152,87);c.fillText('DOOR CONTROL',868,87);
    for(let i=0;i<4;i++){
      const y=109+i*44;
      c.fillStyle='#152e36';c.fillRect(39,y,227,22);
      c.fillStyle=i===3?'#ffb950':'#4fe1c2';c.fillRect(39,y,[192,161,166,106][i],22);
      for(let j=0;j<16;j++){c.fillStyle='#0b1921';c.fillRect(39+j*14,y,2,22);}
      c.fillStyle='#629598';c.fillRect(748+i*59,147,55,41);
      c.fillStyle='#152e36';c.fillRect(753+i*59,152,45,31);
      c.fillStyle='#88fbe1';c.fillRect(764+i*59,131,23,6);c.fillRect(764+i*59,198,23,6);
    }
    c.fillStyle='#8bdcbd';c.fillText('SYSTEM READY',868,256);
    for(let i=0;i<=44;i++){
      c.save();c.translate(511,218);c.rotate((i/44-.5)*Math.PI*1.28);
      c.fillStyle=i>37?'#ff8660':i>31?'#ffbf61':'#70d7d7';c.fillRect(-2,-136,4,i%4?11:20);c.restore();
    }
    c.fillStyle='#ebffff';c.font='bold 77px monospace';c.fillText('00',511,226);
    c.font='20px monospace';c.fillStyle='#bad7da';c.fillText('km/h',511,261);
  });
  return new T.MeshBasicMaterial({name:'Driver display',map});
}

function drivingDesk(kit,m,k,screen){
  const {box,panel,cylinder,bar}=kit,{alloy,paint:enamel,basic,gasket}=m;
  const yaw=k>0?Math.PI:0;
  // High-backed driver's chair with headrest, adjustment stem and arm rests.
  cylinder(alloy,graphite,0,.724,k*5.045,.334,.082,null,20);
  cylinder(alloy,steel,0,.908,k*5.045,.098,.351);
  box(gasket,dark,0,1.132,k*5.045,.592,.172,.543,.072);
  box(enamel,graphite,0,1.518,k*4.776,.578,.859,.143,.064,[-k*.123,0,0]);
  box(gasket,dark,0,1.528,k*4.841,.471,.75,.112,.052,[-k*.123,0,0]);
  box(gasket,dark,0,2.035,k*4.74,.378,.205,.151,.067);
  for(const j of sides){
    cylinder(alloy,steel,j*.107,1.936,k*4.724,.014,.18);
    cylinder(alloy,steel,j*.314,1.258,k*4.959,.022,.316);
    box(gasket,dark,j*.315,1.409,k*5.049,.082,.069,.34,.031);
  }
  // Console and floor-mounted equipment cupboards, below the sightline.
  box(enamel,graphite,0,1.051,k*6.438,3.037,.761,.407);
  box(gasket,dark,0,2.922,k*6.192,3.007,.159,.676);
  box(enamel,dark,0,1.24,k*6.134,2.92,.135,.909,.058);
  box(alloy,graphite,0,1.405,k*6.306,2.907,.236,.579,.036);
  box(gasket,0x0b1521,0,1.489,k*6.034,1.341,.46,.123,.036,[-.44,yaw,0,'YXZ']);
  panel(screen,0xffffff,0,1.52,k*5.975,1.253,.392,.014,yaw,-.44);
  for(const j of sides){
    box(alloy,graphite,j*.958,.99,k*6.139,.91,.601,.851,.045);
    box(gasket,dark,j*1.038,1.362,k*5.946,.594,.105,.399,.024);
    // Tactile controls and the brake / traction handles.
    for(let row=0;row<2;row++)for(let i=0;i<5;i++){
      const x=j*(.812+i*.114),z=k*(5.905+.114*row);
      cylinder(gasket,dark,x,1.421,z,.044,.023,null,12);
      cylinder(basic,[0x82e3d0,0xffb74b,0x7dc3c9,0xdceae7,0xf25c43][(i+3*row)%5],x,1.436,z,.032,.013,null,12);
    }
    box(gasket,dark,j*.556,1.311,k*5.805,.21,.036,.203,.012);
    bar(alloy,steel,[j*.556,1.312,k*5.809],[j*.556,1.478,k*5.729],.022);
    bar(enamel,j===k?gold:0xd44735,[j*.49,1.478,k*5.729],[j*.62,1.478,k*5.729],.041,12);
    box(alloy,0x647c86,j*1.44,1.815,k*6.036,.089,2.211,.528);
    for(let i=0;i<6;i++)box(gasket,dark,j*.947,.873+i*.044,k*5.712,.478,.017,.017);
  }
}

export function cabin(kit,m,side,display){
  saloon(kit,m,side,display);
  const screen=instruments();
  for(const k of sides)drivingDesk(kit,m,k,screen);
}
