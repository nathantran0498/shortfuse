import {cabin} from './station-cabin.js';
import * as T from 'three';
import {paint} from './scenario-scenery.js';
import {mount,trim,sides} from './station-materials.js';
import {coach} from './station-boarding.js';
import {stops,trainSeconds} from './station-layout.js';

const snow=0xe9e9df,turquoise=0x007e81,coal=0x18242e,ink=0x08121b,
  steel=0x919fa9,gold=0xffb333,signal=0xff4329,led=0xc4faff;
const half=Math.PI/2,axle=[0,0,half],rake=Math.atan(.12);
const frontZ=y=>6.8-(y-1)*.12;

// Only the curved roof, belly and short return at either end are swept.
// Between them the side sheets and bulkheads have actual window cut-outs.
function shell(kit,m,k){
  const points=[],faces=[];
  const stations=[[0,1],[1.015,1],[5.81,1],[6.18,.982],[6.4,.958],[null,.906]];
  for(const [i,[z,scale]] of stations.entries())for(const [j,[x,y]] of section.entries()){
    points.push(x*scale,y,k*(z??frontZ(y)));
    if(!i)continue;
    const n=section.length,next=(j+1)%n;
    if(i<=2&&x===section[next][0])continue; // flat walls are fitted below
    if(i===1&&y<=.86)continue; // centre threshold
    const a=(i-1)*n+j,b=(i-1)*n+next;
    faces.push(a,b,b+n,a,b+n,a+n);
  }
  const body=new T.BufferGeometry();
  body.setAttribute('position',new T.Float32BufferAttribute(points,3));
  body.setIndex(k>0?faces:faces.reverse());body.computeVertexNormals();
  kit.add(body,m.paint,snow);
  // Match the lining to the raked windscreen along its entire height.
  for(const side of sides){
    const lining=new T.BufferGeometry(),vertices=[],indices=[];
    for(const [z,scale] of stations.slice(2)){
      const a=vertices.length/3;
      for(const y of [.67,3.01]){
        vertices.push(side*(1.68*scale-.112),y,k*(z??frontZ(y)-.048));
      }
      if(a)indices.push(a-2,a,a-1,a-1,a,a+1);
    }
    lining.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    lining.setIndex(k*side>0?indices:indices.reverse());lining.computeVertexNormals();
    kit.add(lining,m.gasket,coal);
  }
  const nose=new T.Shape(section.map(([x,y])=>new T.Vector2(x*.906,y)));
  nose.holes.push(round(2.81,1.41,.226,0,2.232));
  const cap=sheet(nose,.083);
  const p=cap.attributes.position;
  for(let i=0;i<p.count;i++)p.setZ(i,frontZ(p.getY(i))+p.getZ(i)-.083);
  cap.computeVertexNormals();
  if(k<0)cap.rotateY(Math.PI);
  kit.add(cap,m.paint,snow);
}
const curve=[[0,.61],[1.44,.61],[1.55,.64],[1.64,.73],[1.68,.86],
  [1.68,3.02],[1.665,3.16],[1.61,3.29],[1.52,3.4],[1.37,3.475],[1.125,3.51],[0,3.56]];
const section=[...curve,...curve.slice(1,-1).reverse().map(([x,y])=>[-x,y])];

function round(w,h,r=0,x=0,y=0){
  const path=new T.Shape(),l=x-w/2,b=y-h/2,u=x+w/2,t=y+h/2;
  path.moveTo(l+r,b);path.lineTo(u-r,b);
  if(r)path.quadraticCurveTo(u,b,u,b+r);
  path.lineTo(u,t-r);
  if(r)path.quadraticCurveTo(u,t,u-r,t);
  path.lineTo(l+r,t);
  if(r)path.quadraticCurveTo(l,t,l,t-r);
  path.lineTo(l,b+r);
  if(r)path.quadraticCurveTo(l,b,l+r,b);
  return path;
}
function sheet(shape,depth){
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:4}).translate(0,0,-depth/2);
}
function surround(w,h,r,border,depth){
  const frame=round(w+border*2,h+border*2,r+border);
  frame.holes.push(round(w,h,r));
  return sheet(frame,depth);
}

function signage(parked){
  const map=paint(768,116,(c,w,h)=>{
    c.fillStyle='#07100f';c.fillRect(0,0,w,h);
    c.fillStyle=parked?'#b2d9c7':'#ffbc47';
    c.textBaseline='middle';c.textAlign='center';c.font='900 94px monospace';
    c.fillText(parked?'07  DOCK':'02  GREENHOUSE',w/2,h*.52,w-33);
    c.fillStyle='#0a11168c';
    for(let i=0;i<w;i+=5)c.fillRect(i,0,1.35,h);
    for(let j=0;j<h;j+=5)c.fillRect(0,j,w,1.35);
  });
  return new T.MeshBasicMaterial({name:'Destination',map});
}

// The same panes can be seen through from the aisle and from the platform.
// Reflect more light at grazing angles without an extra scene render per pane.
function glazing(m,cab=false){
  const glass=new T.MeshStandardMaterial({
    name:cab?'Windscreen':'Solar glass',color:cab?0x78aab5:0x509099,envMap:m.glass.envMap,
    envMapIntensity:1.42,metalness:.52,roughness:.105,transparent:true,
    opacity:cab?.18:.255,side:T.DoubleSide,depthWrite:false
  });
  glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float grazing = 1.0 - clamp(abs(dot(normal, normalize(vViewPosition))),0.0,1.0);
      diffuseColor.a += 0.49 * pow(grazing, 3.0);
      #include <opaque_fragment>
    `);
  };
  return glass;
}


function legend(){
  const map=paint(512,144,(c,w,h)=>{
    c.fillStyle='#006667';c.fillRect(0,0,w,h);c.fillStyle='#fcf5de';
    c.beginPath();c.moveTo(28,77);c.lineTo(66,23);c.lineTo(101,23);c.lineTo(65,77);c.lineTo(100,77);c.lineTo(65,125);c.lineTo(28,125);c.lineTo(56,83);c.closePath();c.fill();
    c.font='900 57px sans-serif';c.fillText('METRO',133,76);
    c.font='700 27px monospace';c.fillText('S F    •    2 2 8',137,114);
    for(let i=0;i<3;i++)c.fillRect(416+i*23,28,11,86);
  });
  return new T.MeshBasicMaterial({name:'Operator mark',map});
}

function cab(kit,mat,k,destination,glass,parked){
  const {gasket,alloy,basic,paint:enamel}=mat,{box,bar,panel}=kit;
  const face=(m,color,x,y,w,h,r,bias)=>panel(m,color,k*x,y,k*(frontZ(y)+bias),w,h,r,k>0?0:Math.PI,-rake);
  kit.add(surround(2.735,1.34,.2,.079,.119),gasket,ink,0,2.232,k*(frontZ(2.232)-.032),[-rake,k>0?0:Math.PI,0,'YXZ']);
  face(glass,0xffffff,0,2.232,2.746,1.35,.2,-.021);
  face(gasket,coal,0,3.104,2.82,.433,.132,.012);
  face(destination,0xffffff,0,3.11,1.965,.287,.035,.026);
  face(enamel,turquoise,0,1.285,2.94,.48,.157,.012);
  face(enamel,gold,0,1.022,2.78,.046,.021,.023);
  face(gasket,coal,0,.848,1.9,.223,.071,.021);
  for(let i=0;i<3;i++)face(alloy,0x4d5a62,0,.8+i*.049,1.7,.014,.006,.029);
  for(const a of sides){
    const x=a*1.062;
    face(gasket,ink,x,1.307,.666,.261,.111,.031);
    face(alloy,steel,x,1.309,.566,.164,.069,.039);
    face(basic,parked?signal:led,x,1.309,.48,.096,.048,.046);
    face(basic,parked?signal:gold,a*1.287,3.063,.12,.064,.03,.029);
    // The two wiper blades sit on the actual rake of the windscreen.
    const v=(u,y)=>[a*u,y,k*(frontZ(y)+.056)];
    bar(alloy,ink,v(.18,1.55),v(.71,1.81),.021);
    bar(gasket,ink,v(.3,1.71),v(1.21,1.97),.022);
    box(alloy,coal,a*.858,.578,k*6.535,.922,.167,.42,.069);
  }
  box(alloy,coal,0,.447,k*6.65,.56,.397,.469,.057);
  box(gasket,blackRubber,0,.475,k*6.913,.404,.254,.137,.05);
  box(alloy,steel,0,.475,k*6.987,.279,.134,.008);
}
const blackRubber=0x0a1018;

function sideWall(kit,m,k,side,glass,brand){
  const {box,panel}=kit,{paint:enamel,gasket,alloy}=m;
  const centers=[1.89,3.42,4.95],z=3.4125*k;
  const wall=round(4.795,2.16);
  for(const at of centers)wall.holes.push(round(1.42,1.056,.12,(z-at*k)*side,.244));
  kit.add(sheet(wall,.112),enamel,snow,side*1.624,1.94,z,[0,side*half,0]);
  box(enamel,turquoise,side*1.68,1.206,z,.012,.564,4.795);
  box(enamel,gold,side*1.681,1.528,z,.012,.033,4.795);
  box(alloy,steel,side*1.668,.834,z,.042,.113,4.821);
  for(const [i,at] of centers.entries()){
    kit.add(surround(1.376,1.004,.099,.046,.145),gasket,blackRubber,side*1.621,2.184,at*k,[0,side*half,0]);
    kit.add(surround(1.376,1.004,.099,.017,.009),alloy,0x536270,side*1.697,2.184,at*k,[0,side*half,0]);
    panel(glass,0xffffff,side*1.646,2.184,at*k,1.385,1.014,.099,side*half);
    if(i!==1){
      box(alloy,0x2b3945,side*1.655,2.467,at*k,.024,.031,1.389);
      box(alloy,0x2b3945,side*1.655,2.567,at*k,.024,.198,.033);
    }
  }

  for(const at of [1.155,2.654,4.19,5.71]){
    box(alloy,0x5d7779,side*1.69,1.199,at*k,.007,.55,.012);
    box(alloy,0x93a09f,side*1.686,2.88,at*k,.007,.27,.012);
  }
  if(k===side)panel(brand,0xffffff,side*1.695,1.209,k*2.05,.89,.25,.012,side*half);
  // Side louvres and a fine lower body line wrap around the cab corners.
  for(let i=0;i<6;i++)box(alloy,0x2b4950,side*1.69,1.056+i*.06,4.93*k,.021,.023,1.04);
  const end=frontZ(1.26);
  const rail=[[5.81,1.68],[6.18,1.65],[6.4,1.609],[end,1.522]];
  for(let i=0;i<rail.length-1;i++){
    const [z1,x1]=rail[i],[z2,x2]=rail[i+1],rot=Math.atan((x2-x1)/(z2-z1))*k*side;
    box(enamel,turquoise,side*((x1+x2)/2+.01),1.243,k*(z1+z2)/2,.022,.494,Math.hypot(z2-z1,x2-x1)+.012,0,[0,rot,0]);
  }
}

function runningGear(kit,m,k){
  const {box,cylinder}=kit,{alloy,paint:enamel,gasket}=m;
  box(alloy,coal,0,.49,k*3.27,2.93,.338,6.24,.09);
  box(gasket,ink,0,.306,k*4.27,2.871,.328,3.426,.04);
  box(alloy,0x7b8588,0,3.563,k*3.64,2.07,.133,3.13,.061);
  box(gasket,coal,0,3.628,k*3.64,1.93,.034,2.7);
  for(let j=0;j<17;j++)box(alloy,steel,0,3.659,k*(2.421+.15*j),1.91,.051,.058);
  for(const j of sides){
    box(alloy,0x59656a,j*1.397,.375,k*1.358,.226,.477,2.663,.045);
    for(let u=0;u<9;u++)box(gasket,coal,j*1.514,.333,u*.198*k+.42*k,.024,.237,.046);
    for(const at of [3.376,5.13]){
      cylinder(alloy,0x58636b,j*.859,.405,k*at,.402,.232,axle,20);
      cylinder(gasket,ink,j*1.32,.396,k*at,.314,.32,axle,16);
      cylinder(alloy,steel,j*1.492,.396,k*at,.165,.055,axle,12);
      cylinder(alloy,coal,j*1.528,.396,k*at,.095,.036,axle,8);
    }
    box(enamel,0x354450,j*1.46,.42,k*4.282,.151,.248,1.46,.044);
  }
}

function vestibule(kit,m,side,display,glass){
  const {box,panel}=kit,{paint:enamel,gasket,alloy,basic}=m;
  box(alloy,steel,0,.564,0,3.34,.206,2.075);
  box(alloy,steel,side*1.701,.6,0,.28,.134,2.15,.016);
  for(const k of sides){
    box(enamel,0x4d5c61,side*1.616,1.79,k*1.014,.179,2.35,.046);
    box(enamel,gold,side*1.617,1.785,k*.985,.177,2.261,.027);
  }
  box(enamel,snow,side*1.616,2.985,0,.128,.288,2.04);
  box(gasket,ink,side*1.672,3.053,0,.068,.354,2.145,.028);
  panel(display,0xffffff,side*1.712,3.061,0,1.779,.257,.021,side*half);
  box(basic,0xc4fffb,side*1.633,2.858,0,.04,.036,1.993);
  for(let j=0;j<6;j++)box(alloy,0x9eabad,side*(1.748-j*.049),.669,0,.022,.019,1.964);
  box(enamel,gold,side*1.8,.672,0,.058,.033,1.967);
  // The window across from the opening gives a sightline through the entire car.
  const wall=round(2.03,2.408);
  wall.holes.push(round(1.806,1.056,.12,0,.304));
  kit.add(sheet(wall,.112),enamel,snow,-side*1.624,1.88,0,[0,-side*half,0]);
  kit.add(surround(1.76,1.004,.099,.046,.145),gasket,blackRubber,-side*1.621,2.184,0,[0,-side*half,0]);
  panel(glass,0xffffff,-side*1.646,2.184,0,1.77,1.014,.099,-side*half);
  box(enamel,turquoise,-side*1.68,1.206,0,.012,.564,2.03);
  box(enamel,gold,-side*1.681,1.528,0,.012,.033,2.03);
  box(alloy,steel,-side*1.668,.834,0,.042,.113,2.03);
}

function leaf(car,mats,k,side,glass){
  const panelRoot=mount(car,'Door '+(k>0?'R':'L'),side*1.757,0,k*.501);
  const {alloy,paint:enamel,gasket}=mats,kit=trim(panelRoot,mats);
  const {panel,box}=kit;
  const door=round(1.002,2.17,.025);
  door.holes.push(round(.711,1.058,.115,0,.407));
  kit.add(sheet(door,.074),enamel,turquoise,0,1.77,0,[0,side*half,0]);
  kit.add(surround(.674,1.021,.103,.039,.092),gasket,blackRubber,0,2.177,0,[0,side*half,0]);
  panel(glass,0xffffff,0,2.177,0,.683,1.031,.103,side*half);
  box(gasket,ink,0,1.77,-k*.482,.095,2.173,.044,.01);
  for(const j of sides){
    box(enamel,gold,j*.039,1.77,-k*.425,.01,2.157,.035);
    box(alloy,steel,j*.039,.824,0,.014,.234,.812);
    box(gasket,coal,j*.045,1.448,k*.246,.018,.173,.12,.008);
    kit.cylinder(mats.basic,0x73ffdf,j*.056,1.45,k*.246,.037,.013,axle,16);
  }
  kit.finish();
  return panelRoot;
}


export function buildCar(parent,m,{parked=false,side=-1}={}){
  const car=mount(parent,parked?'DOCK 07 • Local':'GREENHOUSE • Express');
  const kit=trim(car,m),display=signage(parked),glass=glazing(m),windshield=glazing(m,true),logo=legend();
  const doors=[];
  for(const k of sides){
    shell(kit,m,k);runningGear(kit,m,k);cab(kit,m,k,display,windshield,parked);
    sideWall(kit,m,k,side,glass,logo);
    sideWall(kit,m,k,-side,glass,logo);
    doors.push(leaf(car,m,k,side,glass));
  }
  vestibule(kit,m,side,display,glass);
  cabin(kit,m,side,display);
  kit.finish();
  function open(amount){
    const t=Math.max(0,Math.min(1,amount)),u=t*t*(3-2*t);
    for(let i=0;i<doors.length;i++)doors[i].position.z=sides[i]*(.501+1.025*u);
  }
  return {car,open};
}

export function railway(scene,mats,hall,kit){
  // All parked cars share geometry and maps. Rotate the platform side in
  // towards the hall, keeping the original 3.2 x 14 x 3.44 collision boxes.
  const parked=buildCar(scene,mats,{parked:true}).car;
  let count=0;
  for(const [x,z,w,d,h,type] of hall)if(type==='train'){
    const car=count++?parked.clone():parked;
    if(!car.parent)scene.add(car);
    car.scale.set(w/3.65,h/3.69,d/14);
    car.position.set(x,0,z);car.rotation.y=x>0?0:Math.PI;
    // Flush sidings are separate from the electrified track through the hall.
    for(const k of sides)kit.box(x+k*.859*car.scale.x,-.015,z,.122,.036,d+1.24,steel);

  }
  const {car,open}=buildCar(scene,mats);
  const lamps=sides.map(k=>{
    const light=kit.light(k*1.062,1.308,6.86,led,1.93);
    car.add(light);return light;
  });
  const stairs=mount(scene,'STATION • Boarding steps'),steps=trim(stairs,mats);
  stairs.position.set(coach.foot,0,coach.z);
  const tread=(coach.sill-coach.foot)/5,rise=(coach.rail+coach.floor)/5;
  for(let i=0;i<5;i++){
    const x=(i+.5)*tread,h=(i+1)*rise;
    steps.box(mats.alloy,steel,x,h/2,0,tread,h,1.76,.012);
    steps.box(mats.carbon,coal,x,h-.011,0,tread-.014,.03,1.68);
    steps.box(mats.basic,gold,x-tread*.5+.024,h-.013,0,.057,.046,1.73,.008);
  }
  steps.finish();
  car.position.set(coach.x,coach.rail,0); // 0.225 m rail head minus 0.003 m wheel clearance
  const strip=new T.Mesh(new T.BoxGeometry(.2,.026,2.53),new T.MeshBasicMaterial({color:gold}));
  strip.position.set(7.77,.036,stops.train.z);scene.add(strip);
  let openAt;
  return (t,m)=>{
    car.visible=m.wave===3&&m.active&&m.elapsed>trainSeconds-6;
    strip.material.color.set(m.arrived?0x4dfad1:gold);
    stairs.visible=!!m.boarding;
    if(!car.visible){openAt=null;return;}
    const remaining=Math.max(0,Math.min(1,(trainSeconds-m.elapsed)/6));
    car.position.z=stops.train.z-22*remaining*remaining;
    for(const lamp of lamps)lamp.material.opacity=m.arrived?.36:.8;
    if(m.arrived&&openAt==null)openAt=t;
    open(m.arrived?(m.doorTime??(t-openAt))*1.65:0);
  };
}
