import * as T from '../../../vendor/three.module.min.js';
import {createSparks} from '../../core/reactions.js';

export function waspImpacts(name,timing){
  if(name==='Hit_Body')return [{at:timing.hit,local:[.013,.123,.122],zone:'body'}];
  if(name==='Hit_Rotor')return [{at:timing.hit,local:[.37,.034,.168],zone:'body'}];
  if(name==='Fall')return [{at:timing.hit,local:[-.37,.034,.168],zone:'head'},
    {at:timing.crash,floor:true,zone:'head'},{at:1.42,floor:true,zone:'body'}];
  return [];
}

export function createWaspEffects(scene,model,timing){
  const fx=new T.Group();scene.add(fx);
  let seed=0;
  const sparks=createSparks(fx,()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const hull=model.getObjectByName('Hull'),eye=model.getObjectByName('Eye');
  const shell=model.getObjectByName('Wasp_Hull');
  const optics=model.getObjectByName('Wasp_Eye');
  const cache=new Map();
  const oldMat=optics?.material;
  if(oldMat)optics.material=oldMat.clone();
  const glow=new T.PointLight(0xff2434,0,.28);
  const flash=new T.PointLight(0xff9d54,0,.65);
  fx.add(glow,flash);
  const bolts=[0xffeec6,0xff7923,0xffc45b].map(color=>{
    const m=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({
      color,transparent:true,blending:T.AdditiveBlending,depthWrite:false
    }));
    m.visible=false;fx.add(m);return m;
  });
  function clear(){
    sparks.clear();flash.intensity=glow.intensity=0;
    bolts.forEach(m=>m.visible=false);
    if(oldMat)optics.material.emissiveIntensity=oldMat.emissiveIntensity;
  }
  function prepare(name,setTime){
    clear();
    if(cache.has(name))return cache.get(name);
    const cues=waspImpacts(name,timing);
    for(const cue of cues){
      setTime(cue.at);
      model.updateMatrixWorld(true);
      if(cue.floor){
        const point=new T.Vector3(0,Infinity,0),p=new T.Vector3();
        model.traverse(m=>{
          if(!m.isSkinnedMesh)return;
          for(let i=0;i<m.geometry.attributes.position.count;i++){
            m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld);
            if(p.y<point.y)point.copy(p);
          }
        });
        cue.point=Number.isFinite(point.y)?point:hull.getWorldPosition(new T.Vector3());
      }else{
        const dir=new T.Vector3(0,1,.21).normalize().transformDirection(hull.matrixWorld);
        const center=hull.localToWorld(new T.Vector3(...cue.local));
        const ray=new T.Raycaster(center.clone().addScaledVector(dir,1),dir.negate());
        shell?.computeBoundingSphere();
        const hit=shell&&ray.intersectObject(shell,false)[0];
        cue.point=hit?.point||center;cue.contact=hit?.object.name;
      }
    }
    cache.set(name,cues);return cues;
  }
  function sample(name,t){
    clear();
    const pulse=(t,a,b)=>Math.min(1,Math.max(0,(t-a)*9),Math.max(0,(b-t)*9));
    const hot=name==='Scan'?pulse(t,...timing.scan)*(.25+.5*Math.sin(6*t)**2):
      name==='Lock'?pulse(t,...timing.lock)*1.5:name==='Fire'?pulse(t,.3,2.65)*.87:0;
    if(oldMat)optics.material.emissiveIntensity=name==='Fall'?Math.max(0,1-t*1.45):1+hot;
    if(eye&&hot){
      glow.position.set(0,.008,.066);eye.localToWorld(glow.position);
      glow.intensity=hot*.004;
    }
    if(name==='Fire')timing.shot.forEach((at,j)=>{
      const dt=t-at;
      if(dt<-.00001||dt>.122)return;
      const port=model.getObjectByName(timing.ports[j]);
      if(!port)return;
      const k=Math.max(0,1-dt/.094);
      const place=(m,offset,r,len,alpha)=>{
        if(alpha<=0)return;
        m.visible=true;m.material.opacity=alpha;
        port.getWorldPosition(m.position);port.getWorldQuaternion(m.quaternion);
        m.translateZ(offset);m.scale.set(r,r,len);
      };
      place(bolts[0],.044,.021*k,.068*k,k*1.7);
      place(bolts[1],.058,.029*k,.103*k,k*.74);
      place(bolts[2],.165+dt*12,.003,.073,.86);
      port.getWorldPosition(flash.position);
      flash.intensity=.082*k;
    });
    for(const cue of cache.get(name)||[]){
      let age=t-cue.at;
      if(age<0||age>.31)continue;
      seed=1461+Math.round(cue.at*60);
      sparks.burst(cue.point,cue.zone,0,cue.floor?.56:.68);
      while(age>1/120){sparks.update(1/120);age-=1/120;}
      sparks.update(age);
    }
  }
  return {sample,prepare,clear,dispose(){
    clear();cache.clear();fx.removeFromParent();
    if(oldMat){optics.material.dispose();optics.material=oldMat;}
    for(const m of fx.children)if(m.isMesh){m.geometry.dispose();m.material.dispose();if(m.isInstancedMesh)m.dispose();}
  }};
}
