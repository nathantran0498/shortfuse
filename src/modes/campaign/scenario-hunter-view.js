import * as T from 'three';
import {concealed} from './scenario-hunters.js';
import {attacks} from './scenario-stages.js';

// A camera-facing volume of drifting vapour replaces the rig until the scan.
// Its silhouette deliberately has no head or limbs to aim at.
function vapour(root,alpha){
  const material=new T.ShaderMaterial({
    uniforms:{t:{value:0},warning:{value:0},size:{value:alpha?1.39:1}},
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 v;
      uniform float size;
      void main(){
        v=uv;
        vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
        eye.xy+=vec2(position.x*2.25,(position.y+.5)*2.38)*size;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float t,warning;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
        a+=dot(a,a.yzx+19.19);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 b=floor(p),q=fract(p);q=q*q*(3.-2.*q);
        return mix(mix(hash(b),hash(b+vec2(1.,0.)),q.x),
          mix(hash(b+vec2(0.,1.)),hash(b+1.),q.x),q.y);
      }
      void main(){
        vec2 p=(v-.5)*2.;
        vec2 drift=vec2(p.x*3.8,p.y*2.3-t*.94);
        float n=.56*noise(drift)+.29*noise(drift*2.2+t*.3)+.15*noise(drift*5.1);
        float d=length(vec2(1.38*(p.x+.13*sin(p.y*4.-t*2.)+.31*(n-.5)),p.y));
        float cloud=smoothstep(.04,.48,.48-d*.65+.98*(n-.48))*(1.-smoothstep(.64,.97,d));
        float rim=pow(max(0.,1.-abs(d+(.5-n)*1.5-.38)*6.),3.);
        vec3 c=mix(vec3(.009,.012,.056),mix(vec3(.11,.64,.93),vec3(1.,.075,.46),warning),rim*.88);
        gl_FragColor=vec4(c,cloud*(.53+warning*.36));
        #include <colorspace_fragment>
      }`
  });
  const m=new T.Mesh(new T.PlaneGeometry(1,1),material);
  m.frustumCulled=false;m.name='UV mist';root.add(m);
  return (z,hidden)=>{
    m.visible=hidden;
    material.uniforms.t.value=z.life+z.id*7.17;
    material.uniforms.warning.value=z.action?1:0;
  };
}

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
  const mist=vapour(root,alpha);
  return z=>{
    const hidden=concealed(z);
    mist(z,hidden);
    const fading=z.hp&&z.uvField?.active<1;
    for(const m of materials){
      m.visible=!hidden;
      m.emissive.set(z.hp?0x7531e9:alpha?0xca154f:0x000000);
      m.emissiveIntensity=(alpha?(z.hp?3.3:1.25):.24)*(fading?1+.65*Math.sin(z.life*19):1);
    }
    if(crystal){
      crystal.visible=!hidden;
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
