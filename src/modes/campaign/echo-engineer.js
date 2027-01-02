// ECHO 05. Read the timing from the same GLB that drives the armature.
import * as T from '../../../vendor/three.module.min.js';
import {createSparks} from '../../core/reactions.js';

export function engineerImpacts(name, timing) {
  const hits = {
    Hit_Body:['Chest','Torso','body',-.059,.089],
    Hit_Head:['Head','Helmet','head',-.021,.088],
    Hit_Leg:['Shin_R','LegR','legs',0,-.053],
    Fall:['Chest','Torso','body',-.05,.087]
  };
  if (!(name in hits)) return [];
  const [bone,part,zone,x,y] = hits[name];
  return [{at:timing.hit,bone,part,zone,x,y,size:1}];
}

// Scrubbing in either direction reconstructs the same sparks in world space.
// setTime samples the skinned meshes at the instant of contact.
export function createEngineerEffects(scene,model,timing) {
  let seed=0;
  const rng=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const impacts=new T.Group();scene.add(impacts);
  const sparks=createSparks(impacts,rng);
  const muzzle=model.getObjectByName('Muzzle'),socket=model.getObjectByName('Socket'),scanner=model.getObjectByName('Scanner');
  const fx=new T.Group(); scene.add(fx);
  function flash(color){
    const m=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    m.visible=false;fx.add(m);return m;
  }
  const core=flash(0xffed99),flare=flash(0xff8729),tracer=flash(0xffb23a),pulse=flash(0x56ffcf),signal=flash(0xffae37);
  const glow=new T.PointLight(0xff8131,0,1.1);fx.add(glow);
  function burst(m,anchor,along,r,len,opacity) {
    if(!anchor||opacity<=0)return;
    m.visible=true;m.material.opacity=opacity;
    anchor.getWorldPosition(m.position);anchor.getWorldQuaternion(m.quaternion);
    m.translateZ(along);m.scale.set(r,r,len);
  }
  function reset(){
    for(const m of [core,flare,tracer,pulse,signal])m.visible=false;
    glow.intensity=0;sparks.clear();
  }
  const ray=new T.Raycaster();
  const parts=[];
  model.traverse(o=>{if(o.isSkinnedMesh)parts.push(o);});
  const cache=new Map();
  function prepare(name,setTime) {
    sparks.clear();
    if(cache.has(name))return cache.get(name);
    const cues=engineerImpacts(name,timing);
    for(const cue of cues){
      setTime(cue.at);
      model.updateMatrixWorld(true);
      const pivot=model.getObjectByName(cue.bone);
      const center=pivot.localToWorld(new T.Vector3(cue.x,cue.y,0));
      const normal=new T.Vector3(0,0,1).transformDirection(pivot.matrixWorld);
      const targets=parts.filter(o=>o.name.replaceAll('.','').endsWith(cue.part));
      for(const m of targets)m.computeBoundingSphere();
      ray.set(center.clone().addScaledVector(normal,2),normal.clone().negate());
      const hit=ray.intersectObjects(targets,false)[0];
      cue.contact=hit?.object.name;
      cue.point=hit?.point || center;
      cue.angle=Math.atan2(normal.x,normal.z);
    }
    cache.set(name,cues);
    return cues;
  }
  function sample(name,t) {
    reset();
    if(name==='Fire'&&muzzle)for(const at of timing.shot){
      const dt=t-at;
      if(dt<-.00001||dt>.122)continue;
      const s=Math.max(0,1-dt/.09);
      burst(core,muzzle,.089,.054*s,.186*s,1.8*s);
      burst(flare,muzzle,.119,.074*s,.276*s,.77*s);
      burst(tracer,muzzle,.29+dt*33,.007,.22,.91);
      glow.position.copy(core.position);glow.intensity=.76*s;
    }
    if(name==='Repair')for(const at of timing.repair){
      const s=Math.max(0,1-Math.abs(t-at)/.14);
      burst(pulse,socket,-.004,.031*s,.029*s,s);
    }
    if((name==='Deploy'||name==='Retract')&&scanner&&model.getObjectByName('Engineer_Helmet')?.visible){
      const s=Math.max(0,1-Math.abs(t-timing.activate)/.21);
      burst(signal,scanner,0,.039*s,.025*s,s);
    }
    for (const cue of cache.get(name)||[]) {
      let dt=t-cue.at;
      if(dt < -1e-6 || dt>.32)continue;
      seed=439576+Math.round(cue.at*60);
      sparks.burst(cue.point,cue.zone,cue.angle,cue.size);
      while(dt>1/120){sparks.update(1/120);dt-=1/120;}
      sparks.update(Math.max(0,dt));
    }
  }
  return {prepare,sample,clear:reset,dispose(){
    reset();cache.clear();fx.removeFromParent();impacts.removeFromParent();
    for(const m of impacts.children){m.geometry.dispose();m.material.dispose();m.dispose();}
    for(const m of [core,flare,tracer,pulse,signal]){m.geometry.dispose();m.material.dispose();}
  }};
}
