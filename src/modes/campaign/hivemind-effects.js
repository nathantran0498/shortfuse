import * as T from 'three';
import {paint} from './scenario-scenery.js';

const tau=2*Math.PI,up=new T.Vector3(0,1,0);
const {smoothstep}=T.MathUtils;

// Render-only randomness. Skipping a frame or starting at a later wave must
// never consume a roll from the combat simulation or replay a queued event.
function sequence(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
function brush(cloud){
  return paint(128,128,c=>{
    const random=sequence(23);
    for(let i=0;i<(cloud?80:1);i++){
      const a=random()*tau,r=cloud?random()*37:0;
      const x=64+r*Math.cos(a),y=64+r*Math.sin(a),w=cloud?11+random()*15:64;
      const g=c.createRadialGradient(x,y,0,x,y,w);
      for(const [u,k] of [[0,1],[.12,.67],[.45,.18],[1,0]])
        g.addColorStop(u,'rgba(255,255,255,'+k*(cloud?.17:1)+')');
      c.fillStyle=g;c.fillRect(x-w,y-w,2*w,2*w);
    }
  });
}

export function nestEffects(){
  const haze=brush(true),glint=brush(false);
  const shard=new T.OctahedronGeometry(1);
  const lightMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const chipMat=new T.MeshLambertMaterial({flatShading:true});
  const transform=new T.Object3D(),speed=new T.Vector3();
  const white=new T.Color(0xfff6d4);
  let seed=705;
  function sprite(parent,map,color){
    const o=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,depthWrite:false,
      blending:map===glint?T.AdditiveBlending:T.NormalBlending}));
    parent.add(o);return o;
  }
  function vapour(parent,x,y,z,color,size){
    const puffs=Array.from({length:4},()=>sprite(parent,haze,color));
    return age=>{
      for(const [i,o] of puffs.entries()){
        const u=(age-i*.105)/1.22;
        o.visible=u>0&&u<1;
        if(!o.visible)continue;
        const phase=i*2.4;
        o.position.set(x+size*(.12+u*.38)*Math.cos(phase),y+size*(.09+u*1.42),z+size*.23*Math.sin(phase));
        o.scale.setScalar(size*(.3+u*1.34));
        o.material.rotation=phase+u*(i%2?1:-1);
        o.material.opacity=.68*smoothstep(u,0,.12)*(1-u)**2;
      }
    };
  }
  // A hot streak is aligned with its instantaneous velocity. Heavier chips
  // spin outwards, rebound once at floor level and settle before shrinking.
  function burst(parent,name,color,size,{chips=10,sparks=36,smoke=false,falling=false}={}){
    const group=new T.Group();parent.add(group);group.name=name;group.visible=false;
    const random=sequence(++seed),tint=new T.Color(color);
    const flash=sprite(group,glint,color),star=sprite(group,glint,0xffffe1);
    const plume=smoke?vapour(group,0,0,0,0x9c8883,size):null;
    function cloud(count,hot){
      const mesh=new T.InstancedMesh(shard,hot?lightMat:chipMat,count);
      mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      group.add(mesh);
      const samples=Array.from({length:count},(_,i)=>{
        const a=i*2.39996+random()*.37;
        const r=falling?.32+random()*.99:(.75+random()*(hot?7:3))*Math.sqrt(size);
        const col=tint.clone().lerp(white,random()**3);
        const color=hot?col.multiplyScalar(1.46):i%3?col:new T.Color(0x4f4856);
        return {color,x:Math.cos(a)*r,z:Math.sin(a)*r,y:falling?-random()*2:(random()*(hot?9:6)-1.6)*Math.sqrt(size),
          delay:random()*(falling?.34:.067),life:falling?.62+random()*.46:hot?.23+random()*.52:.72+random()*.47,
          width:(falling?.022+random()*.014:hot?.009+random()*.013:.036+random()*.05)*size,spin:random()*14+6};
      });
      return (age,floor)=>{
        let used=0;
        for(const v of samples){
          const t=age-v.delay;
          if(t<0||t>=v.life)continue;
          const w=v.width*(1-smoothstep(t/v.life,.53,1));
          const impact=(v.y+Math.sqrt(v.y*v.y+19.62*Math.max(0,-floor-w)))/9.81;
          let y=t*(v.y-4.905*t),vy=v.y-9.81*t,slide=t;
          if(t>=impact){
            const dt=t-impact;
            vy=(9.81*impact-v.y)*.32;
            y=floor+w+Math.max(0,dt*(vy-4.905*dt));
            vy-=9.81*dt;
            slide=impact+Math.min(dt,.21)*.31;
          }
          transform.position.set(v.x*slide,y,v.z*slide);
          if(hot){
            speed.set(v.x,vy,v.z);
            transform.scale.set(w,w*speed.length()*1.35,w);
            transform.quaternion.setFromUnitVectors(up,speed.normalize());
          }else{
            const a=v.spin*Math.min(t,impact+.18);
            transform.scale.set(w,w*1.67,w*.62);transform.rotation.set(a,v.spin+a*.79,a*.6);
          }
          transform.updateMatrix();mesh.setMatrixAt(used,transform.matrix);
          mesh.setColorAt(used,v.color);
          used++;
        }
        mesh.count=used;mesh.visible=used>0;
        if(used){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
      };
    }
    const sparksAt=cloud(sparks,true),chipsAt=chips?cloud(chips,false):null;
    return (age,x,y,z)=>{
      group.visible=age>=0&&age<(smoke||falling?1.55:1.27);
      if(!group.visible)return;
      group.position.set(x,y,z);
      const fade=(1-smoothstep(age,0,.29))**2*(falling?.38:1);
      flash.scale.setScalar(size*(1.5+3*fade));flash.material.opacity=.92*fade;
      star.scale.set(size*4.4,size*.37,1);star.material.rotation=-.28;star.material.opacity=fade;
      const floor=-y-parent.position.y;
      sparksAt(age,floor);chipsAt?.(age,floor);plume?.(age);
    };
  }

  // Thick branching plasma with a white spine. Geometry is reused even for
  // multiple tower collisions, and every filament meets the same two sockets.
  function arc(parent,name){
    const group=new T.Group();group.name=name;group.visible=false;parent.add(group);
    const pieces=18,branches=3;
    const paths=[0xf1ddff,0x7936fa].map((color,i)=>{
      const m=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,5,1,true),new T.MeshBasicMaterial({
        color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),pieces*branches);
      group.add(m);m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);return m;
    });
    const a=new T.Vector3(),b=new T.Vector3(),dir=new T.Vector3();
    return (age,start,end,power=1)=>{
      group.visible=power>.01;
      if(!group.visible)return;
      const random=sequence(1248+Math.floor(age*22));
      const spread=Math.min(.56,.085*start.distanceTo(end));
      for(const [i,m] of paths.entries())m.material.opacity=(i?.46:.94)*power;
      for(let j=0;j<branches;j++){
        a.copy(start);
        for(let i=1;i<=pieces;i++){
          const u=i/pieces,w=spread*(j?.98:.38)*Math.sin(Math.PI*u);
          b.lerpVectors(start,end,u);
          b.x+=w*(random()*2-1);b.y+=w*(random()*2-1);b.z+=w*(random()*2-1);
          dir.subVectors(b,a);
          const length=dir.length();
          transform.position.lerpVectors(a,b,.5);
          transform.quaternion.setFromUnitVectors(up,dir.normalize());
          for(let k=0;k<paths.length;k++){
            const r=(k?.094:.024)*(j?.51:1)*power;
            transform.scale.set(r,length+r*.64,r);transform.updateMatrix();
            paths[k].setMatrixAt(j*pieces+i-1,transform.matrix);
          }
          a.copy(b);
        }
      }
      for(const m of paths)m.instanceMatrix.needsUpdate=true;
    };
  }
  return {burst,vapour,arc};
}
