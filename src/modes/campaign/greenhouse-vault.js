import * as T from 'three';
import {scenery,paint} from './scenario-scenery.js';
import {liftDeck} from './greenhouse-view.js';
import {lift} from './greenhouse-mission.js';

export const shaftZ=33.2;
const pi=Math.PI,steel=0x263543,dark=0x0e1824,edge=0x536677,brass=0xac6430;
const frost=0x89efff,orange=0xff8331,ivory=0xd9d7bf;
const S=T.MathUtils.smoothstep;
function part(parent,geo,mat,x,y,z){
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
}
function panelMap(){
  let seed=438;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const map=paint(768,768,(c,w,h)=>{
    c.fillStyle='#101820';c.fillRect(0,0,w,h);
    for(let i=0;i<4;i++)for(let j=0;j<6;j++){
      const x=i*192,y=j*128;
      c.fillStyle=rand()<.5?'#384958':'#30414f';
      c.fillRect(x+2,y+2,188,124);
      c.strokeStyle='#77919c88';c.strokeRect(x+3,y+3,186,122);
      for(const u of [10,181])for(const v of [10,117]){
        c.fillStyle='#121a26';c.fillRect(x+u-2,y+v-2,5,5);
      }
      if(i===0||i===3)for(let k=1;k<13;k++){
        c.fillStyle='#111f2c';c.fillRect(x+36,y+9+8*k,120,4);
        c.fillStyle='#688293';c.fillRect(x+36,y+13+8*k,120,1);
      }
    }
    for(let i=0;i<43000;i++){
      c.fillStyle=i%2?'#ffffff15':'#07090f2a';
      c.fillRect(rand()*w,rand()*h,i%47?2:rand()*58,1);
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}

function liftCar(scene){
  const car=liftDeck();car.name='Freight lift';scene.add(car);
  const {box,cylinder,finish}=scenery(car),r=lift.radius;
  cylinder(0,-.24,0,r,.45,dark);
  for(const y of [-.06,-.33])cylinder(0,y,0,r+.04,.05,frost,0,0,true);
  part(car,new T.RingGeometry(r-.088,r,96).rotateX(-pi/2),new T.MeshBasicMaterial({color:0x71ffe3}),0,.007,0);
  for(let j=-5;j<=5;j++){
    const a=j*pi/8,x=Math.sin(a)*2.6,z=Math.cos(a)*2.6;
    box(x,.49,z,.069,.98,.08,brass,a);box(x,.92,z,.085,.065,.09,frost,a,0,true);
    if(j<5)for(const y of [.42,.98]){
      const m=a+pi/16;
      box(2.56*Math.sin(m),y,2.56*Math.cos(m),1.051,.048,.067,y<.9?steel:edge,m);
    }
  }
  finish();return car;
}

function gateLeaf(parent,k){
  const g=new T.Group();g.name=k<0?'Blast door L':'Blast door R';parent.add(g);
  const {box,cylinder,finish}=scenery(g);
  const w=4.28;
  box(k*w/2,3.26,0,w,6.52,.42,dark);
  box(k*w/2,3.26,.21,w-.12,6.42,.22,steel);
  for(let i=0;i<5;i++){
    const y=.7+i*1.27;
    box(k*2.16,y,.35,3.74,1.19,.08,i%2?0x4c6271:0x455668);
    box(k*2.16,y-.54,.4,3.66,.051,.06,edge);
    for(let n=0;n<5;n++)box(k*(3.27+n*.13),y,.419,.068,.76,.065,dark);
    for(const dx of [.42,3.94])cylinder(k*dx,y,.43,.048,.078,brass,pi/2);
  }
  for(const y of [.55,5.99]){
    box(k*2.14,y,.454,4.2,.35,.12,brass);
    for(let j=0;j<16;j++)box(k*(.19+j*.25),y,.522,.115,.406,.025,dark,0,k*.48);
  }
  for(const i of [-1,1]){
    box(k*2.39,3.25+i*1.34,.49,4.09,.38,.18,steel,0,i*k*.58);
    box(k*2.39,3.25+i*1.34,.586,3.94,.038,.018,edge,0,i*k*.58);
  }
  box(k*.093,3.25,.48,.17,6.5,.25,edge);
  box(k*.048,3.25,.611,.043,6.5,.04,orange,0,0,true);
  const start=k===1?-pi/2:pi/2;
  for(const [r,width,col,z] of [[1.66,.25,dark,.636],[1.58,.056,brass,.645],[1.4,.5,steel,.647],[1.14,.044,orange,.652],[.98,.86,dark,.659]]){
    part(g,new T.RingGeometry(r-width,r,72,1,start,pi),new T.MeshBasicMaterial({color:col}),0,3.25,z);
  }
  for(let i=0;i<14;i++){
    const a=start+(i+.5)*pi/14;
    box(1.29*Math.cos(a),3.25+1.29*Math.sin(a),.67,.143,.078,.054,i%2?edge:brass,0,a);
  }
  const decal=paint(384,640,(c,w,h)=>{
    c.fillStyle='#d2dad4';c.font='900 380px sans-serif';c.textAlign='center';
    c.fillText(k===1?'4':'0',w*.5,445);
    c.fillStyle='#ffb65a';c.fillRect(88,493,205,12);
  });
  part(g,new T.PlaneGeometry(1,1.65),new T.MeshBasicMaterial({map:decal,transparent:true}),k*.362,3.3,.675);
  finish();return g;
}

function breaker(parent){
  const base=new T.Group();base.name='Breaker';parent.add(base);
  base.position.set(-4.82,1.363,25.055);
  const {box,cylinder,sign,finish}=scenery(base);
  box(0,0,-.135,.56,1.04,.19,dark);
  box(0,0,-.04,.49,.974,.057,brass);
  box(0,0,-.009,.434,.924,.04,0x23303b);
  for(const k of [-1,1]){
    box(k*.149,0,.009,.04,.576,.053,dark);
    box(k*.212,0,.029,.021,.67,.042,ivory);
    for(const u of [-1,1])cylinder(k*.206,u*.438,.043,.021,.044,edge,pi/2);
    cylinder(k*.15,0,.012,.062,.085,steel,0,pi/2);
  }
  sign(0,.368,.033,0,.35,.113,'RELEASE','#dd9f43','#151e29');
  for(let j=0;j<3;j++)box(0,-.291-.04*j,.026,.31,.016,.02,edge);
  const status=new T.MeshBasicMaterial({color:orange});
  part(base,new T.BoxGeometry(.3,.04,.01),status,0,.284,.033);
  const pivot=new T.Group();base.add(pivot);
  for(const k of [-1,1]){
    const bar=part(pivot,new T.BoxGeometry(.026,.042,.21),new T.MeshStandardMaterial({color:edge,roughness:.34}),k*.15,0,.102);
    bar.name='Lever arm';
    part(pivot,new T.CylinderGeometry(.031,.031,.034,16),new T.MeshLambertMaterial({color:brass}),k*.14,0,.205).rotation.z=pi/2;
  }
  const grip=part(pivot,new T.CylinderGeometry(.021,.021,.256,20),new T.MeshStandardMaterial({color:0xe64b13,roughness:.49}),0,0,.205);
  grip.rotation.z=pi/2;grip.name='Release grip';
  const ridges=scenery(pivot);
  for(let j=-8;j<=8;j++)ridges.cylinder(j*.013,0,.205,.022,.0037,0x812d1c,0,pi/2);
  ridges.finish();finish();
  return (pull,latched)=>{
    pivot.rotation.x=-.831+1.662*pull;
    status.color.setHex(latched?0x78ffe2:0xff632d);
    return grip.getWorldPosition(new T.Vector3());
  };
}

export function vault(scene){
  const car=liftCar(scene),structure=new T.Group();structure.name='B4 • containment';scene.add(structure);
  const {box,light,sign,cylinder,finish}=scenery(structure);
  const faces=new T.MeshLambertMaterial({map:panelMap()});
  const floor=faces.clone();floor.map=faces.map.clone();floor.map.repeat.set(3,3);
  part(structure,new T.PlaneGeometry(14,14).rotateX(-pi/2),floor,0,-.026,31);
  for(const k of [-1,1]){
    box(k*14.14,5.6,24.15,19.84,11.2,.28,steel);
    box(k*6.57,3.5,31,.46,7,14,dark);
    part(structure,new T.PlaneGeometry(14,7),floor,k*6.33,3.5,31).rotation.y=-k*pi/2;
    box(k*4.89,3.39,24.64,1.27,6.78,.59,steel);
    for(const x of [4.29,5.48]){
      box(k*x,3.41,24.932,.12,6.82,.15,edge);
      box(k*x,3.41,25.019,.046,6.1,.03,orange,0,0,true);
    }
    for(let j=0;j<3;j++){
      const z=26.18+2.38*j;
      box(k*6.12,3.46,z,.58,7,.31,edge);
      box(k*6.12,5.6,z,.66,.73,.5,steel);
      box(k*5.76,2.5,z,.09,2.87,.12,frost,0,0,true);
      light(k*5.66,3,z,0x6cecff,1.97);
    }
    for(const y of [.34,.8,5.8,6.26])cylinder(k*6.06,y,31,.138,13,brass,pi/2);
    for(let i=0;i<30;i++){
      box(k*4.06,.004,24.1+i*.295,.12,.008,.16,orange,0,0,true);
    }
    box(k*1.95,.003,27,.036,.006,6,brass);
    for(let i=0;i<3;i++)box(k*.37,.009,26.9+i*.66,.87,.015,.074,ivory,-k*.54);
    for(const x of [1,3.56]){
      box(k*x,6.62,25.04,1.88,.15,.12,frost,0,0,true);
      light(k*x,6.57,25.2,0x7aeaff,3);
    }
  }
  box(0,8.84,24.19,9,4.7,.4,steel);
  box(0,6.82,24.64,12,.84,.73,steel);
  box(0,7.33,27,13.33,.4,6,dark);
  sign(0,6.88,25.022,0,3.53,.54,'CONTAINMENT','#162130','#d8edf0');
  const leaves=[-1,1].map(k=>gateLeaf(structure,k));
  for(const m of leaves)m.position.z=24.13;
  const pull=breaker(structure);
  const taskLight=new T.PointLight(0xffbd71,.49,1.92,1.6);
  taskLight.position.set(-5.18,1.97,25.55);scene.add(taskLight);
  // The open front of the shaft is aligned with the landing below the crossbeam.
  for(let n=0;n<4;n++){
    const a=n*pi/2,d=n?0:7,h=19-d;
    const wall=part(structure,new T.PlaneGeometry(7.2,h),faces,-3.56*Math.sin(a),d+h/2,shaftZ-3.56*Math.cos(a));
    wall.rotation.y=a;
    for(let y=d+.23;y<19;y+=2.35){
      if(n%2)box(n===1?-3.36:3.36,y,shaftZ,.17,.19,6.75,edge);
      else box(0,y,shaftZ+(n?3.34:-3.34),6.9,.26,.24,steel);
    }
  }
  for(const k of [-1,1]){
    for(const b of [-1,1]){
      const z=shaftZ+2.13*b;
      box(k*2.89,9.3,z,.31,19,.34,dark);
      box(k*2.724,9.3,z,.02,19,.09,brass);
      cylinder(k*2.33,9.3,z,.046,19,edge);
      for(let y=1;y<19;y+=2.35){
        box(k*2.66,y,z,.043,1.05,.119,frost,0,0,true);
        light(k*2.59,y,z,0x4cbcff,1.8);
      }
    }
    for(let j=0;j<3;j++){
      const y=2.48+j*4.7;
      if(k===1)sign(0,y,shaftZ+3.535,pi,2.46,1.04,'B  0'+(4-j),'#172433','#d6dfe1');
      box(k*2.17,y,shaftZ+3.46,1.27,.12,.024,orange,0,0,true);
    }
  }
  box(0,18.93,shaftZ,7.3,.05,7.3,dark);
  finish();
  const lamp=new T.PointLight(0x81cdff,4,6,1.7),beam=new T.PointLight(0xff9135,0,9,1.5);
  lamp.position.set(0,2.84,shaftZ-.22);beam.position.set(-2.95,1.79,25);
  scene.add(lamp,beam);
  return (t,h)=>{
    car.position.set(0,h,shaftZ);
    lamp.position.y=h+2.65;
    lamp.intensity=4+3*Math.sin(h*1.33)**8;
    const travel=S(t,10.72,14.33);
    leaves[0].position.x=-4.34*travel;leaves[1].position.x=4.34*travel;
    beam.intensity=.45+S(t,10.72,12.14)*8.4;
    taskLight.color.setHex(t>=10.03?0x8efde0:0xffbc74);
    return pull(S(t,9.47,10.08),t>=10.03);
  };
}
