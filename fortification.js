import * as T from './vendor/three.module.min.js';

import {wallHealth} from './wall-box.js?v=speare1';
const dark=0x111c2a,amber=0xffb341,red=0xff4b28;
const cube=new T.BoxGeometry(),chip=new T.IcosahedronGeometry(1,0);
const metal=new T.MeshStandardMaterial({roughness:.5,metalness:.3});
const light=new T.MeshBasicMaterial();
const up=new T.Vector3(0,1,0);

// Fixed fracture paths on both faces. Reuse the geometry at every health
// level and expose additional branches as the shared pool of armour wears out.
function fractures(w,h) {
  const vertices=[],colors=[],color=new T.Color();
  const segment=(x,y,a,b,width,z,tint)=>{
    const angle=Math.atan2(b-y,a-x),u=Math.sin(angle)*width,v=-Math.cos(angle)*width;
    color.setHex(tint);
    for(const side of [-1,1]) {
      for(const [px,py] of [[x-u,y-v],[x+u,y+v],[a+u,b+v],[a+u,b+v],[a-u,b-v],[x-u,y-v]]) {
        vertices.push(px,py,z*side);
        colors.push(color.r,color.g,color.b);
      }
    }
  };
  let seed=71;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const stages=[];
  const impacts=Array.from({length:7},(_,i)=>({
    x:(i-3)*w+(rnd()-.5)*.36,y:h*(.32+.36*rnd()),tilt:rnd()*Math.PI
  }));
  for(let stage=0;stage<3;stage++) {
    for(const [i,origin] of impacts.entries()) {
      const centre=(i-3)*w;
      for(let arm=0;arm<2;arm++) {
        let {x,y}=origin;
        const direction=origin.tilt+arm*Math.PI+stage*1.05;
        const steps=2+Math.floor(4*rnd());
        for(let j=0;j<steps;j++) {
          const angle=direction+(rnd()-.5)*1.1;
          const length=.08+.18*rnd();
          const a=centre+T.MathUtils.clamp(x-centre+length*Math.cos(angle),-.49,.49);
          const b=T.MathUtils.clamp(y+length*Math.sin(angle),.23,h-.09);
          const width=.025*(1-.64*j/steps);
          segment(x,y,a,b,width,.177,dark);
          segment(x,y,a,b,width*.4,.179,stage===2?red:amber);
          if(j===1) segment(a,b,a+.095*Math.cos(angle+1),b+.1*Math.sin(angle+1),.009,.177,dark);
          x=a;y=b;
        }
      }
    }
    stages.push(vertices.length/3);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  mesh.userData.stages=stages;
  return mesh;
}

export function wallWear(group,o,rails,teamColor) {
  const cracks=fractures(o.w/7,o.h);
  group.add(cracks);
  const strip=light.clone();
  for(const rail of rails) rail.material=strip;
  let previous=o.hp,flash=0;
  group.userData.animate=dt=>{
    if(o.hp<previous) flash=1;
    else flash=Math.max(0,flash-dt*7);
    previous=o.hp;
    const ratio=T.MathUtils.clamp(o.hp/wallHealth,0,1);
    const level=ratio<=.25?3:ratio<=.5?2:ratio<=.8?1:0;
    cracks.geometry.setDrawRange(0,cracks.userData.stages[level-1]||0);
    strip.color.setHex(level===3?red:level===2?amber:teamColor).lerp(white,flash);
    rails.forEach((rail,i)=>{
      // The seven windows form a single gauge, visible from either side.
      rail.scale.x=o.w/7*.85*T.MathUtils.clamp(ratio*7-i,0,1);
      rail.visible=rail.scale.x>0;
    });
  };
  group.userData.animate(0);
  group.userData.dispose=()=>{
    cracks.geometry.dispose();cracks.material.dispose();strip.dispose();
  };
}
const white=new T.Color(0xffffff);

// Positions and velocities are local to the wall, including after rotation.
// Fixed seeds keep the debris independent of game randomness and frame rate.
export function wallBreak(o,ground) {
  const group=new T.Group(),shattered=o.hp<=0;
  group.position.set(o.x,o.y,o.z);
  group.rotation.y=o.yaw;
  const temp=new T.Object3D(),tint=new T.Color();
  const batches=[],life=shattered?1.16:.94;
  group.updateMatrixWorld();
  function batch(geometry,material,perPanel,spark=false) {
    const count=7*perPanel,mesh=new T.InstancedMesh(geometry,material,count);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const parts=[];
    for(let i=0;i<count;i++) {
      const panel=Math.floor(i/perPanel)-3,k=i%perPanel;
      const rnd=n=>T.MathUtils.euclideanModulo(Math.sin((i+1)*71.5+n*121.1)*17371,1);
      const plate=geometry===cube && !spark;
      const p=new T.Vector3((panel+(plate?0:rnd(1)-.5))*o.w/7,
        (k+.5)*o.h/perPanel,(rnd(2)-.5)*.22);
      const speed=shattered?1:.28;
      const v=new T.Vector3((rnd(3)-.5)*4*speed,
        shattered?1+rnd(4)*2.5:-.35,(.6+rnd(5)*3)*speed*(i%2?1:-1));
      if(spark) v.multiplyScalar(1.9);
      const size=plate?new T.Vector3(o.w/7-.045,o.h/perPanel-.03,.23):
        spark?new T.Vector3(.014,.09+.19*rnd(6),.014):new T.Vector3(.05+rnd(6)*.18,.08+rnd(7)*.14,.08);
      const floor=p.clone().addScaledVector(v,.4).applyMatrix4(group.matrixWorld);
      parts.push({p,v,size,spin:2+rnd(8)*7,delay:shattered?0:.034*Math.abs(panel),floor:ground(floor.x,floor.z)-o.y+.08});
      mesh.setColorAt(i,tint.setHex(spark?(i%3?0xffab47:0xfff6cb):plate?(k%2?0x475c71:0x243448):0x78899b));
    }
    batches.push({mesh,parts,spark});group.add(mesh);
  }
  batch(cube,metal,4);
  batch(chip,metal,7);
  if(shattered) batch(cube,light,11,true);
  group.userData.duration=life;
  group.userData.sample=age=>{
    for(const {mesh,parts,spark} of batches) {
      parts.forEach(({p,v,size,spin,delay,floor},i)=>{
        const t=Math.max(0,age-delay),end=spark?.48:life;
        temp.position.copy(p).addScaledVector(v,t);
        temp.position.y-=10*t*t;
        if(temp.position.y<floor) {
          const impact=(v.y+Math.sqrt(Math.max(0,v.y*v.y+40*(p.y-floor))))/20;
          const after=Math.max(0,t-impact);
          temp.position.copy(p).addScaledVector(v,impact+after*.16);
          temp.position.y=floor+Math.max(0,(20*impact-v.y)*.22*after-10*after*after);
        }
        if(spark) temp.quaternion.setFromUnitVectors(up,velocity.copy(v).setY(v.y-20*t).normalize());
        else temp.rotation.set(spin*t*(i%2?-1:1),spin*t*.57,spin*t*.31);
        temp.scale.copy(size).multiplyScalar(1-T.MathUtils.smoothstep(age,end*.46,end));
        temp.updateMatrix();
        mesh.setMatrixAt(i,temp.matrix);
      });
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
  const velocity=new T.Vector3();
  group.userData.sample(0);
  group.userData.dispose=()=>batches.forEach(({mesh})=>mesh.dispose());
  return group;
}
