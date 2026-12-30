import * as T from 'three';
import {paint} from './scenario-scenery.js';
import {pickupOutline} from '../../effects/pickup-outline.js';
import {flowers,relay,lift} from './greenhouse-mission.js';

const tau=Math.PI*2;
function add(parent,geometry,material,x=0,y=0,z=0){
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function group(parent,x,y,z){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
const lit=(color,extras)=>new T.MeshBasicMaterial({color,...extras});
const haze={depthWrite:false,transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide};
const ring=(g,r,w,y,m)=>add(g,new T.RingGeometry(r-w,r,96).rotateX(-Math.PI/2),m,0,y);
function arrows(scene){
  const path=group(scene,0,.036,0);
  const chevron=new T.Shape();
  chevron.moveTo(-.32,.21);chevron.lineTo(0,-.19);chevron.lineTo(.32,.21);
  chevron.lineTo(.32,.04);chevron.lineTo(0,-.37);chevron.lineTo(-.32,.04);
  const geo=new T.ShapeGeometry(chevron).rotateX(Math.PI/2);
  const nodes=[[0,2.5],[-3,-.94],[-8.15,-.94],[-9,.3]];
  for(let i=1;i<nodes.length;i++){
    const [x,z]=nodes[i-1],dx=nodes[i][0]-x,dz=nodes[i][1]-z,n=Math.ceil(Math.hypot(dx,dz)/.84);
    for(let j=0;j<n;j++){
      const arrow=add(path,geo,lit(0xbf99ff,{...haze}),x+dx*j/n,0,z+dz*j/n);
      arrow.rotation.y=Math.atan2(-dx,-dz);
    }
  }
  return (t,mission)=>{
    path.visible=!!mission?.tutorial;
    if(path.visible)path.children.forEach((m,i)=>m.material.opacity=.42+.58*Math.pow(.5+.5*Math.cos(7*t-i*.88),3));
  };
}

// A folded blade with veined colour gradients. All the petals in a whorl
// share geometry and open as a single instanced draw.
function blade(){
  const pts=[],cols=[],indices=[];
  for(let i=0;i<=14;i++){
    const u=i/14,w=.018+.36*Math.sin(Math.PI*u)**.72;
    for(let j=-2;j<=2;j++){
      pts.push(j*.5*w,u*1.36,.185*Math.sin(Math.PI*u)-.13*u*u-.11*w*j*j);
      const c=new T.Color(0x380e48).lerp(new T.Color(0xfa336f),u).lerp(new T.Color(0xffb668),u**6);
      c.multiplyScalar(!j?1.5:j<0?.72:1);
      cols.push(c.r,c.g,c.b);
      const n=pts.length/3-1;
      if(i&&j>-2)indices.push(n-6,n-5,n,n-6,n,n-1);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setIndex(indices);g.computeVertexNormals();
  return g;
}
function bloom(scene,q,petal,light){
  const g=group(scene,q.x,q.y,q.z),open=new T.Object3D();
  const whorl=new T.InstancedMesh(petal,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),16);
  whorl.frustumCulled=false;g.add(whorl);
  const amber=add(g,new T.IcosahedronGeometry(q.radius,1),new T.MeshStandardMaterial({
    color:0xffd68a,emissive:0xff810d,roughness:.23,flatShading:true
  }));
  const seams=add(g,new T.IcosahedronGeometry(q.radius*1.01,1),lit(0xffecad,{wireframe:true}));
  const shine=light(q.x,q.y,q.z,0xffb445,3.75);
  const halo=ring(g,.74,.042,0,lit(0xffeca8,haze));
  const stem=new T.CatmullRomCurve3([new T.Vector3(0,.35,0),new T.Vector3(.27,1,-.18),
    new T.Vector3(-.18,2.33,.28),new T.Vector3(.13,4,.19),new T.Vector3(0,5.8,0)]);
  add(g,new T.TubeGeometry(stem,32,.116,8),new T.MeshLambertMaterial({color:0x126656}));
  for(let j=0;j<2;j++){
    const p=stem.getPoints(48).map((v,i)=>v.add(new T.Vector3(.14*Math.cos(i*.39+j*3),0,.14*Math.sin(i*.39+j*3))));
    add(g,new T.TubeGeometry(new T.CatmullRomCurve3(p),48,.032,5),lit(j?0x5ca38b:0xff5681));
  }
  let fraction=0,prev=0;
  return (t,f,active)=>{
    if(!f){g.visible=shine.visible=false;fraction=0;return;}
    const age=f.hp?0:t-f.burst;
    g.visible=age<.7;
    shine.visible=g.visible&&!!(active||!f.hp);
    if(!g.visible)return;
    const dt=Math.min(.12,Math.max(0,t-prev));prev=t;
    fraction=T.MathUtils.damp(fraction,active||!f.hp?1:0,18,dt);
    const burst=f.hp?0:age/.7;
    for(let i=0;i<16;i++){
      const a=i*2.4+t*.18;
      open.position.set(Math.sin(a)*(.21+burst*1.65),.68-burst*burst*1.52,Math.cos(a)*(.21+burst*1.65));
      open.rotation.set(Math.PI-.42-(i%2?.97:1.45)*fraction+burst*4,a,.1*Math.sin(i+t*2),'YXZ');
      open.scale.setScalar((i%2?.94:1.05)*(1-burst));
      open.updateMatrix();whorl.setMatrixAt(i,open.matrix);
    }
    whorl.instanceMatrix.needsUpdate=true;
    amber.visible=seams.visible=!!(f.hp&&active);
    amber.rotation.y=seams.rotation.y=t*.75;
    amber.material.emissive.setHex(t-f.flash<.1?0xfffdf2:0xff7305);
    shine.material.opacity=f.hp?.66:1-burst;shine.scale.setScalar(3.6+burst*6);
    halo.visible=!!active||!f.hp;
    halo.scale.setScalar(1+burst*4);halo.material.opacity=1-burst;
    halo.geometry.setDrawRange(0,6*Math.ceil(96*f.hp/f.maxHP));
  };
}

function guide(scene,i,texture){
  const g=group(scene,0,0,0),r=relay.radius,color=i?0xffb458:0x35ffe1;
  const rim=ring(g,r,.088,.027,lit(color)),pulse=ring(g,r-.17,.046,.036,lit(color,haze));
  add(g,new T.CircleGeometry(r,64).rotateX(-Math.PI/2),lit(color,{...haze,opacity:.13}),0,.022);
  const shaft=add(g,new T.CylinderGeometry(.14,r,7.8,40,1,true),lit(color,{...haze,map:texture}),0,3.94);
  add(g,new T.CylinderGeometry(.36,.29,.32,24),new T.MeshStandardMaterial({color:0x224058}),0,8);
  add(g,new T.CylinderGeometry(.2,.2,.08,24),lit(color),0,7.83);
  return (time,d)=>{
    g.visible=d?.wave===2&&!d.done;
    if(!g.visible)return;
    const q=d.beams[i];
    g.position.set(q.x,0,q.z);
    shaft.material.opacity=q.occupied?.8:.48;
    rim.material.color.setHex(q.occupied?0xf3ffff:color);
    pulse.scale.setScalar(.75+.24*Math.sin(time*3));
  };
}

export function liftDeck(){
  const g=new T.Group();
  const floor=paint(512,512,c=>{
    c.translate(256,256);c.fillStyle='#0b202b';c.fillRect(-256,-256,512,512);
    for(let k=-8;k<=8;k++){
      c.fillStyle=k%2?'#344752':'#30434d';c.fillRect(-256,k*32,512,30);
      for(const s of [-1,1]){c.fillStyle='#101d2a';c.fillRect(s*153,k*32+8,10,10);}
    }
    for(let k=0;k<80;k++){
      c.rotate(tau/80);c.fillStyle=k%4?'#eab366':'#fce4af';c.fillRect(-5,204,10,25);
    }
    c.textAlign='center';c.fillStyle='#c2ede8';c.font='900 42px sans-serif';c.fillText('HIVEMIND',0,9,258);
    c.font='900 25px sans-serif';c.fillText('LIFT   /   04',0,-44);
    for(const y of [34,76]){
      c.lineWidth=16;c.strokeStyle='#a5cdc8';c.beginPath();c.moveTo(-65,y);c.lineTo(0,y+26);c.lineTo(65,y);c.stroke();
    }
  });
  add(g,new T.CircleGeometry(lift.radius,80).rotateX(-Math.PI/2),lit(0xffffff,{map:floor}));
  return g;
}
function elevator(scene){
  const g=liftDeck();
  g.position.set(lift.x,.018,lift.z);scene.add(g);
  const rim=ring(g,lift.radius,.113,.009,lit(0x1c374a)),halo=ring(g,lift.radius-.28,.047,.016,lit(0x30ffdf,haze));
  const gem=group(scene,0,0,0);
  const core=add(gem,new T.OctahedronGeometry(1),new T.MeshStandardMaterial({color:0xff5c99,emissive:0xf10846,metalness:.4,roughness:.2}));
  core.scale.set(.26,.48,.26);
  const outline=pickupOutline(core);
  for(const k of [-1,1])ring(gem,.41,.032,k*.06,lit(0xffc479)).rotation.z=k*.77;
  return (time,d)=>{
    const target=d?.core||d?.carrier;
    gem.visible=!!target;
    if(target){
      gem.position.set(target.x,(d.carrier?2.46:.8)+Math.sin(time*4)*.075,target.z);
      gem.rotation.set(.14,time*1.65,0);outline(time);
    }
    halo.visible=!!(d?.powered||d?.carrier);
    halo.material.opacity=.64+.36*Math.sin(time*4);
    rim.material.color.setHex(d?.powered?0x70ffdc:d?.carrier?0xffc660:0x284153);
  };
}

export function greenhouseView(scene,light){
  const path=arrows(scene),petal=blade(),buds=flowers.map(f=>bloom(scene,f,petal,light)),exit=elevator(scene);
  const texture=paint(4,256,c=>{
    const gradient=c.createLinearGradient(0,0,0,256);
    for(const [f,a] of [[0,.6],[.14,.12],[.76,.045],[.96,.16],[1,.78]])gradient.addColorStop(f,'rgba(255,255,255,'+a+')');
    c.fillStyle=gradient;c.fillRect(0,0,4,256);
  });
  const beams=[0,1].map(i=>guide(scene,i,texture));
  return (time,d,lamp)=>{
    path(time,d);exit(time,d);
    for(const [i,b] of buds.entries())b(time,d?.wave===1?d.flowers[i]:null,lamp?.active);
    for(const update of beams)update(time,d);
  };
}
