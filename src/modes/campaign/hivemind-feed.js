import * as T from 'three';
import {mergeGeometries} from '../../../vendor/BufferGeometryUtils.js';
import {scenery} from './scenario-scenery.js';

const {smoothstep}=T.MathUtils;
const pi=Math.PI,cutHeight=1.36;
const V=(...args)=>new T.Vector3(...args);
function mesh(parent,geometry,material){
  const o=new T.Mesh(geometry,material);parent.add(o);return o;
}

// Local +Y runs from the socket towards the break. Both halves share a seam
// at rest. After severing, sample the tangent down the hose and integrate it
// along its length so the braid and the steel sleeves bend together.
function span(parent,upper){
  const g=new T.Group();parent.add(g);g.name=upper?'Ceiling feed':'Floor feed';
  g.position.y=upper?7.51:.26;
  g.rotation.order='YXZ';g.rotation.x=upper?pi:0;
  // Compensate for the slack of the braid so both ends meet at cutHeight.
  const slack=upper?.22:.15;
  const length=Math.abs(cutHeight-g.position.y)/(1-slack**2/4+slack**4/64);
  const parts=scenery(g);
  const rings=upper?17:3;
  for(let i=0;i<rings;i++){
    const y=(i+.5)*length/rings;
    parts.cylinder(0,y,0,.266,.129,i%3?0x354254:0xb07642);
    parts.cylinder(0,y-.059,0,.28,.038,0x556074);
    parts.cylinder(0,y+.075,0,.274,.026,0xffc05c,0,0,true);
  }
  parts.finish();
  const sleeve=new T.MeshStandardMaterial({color:0x67251d,metalness:.42,roughness:.52});
  mesh(g,new T.CylinderGeometry(.198,.198,length,16,rings*4).translate(0,length/2,0),sleeve);
  const hot=new T.MeshBasicMaterial();
  const braid=Array.from({length:5},(_,k)=>{
    const path=new T.CatmullRomCurve3(Array.from({length:rings*4+1},(_,j)=>{
      const u=j/(rings*4),a=2*pi*k/5+(1-u)*length*2.28;
      return V(.193*Math.cos(a),u*length,.193*Math.sin(a));
    }));
    return new T.TubeGeometry(path,rings*5,.042,6);
  });
  mesh(g,mergeGeometries(braid),hot);
  for(const part of braid)part.dispose();
  const axes=Array.from({length:64},()=>({x:0,y:0,c:1,s:0}));
  const surfaces=g.children.map(o=>{
    o.frustumCulled=false;
    if(o.material.vertexColors&&o.material.isMeshBasicMaterial)o.material.color.setHex(0xffd078);
    const {position,normal}=o.geometry.attributes;
    position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
    return {position,normal,rest:position.array.slice(),norm:normal.array.slice()};
  });
  const tip=new T.Group();g.add(tip);tip.name='Severed tip';tip.visible=false;
  const core=new T.MeshBasicMaterial();
  mesh(tip,new T.CylinderGeometry(.175,.186,.09,12),core);
  const ends=[];
  for(let i=0;i<8;i++){
    const a=i*pi/4;
    const points=[.19,.23,.28].map((r,j)=>V(Math.sin(a)*r,j*(.042+.024*(i%4)),Math.cos(a)*r));
    ends.push(new T.TubeGeometry(new T.CatmullRomCurve3(points),5,.023,5));
  }
  mesh(tip,mergeGeometries(ends),core);
  for(const end of ends)end.dispose();
  const glow=parts.light(0,0,0,0xff6d17,1.4);
  tip.add(glow);glow.position.y=.12;
  const trim=g.children.find(o=>o.material?.vertexColors&&o.material.isMeshBasicMaterial);
  const bend=length/(axes.length-1);
  let previous;
  return (age,yaw,heat)=>{
    const broken=age>=0;
    const t=broken?Math.min(2.3,age):-1;
    hot.color.setHex(broken?0xff5215:heat>.99?0xfff8d6:0xff7721);
    hot.color.multiplyScalar(broken?.015+1.28*Math.exp(-t*6):.69+.39*heat);
    trim.material.color.setScalar(broken?.045+.95*Math.exp(-t*8):1);
    g.rotation.y=yaw;
    if(t===previous)return;
    previous=t;
    tip.visible=broken;
    core.color.setHex(0xff7723).multiplyScalar(.046+2.1*Math.exp(-Math.max(0,t)*2.25));
    glow.material.opacity=broken?Math.exp(-t*2.9):0;
    // The upper length spools through the overhead socket. The lower length
    // swings down with a short rebound and comes to rest above the deck.
    const pull=upper?4.44*(1-Math.exp(-Math.max(t-.025,0)*2.96)):0;
    const rebound=Math.max(0,t-.44);
    const drop=1.51*smoothstep(t,0,.44)-.22*Math.max(0,Math.sin(rebound*15))*Math.exp(-rebound*6);
    for(let i=0;i<axes.length;i++){
      const u=i/(axes.length-1),a=axes[i],prev=axes[i-1];
      const curve=slack*Math.cos(u*pi*2)*(broken?Math.exp(-t*5):1);
      const whip=upper?1.31*u*Math.sin(t*12-u*2+1.3)*Math.exp(-3.36*t)*smoothstep(t,0,.1):
        drop*(1.092-.77*(1-smoothstep(u,0,.24)))+.42*(u-.5)*Math.sin(pi*smoothstep(t,0,.44));
      const angle=curve+(broken?whip:0);
      a.s=Math.sin(angle);a.c=Math.cos(angle);
      if(i){
        const step=Math.min(bend,Math.max(0,u*length-pull));
        a.x=prev.x+step*(prev.s+a.s)*.5;a.y=prev.y+step*(prev.c+a.c)*.5;
      }
    }
    const last=axes.at(-1);
    tip.position.set(last.x,last.y,0);tip.rotation.z=-Math.atan2(last.s,last.c);
    for(const {position,normal,rest,norm} of surfaces){
      const out=position.array,n=normal.array;
      for(let j=0;j<rest.length;j+=3){
        const f=T.MathUtils.clamp(rest[j+1]/bend,0,axes.length-1);
        const i=Math.min(Math.floor(f),axes.length-2),a=axes[i],b=axes[i+1],k=f-i;
        const c=a.c+(b.c-a.c)*k,s=a.s+(b.s-a.s)*k;
        out[j]=a.x+(b.x-a.x)*k+rest[j]*c;
        out[j+1]=a.y+(b.y-a.y)*k-rest[j]*s;
        n[j]=norm[j]*c+norm[j+1]*s;
        n[j+1]=norm[j+1]*c-norm[j]*s;
      }
      position.needsUpdate=normal.needsUpdate=true;
    }
  };
}

export function wire(scene,q,fx){
  const g=new T.Group();scene.add(g);g.position.set(q.x,0,q.z);
  const {cylinder,light,finish}=scenery(g);
  for(const y of [.15,7.48]){
    cylinder(0,y,0,.49,.29,0x36475a);
    cylinder(0,y,0,.51,.077,0xb17438);
  }
  finish();
  const floor=new T.Group();g.add(floor);
  const socket=scenery(floor);
  for(let i=0;i<4;i++){
    const a=i*pi/2;
    socket.box(1.29*Math.sin(a),.025,1.29*Math.cos(a),.39,.018,.14,0xffa437,a,0,true);
  }
  socket.finish();
  const mark=mesh(floor,new T.RingGeometry(1.11,1.18,64),new T.MeshBasicMaterial({color:0xffa437}));
  mark.rotation.x=-pi/2;mark.position.y=.031;
  const upper=span(g,true),lower=span(g,false);
  const glow=light(0,cutHeight,.25,0xff6721,2.3);
  const pulses=Array.from({length:3},()=>light(0,0,0,0xff831a,1.56));
  const sever=fx.burst(g,'Feed rupture',0xff7915,1.08,{chips:17,sparks:72,smoke:true});
  const embers=fx.burst(g,'Ceiling sparks',0xff731a,.55,{chips:0,sparks:22,falling:true});
  const slash=mesh(g,new T.RingGeometry(.77,1,64,1,-pi*.63,pi*1.56),new T.MeshBasicMaterial({
    color:0xffd38a,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));
  slash.position.y=cutHeight;
  const heat=light(0,.32,0,0xff6618,2.6);
  return (t,feed)=>{
    const age=feed.cut?t-(feed.cutAt??-3):-1;
    const yaw=feed.cutYaw??Math.sign(q.x)*.43;
    const power=feed.targeted?1:feed.held/feed.seconds;
    upper(age,yaw,power);lower(age,yaw,power);
    floor.visible=glow.visible=!feed.cut;
    mark.material.color.setHex(feed.targeted?0xfffbe8:0xffa437);
    glow.material.opacity=power*.54+.49+.22*Math.sin(t*6);
    for(const [i,o] of pulses.entries()){
      o.visible=age<0||age<.48&&i===0;
      if(!o.visible)continue;
      const a=t*4+i*2*pi/3;
      o.position.set(.268*Math.cos(a),feed.cut?cutHeight+age*12.9:.38+(t*2.26+i*2.28)%6.84,.268*Math.sin(a));
      o.scale.setScalar(feed.cut?3.5:1.64);
      o.material.opacity=feed.cut?1-age:.61;
    }
    slash.visible=age>=0&&age<.255;
    if(slash.visible){
      slash.rotation.set(pi*.56,yaw+age*6,.32,'YXZ');
      slash.scale.setScalar(.27+smoothstep(age,0,.26)*1.31);
      slash.material.opacity=(1-age/.255)**1.7;
    }
    heat.visible=age>=0&&age<1.38;heat.material.opacity=heat.visible?.69*(1-age/1.38)**2:0;
    sever(age,0,cutHeight,0);
    embers(age-.91,0,5.36,0);
  };
}
