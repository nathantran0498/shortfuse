import * as T from '../../../vendor/three.module.min.js';
import {metre} from '../../effects/sand.js';

// Authored in centimetres, Y points out of the mounting surface.
// Times are relative to physical contact. A negative age is the held model.
export const wardenSpec={
  Q:{hp:40,arm:.75,duration:8,interval:.65,capacity:3,radius:10},
  C:{radius:3,duration:2.25},
  E:{hp:40,span:10,detect:2.75,link:.34,delay:.65,slow:1.5,reveal:1.5},
  X:{hp:100,fuse:6,radius:12.5,sweep:1.25,lock:8,reveal:2}
};
const tau=Math.PI*2,smooth=T.MathUtils.smoothstep;
const finish={
  graphite:[0x303247,.56,.37],steel:[0x798399,.72,.28],ceramic:[0xe1e6f6,.46,.29],
  rubber:[0x121422,.13,.58],plum:[0x6336ae,.54,.27],glass:[0x261943,.58,.12],
  gold:[0xf59647,.56,.29],bolt:[0xb7c2db,.77,.21]
};

function workshop(key,unit){
  const root=new T.Group(),materials=new Map(),shapes=new Map();
  root.name='Warden_'+key;
  root.scale.setScalar(unit*.01);
  function joint(g,name,x=0,y=0,z=0) {
    const part=new T.Group();part.name=name;part.position.set(x,y,z);g.add(part);return part;
  }
  function lamp(name,color=0xb567ff) {
    const m=new T.MeshStandardMaterial({color:0x141020,emissive:color,roughness:.22});
    m.name=name;materials.set(name,m);return m;
  }
  function material(id){
    if(typeof id!=='string')return id;
    if(!materials.has(id)){
      const [color,metalness,roughness]=finish[id];
      const m=new T.MeshStandardMaterial({color,metalness,roughness});m.name=id;materials.set(id,m);
    }
    return materials.get(id);
  }
  function mesh(g,id,build,mat,x,y,z){
    if(!shapes.has(id))shapes.set(id,build());
    const part=new T.Mesh(shapes.get(id),material(mat));
    part.position.set(x,y,z);g.add(part);return part;
  }
  function disc(g,r,h,y,mat,top=r,n=32,x=0,z=0){
    return mesh(g,['d',r,h,top,n].join(),()=>new T.CylinderGeometry(top,r,h,n),mat,x,y,z);
  }
  function loop(g,r,y,t,mat,arc=tau,angle=0){
    const p=mesh(g,['r',r,t,arc].join(),()=>new T.TorusGeometry(r,t,6,Math.ceil(56*arc/tau),arc),mat,0,y,0);
    p.rotation.set(-Math.PI/2,0,angle);return p;
  }
  // Chamfered, bevelled plates. Local depth runs along Z.
  function plate(g,w,h,d,x,y,z,mat,c=Math.min(w,h)*.14){
    return mesh(g,['p',w,h,d,c].join(),()=>{
      const a=w/2,b=h/2,e=Math.min(.10,c*.4,d*.2);
      const s=new T.Shape();
      s.moveTo(-a+c,-b);s.lineTo(a-c,-b);s.lineTo(a,-b+c);s.lineTo(a,b-c);
      s.lineTo(a-c,b);s.lineTo(-a+c,b);s.lineTo(-a,b-c);s.lineTo(-a,-b+c);s.closePath();
      return new T.ExtrudeGeometry(s,{depth:d-2*e,bevelSegments:1,bevelThickness:e,bevelSize:e}).center();
    },mat,x,y,z);
  }
  function radial(g,count,name,build){
    return Array.from({length:count},(_,i)=>{
      const hub=joint(g,name+i);hub.rotation.y=tau*i/count;
      return build(hub,i);
    });
  }
  function dispose(){
    for(const m of materials.values())m.dispose();
    for(const geometry of shapes.values())geometry.dispose();
  }
  return {root,joint,disc,plate,loop,radial,lamp,dispose};
}

function interceptor({root,joint,disc,plate,loop,radial,lamp}){
  const light=lamp('Arm'),eye=lamp('Tracking'),base=joint(root,'Dock');
  disc(base,8.8,1.7,1,'rubber',9.3,12);
  disc(base,9.3,2,2.65,'steel',8.9,12);
  disc(base,8.9,1.8,4.5,'graphite',7.7,12);
  loop(base,7.7,5.32,.22,light);
  const feet=radial(base,3,'Rail',(g,i)=>{
    const f=joint(g,'Clamp'+i);
    plate(f,4.6,2.4,6,0,1.25,2,'rubber');
    plate(f,4.8,2.6,6,0,2,2,'graphite');
    plate(f,4.1,2.2,5.6,0,3,2.4,'ceramic');
    plate(f,2.4,.53,.13,0,3,5.24,light);
    disc(f,.58,.2,4.12,'steel',.58,6,0,3.5);
    disc(f,.31,.23,4.13,'rubber',.31,6,0,3.5);
    return f;
  });
  const head=joint(root,'Gimbal');
  disc(head,6.85,2.6,4.85,'rubber');
  disc(head,7.2,.8,6.1,'plum');
  disc(head,7.3,1.4,7,'steel',6.5,12);
  plate(head,13,4.1,6.3,0,9,0,'graphite',1.4);
  const rounds=[0,1,2].map(i=>{
    const m=lamp('Cell'+i);plate(head,1.85,.86,.27,(i-1)*2.5,9,3.19,m);return m;
  });
  const forks=[-1,1].map((s,i)=>{
    const arm=joint(head,'Pole'+i,s*5,10);
    plate(arm,3.2,8,5,0,3.1,0,'plum',.85);
    plate(arm,2.15,7.9,5.2,s*.85,3,0,'ceramic',.62);
    plate(arm,2.2,4.8,.2,s*.56,3,2.7,'graphite',.5);
    plate(arm,.65,3.2,.23,s*.56,3,2.8,light);
    plate(arm,3.8,2.6,5.4,s*.19,8.2,0,'steel',.7);
    plate(arm,2.7,.45,4.2,s*.19,9.6,0,light);
    return arm;
  });
  const lens=joint(head,'Sight',0,14,0);lens.rotation.x=Math.PI/2;
  disc(lens,3.1,5.4,0,'graphite',3.4,12);
  disc(lens,3.42,1.1,2.53,'ceramic',3.16,12);
  disc(lens,2.83,.85,3,'rubber');
  loop(lens,2.32,3.47,.22,light);disc(lens,1.92,.42,3.52,'glass',1.71);
  disc(lens,1.27,.45,3.76,eye,.91);
  return ({age,active=-1,shots=0,flash=0,yaw=0,pitch=0})=>{
    const p=smooth(age,0,wardenSpec.Q.arm),on=active>=0&&active<wardenSpec.Q.duration;
    feet.forEach(f=>f.position.z=4.1+smooth(age,0,.31)*4.3);
    head.position.y=(p-1)*3.2;head.rotation.y=yaw;
    lens.rotation.x=Math.PI/2-pitch;
    forks.forEach((f,i)=>f.rotation.z=(i?1:-1)*(.39-p*.57-flash*.12));
    light.emissive.setHex(p<1?0xff9943:on?0x9f54ff:0x55ebff);
    eye.emissive.setHex(on?0xfde4ff:0xbb79ff);eye.emissiveIntensity=.4+p*.8+flash*3;
    rounds.forEach((m,i)=>m.emissive.setHex(i<shots?0x170e26:i+1<=p*3?0xeccaff:0x603b38));
    base.scale.y=1-.13*Math.exp(-Math.max(age,0)*13)*Math.sin(Math.max(age,0)*36);
    root.visible=active<wardenSpec.Q.duration;
  };
}

function charge({root,disc,loop,plate,radial,lamp}){
  const light=lamp('Flux'),scale=root.scale.x;
  disc(root,2.9,8,6.7,'plum');
  disc(root,3.08,3.2,6.7,light);
  for(const s of [-1,1]){
    const y=6.7+s*4.15;
    disc(root,4.12,2.3,y,'graphite',4.12,12);
    disc(root,3.96,1.05,y+s*1.42,'ceramic',3.96,12);
    disc(root,3.18,.72,y+s*2.1,'rubber',3.18,12);
    loop(root,2.48,y+s*2.46,.16,light);
    disc(root,1.85,.58,y+s*2.26,'plum',1.85,6);
    loop(root,4.04,y-s*.63,.18,light);
  }
  const ribs=radial(root,6,'Strut',g=>{
    plate(g,1.94,7.42,.91,0,6.7,3.65,'steel',.53);
    plate(g,1.64,6.9,.56,0,6.7,4.14,'graphite',.49);
    plate(g,.48,3.84,.14,0,6.7,4.46,light);
    for(const s of [-1,1])plate(g,1.22,.38,.18,0,6.7+s*2.6,4.46,'gold');
    return g;
  });
  return ({age})=>{
    const t=smooth(age,0,.23);
    ribs.forEach((r,i)=>r.position.set(Math.sin(i*tau/6)*t*3,0,Math.cos(i*tau/6)*t*3));
    light.emissiveIntensity=age<0?1:4;
    root.visible=age<.22;root.scale.setScalar(scale*(1-t*t));
  };
}

// Each endpoint has its own surface pivot. In a pair, both axes face inward.
function emitter({root,joint,disc,plate,loop,lamp}){
  const light=lamp('Bridge');
  plate(root,7,1.8,17,0,.91,0,'rubber',.65);
  plate(root,8,2,16,0,2.1,0,'steel',.83);
  disc(root,5,2.7,3,'graphite',4.44,8);
  disc(root,4.15,.74,4.54,'plum',3.98,12);
  loop(root,3.38,5,.24,light);
  disc(root,2.89,.82,5.04,'glass',2.51);
  disc(root,1.8,.4,5.51,light,1.5,6);
  const poles=[-1,1].map((s,i)=>{
    const wing=joint(root,'Fin'+i);
    plate(wing,6.9,3.3,4.5,0,3.54,0,'ceramic',1.1);
    plate(wing,4.2,.34,3.8,0,5.28,0,'graphite');
    plate(wing,3.1,.18,.84,0,5.5,s*.77,light);
    plate(wing,1.72,.18,.43,0,5.5,-s*.41,'steel');
    return wing;
  });
  return ({age,trigger=-1,hidden=false})=>{
    const p=smooth(age,0,.25);
    poles.forEach((wing,i)=>wing.position.z=(i?1:-1)*(5.3+2.2*p));
    light.emissive.setHex(trigger>=0?0xff8756:p<1?0xffbf64:0xbe88ff);
    root.visible=!hidden;
  };
}

const numbers=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
function disarm({root,joint,disc,plate,loop,lamp,radial}){
  const light=lamp('Pulse'),clock=lamp('Time'),glass=lamp('Unlit',0x271b38);
  disc(root,10.9,1.6,.84,'rubber',11.3,12);
  disc(root,11.4,2.85,2.85,'graphite',10.7,12);
  disc(root,10.55,1.25,4.7,'steel',9.8,24);
  loop(root,9.63,5.27,.22,light);
  const petals=radial(root,6,'Track',(g,i)=>{
    const wing=joint(g,'Anchor'+i);
    plate(wing,7.6,3.35,5.5,0,2.29,0,'rubber',1.08);
    plate(wing,7.3,3,5.8,0,3,0,'plum',1.28);
    plate(wing,7.7,2.43,4.42,0,4.36,.85,'ceramic',.87);
    plate(wing,4.7,.9,3.51,0,5.41,.95,'graphite');
    plate(wing,3.28,.24,.65,0,5.93,1.82,light);
    for(const s of [-1,1])disc(wing,.46,.36,5.56,'steel',.46,6,s*2.99,.84);
    plate(wing,4.2,.84,.18,0,3.84,3.14,light);
    return wing;
  });
  disc(root,9.22,1.35,5.51,'rubber');
  disc(root,6.99,.63,6.12,'bolt');
  disc(root,6.64,.64,6.31,'glass');
  loop(root,5.83,6.64,.085,'plum');
  const steps=radial(root,24,'Timer',g=>plate(g,1.54,.26,1.14,0,6.32,8.06,light));
  const bars=[[0,-3.72],[2,-1.86],[2,1.86],[0,3.72],[-2,1.86],[-2,-1.86],[0,0]]
    .map(([x,z])=>plate(root,x?.82:3.51,.18,x?3.15:.76,x,6.72,z,clock));
  return ({age})=>{
    const fuse=wardenSpec.X.fuse,t=Math.max(0,age),remaining=Math.max(0,fuse-t);
    const p=smooth(t,0,.42),pulse=Math.pow(.5+.5*Math.cos(t*tau*(remaining<=2?4:1)),3);
    petals.forEach(w=>w.position.z=9.28+3.35*p);
    light.emissive.setHex(remaining===0?0xf8ecff:remaining<=2?0xff6836:0xb858ff);
    light.emissiveIntensity=age<0?.6:1+.85*pulse;
    clock.emissive.setHex(remaining<=2&&remaining>0?0xffb17b:0xf4dbff);
    steps.forEach((b,i)=>b.material=i<Math.ceil(remaining*4)?light:glass);
    bars.forEach((b,i)=>b.material=numbers[Math.ceil(remaining)].includes('abcdefg'[i])?clock:glass);
    root.visible=t<fuse+.22;
  };
}

const builders={Q:interceptor,C:charge,E:emitter,X:disarm};
export function wardenDevice(key,unit=metre){
  const kit=workshop(key,unit),update=builders[key](kit);
  update({age:-1});
  return {root:kit.root,update,dispose:kit.dispose};
}
