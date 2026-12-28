import * as T from 'three';
import {paint} from './scenario-scenery.js';

// The GLB's rest-space chest faces +Z. Both the shot test and the glow use
// the same socket, so the target follows the twist during Quake and Charge.
export function hiveSkin(root,nodes){
  const heart=nodes.core=new T.Group(),spine=nodes.Spine02;
  heart.position.copy(spine.worldToLocal(new T.Vector3(.007,2.56,.416)));
  spine.getWorldQuaternion(heart.quaternion).invert();
  spine.add(heart);
  const glow=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [f,a] of [[0,1],[.1,.76],[.26,.31],[.68,.11],[1,0]])g.addColorStop(f,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const flash=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xff8625,blending:T.AdditiveBlending,depthWrite:false}));
  flash.position.z=.098;heart.add(flash);
  const crest=new T.Mesh(new T.RingGeometry(.232,.25,6),new T.MeshBasicMaterial({
    color:0xffda5c,side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,depthWrite:false
  }));
  crest.position.z=.09;heart.add(crest);
  // A swarm spirals out of the shoulder cells. It is a single point buffer
  // recycled for the spawn, each call, the stomp debris and the death burst.
  const geo=new T.BufferGeometry(),coords=new T.BufferAttribute(new Float32Array(144*3),3);
  geo.setAttribute('position',coords);
  const swarm=new T.Points(geo,new T.PointsMaterial({size:.06,color:0xffba32,depthWrite:false,
    transparent:true,blending:T.AdditiveBlending}));
  swarm.frustumCulled=false;root.add(swarm);
  const rings=[];
  for(let i=0;i<3;i++){
    const mesh=new T.Mesh(new T.RingGeometry(.974,1,48),new T.MeshBasicMaterial({
      transparent:true,side:T.DoubleSide,color:0xffc44d,blending:T.AdditiveBlending,depthWrite:false
    }));
    root.add(mesh);rings.push(mesh);
  }
  return z=>{
    const a=z.action,call=a?.name==='HiveCall',quake=a?.name==='Quake',dead=!z.hp;
    const pulse=.5+.5*Math.sin(z.life*(z.enraged?14:7));
    const size=dead?.1:z.coreOpen?1.58:call?1.13:.61;
    flash.material.color.setHex(z.coreOpen?0xffdc63:z.enraged?0xff4811:0xff9920);
    flash.scale.setScalar(size*(1+.22*pulse));
    crest.visible=!!z.coreOpen&&!dead;crest.rotation.z=z.life*.86;crest.material.opacity=.6+.4*pulse;
    const t=dead?1.8-z.dead:a?.age||0;
    const blast=dead||quake,after=quake?t-a.impact:t;
    for(const [i,ring] of rings.entries()){
      const f=(after-i*.14-(call?.65:0))/(call?1.12:.58);
      ring.visible=(call||blast)&&f>0&&f<1;
      if(!ring.visible)continue;
      ring.scale.setScalar(.15+(blast?8.8:4.2)*f);
      ring.position.set(0,blast?.1+i*.08:2.5+.57*f,blast?0:.14+f*1.6);
      ring.rotation.x=blast?-Math.PI/2:-.28;
      ring.material.opacity=.85*(1-f);
    }
    swarm.visible=call||dead||a?.name==='Rise'||(quake&&after>0);
    if(!swarm.visible)return;
    swarm.material.opacity=dead?Math.max(0,1-t/1.7):quake?.88:1;
    for(let j=0;j<coords.count;j++){
      const f=blast?Math.min(1,after*(1.15+j%11*.08)):(t*.82+j*.317)%1;
      const r=blast?(.2+f*(1.7+j%13*.45)):.14+f*1.16;
      const theta=j*2.4+(blast?0:f*5.7);
      const y=blast?(dead?1.35*(1-f):0)+4*f*(1-f)*(.45+j%9*.18):call?2.82+f*2.46:f*2.88;
      coords.setXYZ(j,(blast?0:j%2?.98:-.98)+Math.cos(theta)*r,y,Math.sin(theta)*r+.1);
    }
    coords.needsUpdate=true;
  };
}
