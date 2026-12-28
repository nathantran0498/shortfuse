import * as T from 'three';
import {concealed} from './scenario-hunters.js';
import {attacks} from './scenario-stages.js';

// A separate material per pooled instance keeps a reveal from changing siblings
// sharing the same skin. The crest follows the head through Ambush and Death.
export function hunterSkin(root,alpha){
  const materials=[];
  root.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material=o.material.clone();
    m.transparent=true;
    if(alpha){m.color.set(0xffb1ca).multiplyScalar(1.35);m.emissiveMap=m.map;}
    materials.push(m);
  });
  let crystal;
  if(alpha){
    root.scale.multiplyScalar(1.39);
    crystal=new T.MeshStandardMaterial({color:0x4f063d,emissive:0xff2160,emissiveIntensity:.62,
      roughness:.4,metalness:.2,transparent:true});
    // Cancel the imported rest rotation once. The crest then moves with
    // the skull while keeping its base behind the brow in every pose.
    const skull=root.getObjectByName('Head'),crown=new T.Group();
    skull.getWorldQuaternion(crown.quaternion).invert();
    skull.add(crown);
    for(let i=-2;i<=2;i++){
      const spike=new T.Mesh(new T.OctahedronGeometry(1,0),crystal);
      spike.scale.set(.033,.145-.021*Math.abs(i),.045);
      spike.position.set(i*.059,.197-Math.abs(i)*.031,-.033);
      spike.rotation.set(-.26,-.08*i,-.39*i);
      crown.add(spike);
    }
  }
  return (z,eye)=>{
    const hidden=concealed(z,eye);
    const opacity=hidden?.14+.055*Math.sin(z.life*8):1;
    for(const m of materials){
      m.depthWrite=!hidden;
      m.opacity=opacity;
      m.emissive.set(hidden?0x4aa7b6:z.kit.reveal?0x7639ef:alpha?0xca154f:0x000000);
      m.emissiveIntensity=alpha?(z.kit.reveal?3.3:z.enraged?2.6:1.25):.24;
    }
    if(crystal){
      crystal.opacity=opacity;crystal.depthWrite=!hidden;
      crystal.emissiveIntensity=z.enraged?.84:.44;
    }
  };
}

export function chargePaths(scene){
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),pool=[];
  return function update(mobs){
    let used=0;
    for(const z of mobs){
      const a=z.action;
      if((a?.name!=='Ambush'&&a?.name!=='Charge')||a.age>a.impact+.16)continue;
      if(!pool[used]){
        const g=new T.Group();
        for(let j=0;j<4;j++){
          const m=new T.Mesh(plane,new T.MeshBasicMaterial({transparent:true,depthWrite:false,
            color:attacks.Ambush.color,side:T.DoubleSide}));
          g.add(m);
        }
        pool.push(g);scene.add(g);
      }
      const g=pool[used++],r=attacks[a.name].reach,d=a.length+.45;
      for(const m of g.children)m.material.color.set(attacks[a.name].color);
      g.visible=true;g.rotation.y=a.yaw;g.position.set(a.sx,.022,a.sz);
      const [fill,left,right,cursor]=g.children;
      fill.scale.set(2*r,1,d);fill.position.z=d/2;fill.material.opacity=a.fired?.38:.16;
      for(const [i,m] of [left,right].entries()){
        m.position.set((i?1:-1)*r,.006,d/2);m.scale.set(.051,1,d);
      }
      cursor.position.set(0,.012,Math.min(1,a.age/a.impact)*d);
      cursor.scale.set(2*r,1,.11);cursor.material.color.set(0xffd6ff);
    }
    for(let j=used;j<pool.length;j++)pool[j].visible=false;
  };
}
