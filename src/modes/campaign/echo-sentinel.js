// BREACH • shot times and hardpoints come from Sentinel-Motion.glb.
import * as T from '../../../vendor/three.module.min.js';
import {createWreckage,damagePoint} from './echo-sentinel-fire.js';
import {createSparks} from '../../core/reactions.js';

export function sentinelCues(clip, rig) {
  return (rig.events[clip] || []).map((at,i)=>{
    const mount = {
      Breakdown:rig.failures?.[i], Cannon:'Muzzle', Rockets:'Cap_'+rig.order[i], Intercept:['Lens_L','Lens_R'][i],
      Hit:'Hull', Pod_Down:'Pod_L', Defense_Down:['Lens_L','Lens_R'][i],
      Turret_Down:'Mantlet', Destroyed:['Pod_L','Pod_R','Turret'][i]
    }[clip];
    return {at, mount};
  });
}

export function createSentinelEffects(scene,model,rig) {
  const vec=(...v)=>new T.Vector3(...v);
  const holder=new T.Group(), up=vec(0,1,0);
  scene.add(holder);
  const box=new T.CylinderGeometry(1,1,1,10);
  const size=64,px=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++){
    const d=Math.hypot(i%size-31.5,(i>>6)-31.5)/32;
    px.set([255,255,255,255*Math.max(0,1-d*d)**3],4*i);
  }
  const fade=new T.DataTexture(px,size,size);
  fade.magFilter=T.LinearFilter;fade.needsUpdate=true;
  const bars=[],sprites=[],saved=[];
  let bar=0,sprite=0,seed=0,shots=[];
  const sparks=createSparks(holder,()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const wreckage=createWreckage(holder,model);
  const broken=new Map();
  const eligible=new Set(['Pod_L','Pod_R','Lens_L','Lens_R','Mantlet']);
  function capture(mount,at){
    const joint=model.getObjectByName(mount);
    if(!joint)throw new Error('Unknown Sentinel socket '+mount);
    return {at,mount,p:damagePoint(joint,mount),d:joint.getWorldDirection(vec())};
  }
  // Runtime callers pass their encounter clock, independent of the local animation time.
  function breakModule(mount,at){
    mount=({Sensor_L:'Lens_L',Sensor_R:'Lens_R',Turret:'Mantlet',Gun:'Mantlet'})[mount]||mount;
    if(!eligible.has(mount)||!Number.isFinite(at)||broken.has('Turret')||broken.has(mount))return false;
    broken.set(mount,capture(mount,at));return true;
  }
  function defeat(at){
    if(broken.has('Turret')||!Number.isFinite(at))return false;
    broken.set('Turret',capture('Turret',at));return true;
  }
  model.traverse(obj=>{
    if(!obj.isMesh || !obj.name.startsWith('Sentinel_'))return;
    const base=obj.material,dim=base.clone();
    dim.color.multiplyScalar(.24);dim.emissiveIntensity=0;
    saved.push({obj,base,dim,visible:obj.visible});
  });
  function beam(p,d,length,r,color){
    if(!bars[bar]){
      bars[bar]=new T.Mesh(box,new T.MeshBasicMaterial({toneMapped:false}));
      holder.add(bars[bar]);
    }
    const b=bars[bar++];b.visible=true;
    b.position.copy(p).addScaledVector(d,length*.5);
    b.quaternion.setFromUnitVectors(up,d);b.scale.set(r,length,r);
    b.material.color.setHex(color);
  }
  function mist(p,diameter,c,opacity,smoke=false){
    if(!sprites[sprite]){
      sprites[sprite]=new T.Sprite(new T.SpriteMaterial({map:fade,depthWrite:false,toneMapped:false}));
      holder.add(sprites[sprite]);
    }
    const b=sprites[sprite++];b.visible=true;
    b.position.copy(p);b.scale.setScalar(diameter);
    b.material.blending=smoke?T.NormalBlending:T.AdditiveBlending;
    b.material.color.setHex(c);b.material.opacity=opacity;
  }
  function spark(p,t){
    if(t<0||t>.32)return;
    seed=451;
    sparks.burst(p,'head',.28,1.9);
    while(t>1/120){sparks.update(1/120);t-=1/120;}
    sparks.update(t);
  }
  function fireball(p,a,w=1,smoke=true){
    if(a<0||a>2.77)return;
    spark(p,a);
    const l=Math.max(0,1-a/.54);
    if(l){
      mist(p,3.9*w*l,0xff4811,l);
      for(let i=0;i<10;i++){
        const q=p.clone().addScaledVector(vec(Math.cos(37*i),Math.sin(2.3*i)+.3,Math.cos(i*13)),w*(.05+a*1.8));
        mist(q,1.48*l*w,i%2?0xffae2c:0xff4c12,l);
      }
    }
    if(!smoke)return;
    for(let j=0;j<18;j++){
      const t=a-.064*j;
      if(t<0||t>1.68)continue;
      const q=p.clone().addScaledVector(vec(.36*Math.cos(j*13),.88+.28*Math.sin(j),.3*Math.sin(j*31)),t*w);
      mist(q,w*(.32+1.45*t),0x282732,.49*Math.sin(Math.PI*t/1.68),true);
    }
  }
  // Cache muzzle transforms at the actual event, before the recoil or cap retraction.
  function prepare(name,setTime){
    shots=sentinelCues(name,rig).map(({at,mount})=>{
      setTime(at);model.updateMatrixWorld(true);
      if(eligible.has(mount)||mount==='Turret')return capture(mount,at);
      const node=model.getObjectByName(mount);
      const p=node.getWorldPosition(vec()), d=node.getWorldDirection(vec());
      if(name==='Hit')p.add(vec(1.57,.73,1.97));
      return {p,d,at,mount};
    });
    return shots;
  }
  function resetDamage(){
    broken.clear();shots=[];wreckage.begin();sparks.clear();
    for(const m of [...bars,...sprites])m.visible=false;
    for(const {obj,base,visible} of saved){obj.material=base;obj.visible=visible;}
  }
  function sample(name,time,now=time){
    bar=0;sprite=0;sparks.clear();wreckage.begin();
    model.updateMatrixWorld(true);
    const damage=new Map();
    for(const cue of broken.values())if(now>=cue.at)damage.set(cue.mount,[cue,now-cue.at]);
    for(const cue of shots){
      if(time<cue.at || damage.has(cue.mount))continue;
      if(eligible.has(cue.mount)||cue.mount==='Turret')damage.set(cue.mount,[cue,time-cue.at]);
    }
    const lost=damage.has('Turret');
    for(const {obj,base,dim,visible} of saved){
      const id=obj.name.slice(9);
      const cap=id.startsWith('Cap_');
      const off=lost||damage.has(id)||(cap&&damage.has('Pod_'+id[4]))
        ||(id.startsWith('Sensor_')&&damage.has('Lens_'+id.slice(-1)))
        ||(damage.has('Mantlet')&&['Turret','Gun'].includes(id));
      obj.visible=visible&&!(off&&cap);
      obj.material=off?dim:base;
    }
    for(const [cue,a] of damage.values()){
      if(lost&&cue.mount!=='Turret')continue;
      wreckage.draw(cue,a);
      if(a<=.45)fireball(cue.p,a,cue.mount.startsWith('Lens')?.55:lost?1.91:1,false);
    }
    wreckage.end();
    for(const {p,d,at,mount} of shots){
      if(lost||damage.has(mount)||(mount==='Muzzle'&&damage.has('Mantlet'))
        ||(mount.startsWith('Cap_')&&damage.has('Pod_'+mount[4])))continue;
      const a=time-at;
      const along=x=>p.clone().addScaledVector(d,x);
      if(name==='Intercept'){
        const q=along(1.62);
        if(a<0 && a>=-.67){
          const end=along(1.62-6*a);
          beam(end,d,.61,.043,0xff912e);mist(end,.76,0xffbd4a,.89);
        }
        if(a>=0&&a<.14){beam(p,d,1.62,.027,0xff3342);mist(p,1.2,0xff363f,1-a/.14);}
        fireball(q,a,.47);continue;
      }
      if(a<0)continue;
      if(name==='Rockets'){
        const l=15*a+12*a*a;
        if(l>14)continue;
        beam(along(l-.36),d,.36,.077,0x353340);beam(along(l),d,.1,.073,0xc93528);
        beam(along(l-.75),d,.4,.036,0xffdb6c);mist(along(l-.43),1.08,0xff8229,.84);
        if(a<.2)mist(p,1.3,0xffab42,.84*(1-a/.2));
      }else if(name==='Cannon'){
        if(a<.16){
          const l=1-a/.16;
          for(let j=0;j<12;j++){
            const dir=d.clone().add(vec(.35*Math.cos(j*9),.39*Math.sin(j*6.81),0)).normalize();
            beam(p,dir,(.53+.42*Math.cos(j))*l,.033*l,0xffb42d);
          }
          beam(p,d,1.51*l,.075*l,0xfff5ac);
          mist(p,3.62*l,0xff7721,.94);mist(along(.57),1.66*l,0xffcf59,1);
        }
        if(a<.27)beam(along(.65+49*a),d,1.42,.036,0xffd75e);
        if(a<.88)mist(along(.45).addScaledVector(up,a),.53+a*1.5,0xc0ccdf,.38*(1-a/.88),true);
      }else if(name==='Hit'){spark(p,a);if(a<.18)mist(p,1.35,0xffb442,.9*(1-a/.18));}
      else fireball(p,a,mount.startsWith('Lens')?.63:mount==='Turret'?1.55:1);
    }
    for(let i=bar;i<bars.length;i++)bars[i].visible=false;
    for(let i=sprite;i<sprites.length;i++)sprites[i].visible=false;
  }
  function dispose(){
    resetDamage();wreckage.dispose();
    for(const {dim} of saved)dim.dispose();
    holder.removeFromParent();fade.dispose();
    holder.traverse(o=>{o.material?.dispose();if(o.isInstancedMesh){o.dispose();o.geometry.dispose();}});
    box.dispose();
  }
  return {prepare,sample,breakModule,defeat,resetDamage,dispose};
}
