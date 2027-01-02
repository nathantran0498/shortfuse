// ECHO 04. Read the timing from the same GLB that drives the armature.
import * as T from '../../../vendor/three.module.min.js';
import {createSparks} from '../../core/reactions.js';

export function bulwarkImpacts(name, timing) {
  const shield = [[-.17,.235],[.17,.05],[.26,.332],[-.211,-.22]];
  if (name === 'Block') return timing.block.map((at,i)=>({
    at,bone:'Shield',part:'Prop_',zone:'body',x:shield[i][0],y:shield[i][1],size:1.18
  }));
  const hits = {
    Hit_Body:['Chest','Torso','body',-.094,.155],
    Hit_Head:['Head','Helmet','head',-.021,.107],
    Hit_Leg:['Shin_R','LegR','legs',0,-.086],
    Fall:['Chest','Torso','body',-.11,.223]
  };
  if (!(name in hits)) return [];
  const [bone,part,zone,x,y] = hits[name];
  return [{at:timing.hit,bone,part,zone,x,y,size:1}];
}

// Scrubbing in either direction reconstructs the same sparks in world space.
// setTime samples the skinned meshes at the instant of contact.
export function createBulwarkEffects(scene,model,timing) {
  let seed=0;
  const rng=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const sparks=createSparks(scene,rng);
  const ray=new T.Raycaster();
  const parts=[];
  model.traverse(o=>{if(o.isSkinnedMesh)parts.push(o);});
  const cache=new Map();
  function prepare(name,setTime) {
    sparks.clear();
    if(cache.has(name))return;
    const cues=bulwarkImpacts(name,timing);
    for(const cue of cues){
      setTime(cue.at);
      model.updateMatrixWorld(true);
      const pivot=model.getObjectByName(cue.bone);
      const center=pivot.localToWorld(new T.Vector3(cue.x,cue.y,0));
      const normal=new T.Vector3(0,0,1).transformDirection(pivot.matrixWorld);
      const targets=parts.filter(o=>cue.part==='Prop_' ? o.name.startsWith('Prop_') : o.name.replaceAll('.','').endsWith(cue.part));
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
    sparks.clear();
    for (const cue of cache.get(name)||[]) {
      let dt=t-cue.at;
      if(dt < -1e-6 || dt>.32)continue;
      seed=439576+Math.round(cue.at*60);
      sparks.burst(cue.point,cue.zone,cue.angle,cue.size);
      while(dt>1/120){sparks.update(1/120);dt-=1/120;}
      sparks.update(Math.max(0,dt));
    }
  }
  return {prepare,sample,clear:()=>sparks.clear()};
}
