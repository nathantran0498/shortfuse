import * as T from '../../vendor/three.module.min.js';
import {createSparks} from '../../src/core/reactions.js';

// Scrubbing must reproduce the same shot at an arbitrary time, including backwards.
export function createImpactPreview(scene, camera, canvas, model, draw, enabled=()=>true, onContact=null) {
  let seed, impact, down, tick=0, hitId=0;
  function rand() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const auto=createSparks(scene,rand), live=createSparks(scene);
  const ray=new T.Raycaster(), parts=[];
  model.traverse(m=>{if(m.isMesh&&!m.name.startsWith('Prop_'))parts.push(m);});
  function pick(objects) {
    model.updateMatrixWorld(true);
    for(const o of objects) if(o.isSkinnedMesh) o.computeBoundingSphere();
    return ray.intersectObjects(objects.filter(o=>o.visible),false)[0];
  }
  function clear() {
    impact=null;
    auto.clear();live.clear();
    cancelAnimationFrame(tick);tick=0;
  }
  function prepare(zone, center, objects=parts) {
    clear();
    if(!zone)return;
    const dir=camera.getWorldDirection(new T.Vector3());
    ray.set(center.clone().addScaledVector(dir,-3),dir);
    const contact=pick(objects);
    impact={zone,point:contact?.point||center,angle:Math.atan2(-dir.x,-dir.z),seed:++hitId};
  }
  function sample(age) {
    auto.clear();
    if(!impact||age<0||age>.32)return;
    seed=15485863+impact.seed;
    auto.burst(impact.point,impact.zone,impact.angle);
    while(age>1/120) {auto.update(1/120);age-=1/120;}
    auto.update(age);
  }
  function press(e) {
    down=enabled()&&e.button===0&&e.isPrimary?[e.clientX,e.clientY]:null;
  }
  let stopAt=0,prev=0;
  function advance(now) {
    live.update(Math.max(0,(now-prev)/1000));prev=now;
    if(now<stopAt)tick=requestAnimationFrame(advance);
    else {tick=0;live.clear();}
    draw();
  }
  function release(e) {
    const start=down;
    down=null;
    if(!start||!enabled()||Math.hypot(e.clientX-start[0],e.clientY-start[1])>4)return;
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height),camera);
    const hit=pick(parts);
    if(!hit)return;
    const n=hit.object.name,zone=/Helmet|Hood|Mask|_Head$/.test(n)?'head':/Leg|Boot|Shoe|Holster|_Thigh_|_Shin_|_Ankle_|_Knee_/.test(n)?'legs':'body';
    onContact?.(hit);
    live.burst(hit.point,zone,Math.atan2(-ray.ray.direction.x,-ray.ray.direction.z));
    live.update(0);draw();
    const now=performance.now();stopAt=now+350;
    if(!tick){prev=now;tick=requestAnimationFrame(advance);}
  }
  canvas.addEventListener('pointerdown',press);
  canvas.addEventListener('pointerup',release);
  canvas.addEventListener('pointercancel',()=>{down=null;});
  return {prepare,sample,clear,parts};
}
