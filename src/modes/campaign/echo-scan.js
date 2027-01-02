// NEXUS. Source the roster, ability definitions and rigs from the main game.
import * as T from '../../../vendor/three.module.min.js';
import {agents, keys, startKit} from '../../agents/agents.js';
import {cloneRig} from '../../agents/scout.js';

const vec = (x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const smooth = (a,b,x)=>T.MathUtils.smoothstep(x,a,b);
export const replicaRoster = ()=>Object.keys(agents);

export function replicaSquad(team) {
  // Copy the hero identity only. No player profile, status, currency or deployed devices.
  return team.map(({hero})=>{
    if (!Object.hasOwn(agents,hero)) throw new Error('Unknown ECHO target '+hero);
    const definition=agents[hero];
    const actor={hero,role:definition.role,isReplica:true};
    startKit(actor,true,false);
    for (const key of keys) actor.kit[key]=definition[key].max;
    actor.kit.extra=definition.E.max>1;
    return actor;
  });
}

function eyePosition(skin,side) {
  const index=skin.bones.findIndex(b=>b.name===side+'_Eye');
  if (index>=0) return vec().setFromMatrixPosition(skin.boneInverses[index].clone().invert());
  return vec(side==='L'?.021:-.021,.925,.033);
}

// Position in bind space follows the original surface even on animated multipart suits.
const pattern=`
  vec3 p=echoBind;
  float x=abs(p.x),y=p.y;
  float torso=mix(.036,.067,smoothstep(.57,.65,y));
  torso=mix(torso,.017,smoothstep(.69,.748,y));
  torso=mix(torso,.109,smoothstep(.765,.802,y));
  float leg=mix(.114,.085,smoothstep(.12,.41,y));
  float arm=mix(.238,.119,smoothstep(.55,.82,y));
  float d=abs(x-mix(leg,torso,smoothstep(.45,.565,y)));
  d=min(d,max(abs(x-arm),max(.56-y,y-.80)));
  d=max(d,max(.072-y,y-.817));
  float chest=max(abs(y-.742)-.011,x-(y-.731)*.72);
  float lamp=min(d-.00138,max(chest,.024-p.z));
  vec3 eye=p.x>0.?eyeL:eyeR;
  float ey=max(abs(abs(p.x)-abs(eye.x))-.009,abs(y-eye.y+.0046-.13*(x-abs(eye.x)))-.0021);
  ey=max(ey,eye.z-.014-p.z);
  float glow=1.-smoothstep(-.0006,.0008+min(.002,fwidth(d)*.42),min(lamp,ey));
  float grey=dot(diffuseColor.rgb,vec3(.28,.54,.18));
  diffuseColor.rgb=vec3(.012,.016,.025)+sqrt(max(grey,0.))*vec3(.115,.125,.159);
  totalEmissiveRadiance=glow*vec3(1.38,.009,.008)+vec3(1.,.093,.044)*exp(-max(ey,0.)*510.);
`;

function coat(mesh,isEcho,band) {
  const eyeL=eyePosition(mesh.skeleton,'L'),eyeR=eyePosition(mesh.skeleton,'R');
  const previous=mesh.material,mat=mesh.material=previous.clone();
  if(isEcho){
    mat.roughnessMap=null;mat.metalnessMap=null;
    mat.roughness=.33;mat.metalness=.37;
  }
  const key=previous.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+(isEcho?'-echo-body':'-echo-target');
  mat.onBeforeCompile=(q,renderer)=>{
    previous.onBeforeCompile(q,renderer);
    Object.assign(q.uniforms,{eyeL:{value:eyeL},eyeR:{value:eyeR},echoY:band});
    const vary='varying vec3 echoBind; varying float echoHeight;\n';
    q.vertexShader=vary+q.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n echoBind=position; echoHeight=(modelMatrix*vec4(transformed,1.)).y;');
    q.fragmentShader=vary+'uniform vec3 eyeL,eyeR; uniform float echoY;\n'+q.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n'+(isEcho?pattern:''))
      .replace('#include <opaque_fragment>',`
        float dist=abs(echoHeight-echoY);
        outgoingLight+=vec3(3.5,.006,.001)*exp(-dist*43.)+vec3(2.,1.3,.7)*(1.-smoothstep(.002,.006,dist));
        #include <opaque_fragment>`);
  };
}

// The returned model can be animated with its own agent clips. No shared skeleton or
// material is mutated. The asset owner keeps the geometry and texture lifetime.
export function replicaForm(asset,isEcho=true) {
  const scene=cloneRig(asset.scene),body=[],band={value:-20};
  scene.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    coat(o,isEcho,band);body.push(o);
  });
  if(!body.length)throw new Error('ECHO requires a skinned third-person model');
  return {scene,body,band,animations:asset.animations,dispose(){
    scene.removeFromParent();
    const skeletons=new Set();
    for(const o of body){o.material.dispose();skeletons.add(o.skeleton);}
    for(const sk of skeletons)sk.dispose();
  }};
}

// These offsets are local to the lens cluster, measured on the Replica head.
export function scanLevel(time,start,end,bottom,top) {
  const u=T.MathUtils.clamp((time-start)/(end-start),0,1);
  const progress=.8*u+.2*smooth(0,1,u);
  return {progress,y:T.MathUtils.lerp(top+.022,bottom-.006,progress),
    strength:smooth(start-.10,start+.055,time)*(1-smooth(end-.035,end+.11,time))};
}

// A ruled beam surface and its boundary rays meet the target's horizontal scan slice.
// The target material uses the same world height, including while seeking backwards.
export function createScanLaser(parent) {
  const group=new T.Group();
  parent.add(group);group.visible=false;
  const axis=vec(0,1,0),origin=vec(),left=vec(),right=vec(),center=vec(),dir=vec(),side=vec();
  const fanGeo=new T.BufferGeometry();
  fanGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));
  fanGeo.setAttribute('uv',new T.Float32BufferAttribute([0,.5,1,0,1,1],2));
  const common={transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide};
  const fan=new T.Mesh(fanGeo,new T.ShaderMaterial({...common,uniforms:{level:{value:0}},
    vertexShader:'varying vec2 st; void main(){st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 st;uniform float level;
      void main(){
        float a=(st.y-.5)/max(st.x,.0001);
        float bars=pow(max(cos(a*85.),0.),10.);
        float energy=.22+.28*bars+.36*pow(abs(a*2.),5.)+.32*pow(1.-st.x,4.);
        gl_FragColor=vec4(1.,.014,.017,energy*level);
      }`}));
  fan.frustumCulled=false;group.add(fan);
  function poly(geo,color,opacity) {
    const obj=new T.Mesh(geo,new T.MeshBasicMaterial({...common,color,opacity}));
    obj.userData.opacity=opacity;
    group.add(obj);return obj;
  }
  const beams=[.003,.003,.004,.013].map((r,i)=>poly(new T.CylinderGeometry(r,r,1,8),i===2?0xffaaa0:0xff161d,i===3?.15:.89));
  const rings=[poly(new T.RingGeometry(.965,1,96),0xff3942,.95),poly(new T.RingGeometry(.88,1.055,96),0xff1015,.16)];
  const emitter=poly(new T.SphereGeometry(.015,14,10),0xffb4a4,1);
  const pulse=new T.PointLight(0xff1124,0,.84);group.add(pulse);
  function update(head,target,time,interval,box) {
    const level=scanLevel(time,...interval,box.min.y,box.max.y);
    target.band.value=level.strength>0?level.y:-20;
    group.visible=level.strength>0;
    if(!group.visible)return level;
    box.getCenter(center);center.y=level.y;
    head.localToWorld(origin.set(0,.065,.116));
    dir.subVectors(center,origin);dir.y=0;dir.normalize();
    side.crossVectors(dir,axis).normalize();
    const radius=Math.max(.2,Math.hypot(box.max.x-box.min.x,box.max.z-box.min.z)*.49);
    left.copy(center).addScaledVector(side,-radius);right.copy(center).addScaledVector(side,radius);
    const pts=[origin,left,right].map(p=>group.worldToLocal(p.clone()));
    const pos=fanGeo.attributes.position;
    pts.forEach((p,i)=>pos.setXYZ(i,p.x,p.y,p.z));pos.needsUpdate=true;
    fan.material.uniforms.level.value=level.strength;
    const mid=pts[1].clone().lerp(pts[2],.5);
    emitter.position.copy(pts[0]);pulse.position.copy(mid).addScaledVector(dir,-.26);
    pulse.intensity=.57*level.strength;
    for(const [i,ray] of beams.entries()){
      const end=i<2?pts[i+1]:mid;
      ray.position.lerpVectors(pts[0],end,.5);
      const delta=end.clone().sub(pts[0]);
      ray.scale.y=delta.length();ray.quaternion.setFromUnitVectors(axis,delta.normalize());
    }
    for(const ring of rings){
      ring.position.copy(mid);ring.rotation.x=-Math.PI/2;ring.scale.setScalar(radius);
    }
    for(const obj of [...beams,...rings,emitter]) obj.material.opacity=obj.userData.opacity*level.strength;
    return level;
  }
  function hide(target){
    group.visible=false;
    if(target)target.band.value=-20;
  }
  function dispose(){
    group.removeFromParent();
    group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  }
  return {group,update,hide,dispose};
}
