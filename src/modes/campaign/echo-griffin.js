// TRANSIT • shot times and hardpoints come from Griffin-Motion.glb.
import * as T from '../../../vendor/three.module.min.js';
import {createWreckage} from './echo-sentinel-fire.js';
import {createSparks} from '../../core/reactions.js';

const mounts=['Pod_L','Pod_R','Engine_L','Engine_R','Hull'];
function damagePoint(node,mount){
  const side=mount.endsWith('L')?1:-1;
  const p=new T.Vector3();
  if(mount.startsWith('Pod'))p.set(side*.13,.14,.9);
  else if(mount.startsWith('Engine'))p.set(side*.25,.29,.55);
  else p.set(0,.86,.18);
  return node.localToWorld(p);
}
export function griffinCues(clip, rig){
  return (rig.events[clip]||[]).map((at,i)=>{
    const cell=clip==='Salvo'?rig.order[i]:null;
    const mount=cell?'Port_'+cell[0]:clip==='Collapse'?rig.failures[i]:
      clip==='Engine_Lost'?'Engine_L':clip==='Hit'?'Gimbal':clip==='Deploy'?'Wasp':'Lens';
    return {at,mount,cell};
  });
}

export function createGriffinEffects(scene,model,rig) {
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
  const wreckage=createWreckage(holder,model,{mounts,point:damagePoint,scales:[.8,.8,1,1,2.17]});
  const broken=new Map();
  const eligible=new Set(mounts.slice(0,-1));
  function capture(mount,at){
    const joint=model.getObjectByName(mount);
    if(!joint)throw new Error('Unknown Griffin socket '+mount);
    return {at,mount,p:damagePoint(joint,mount),d:joint.getWorldDirection(vec())};
  }
  // Runtime callers pass their encounter clock, independent of the local animation time.
  function breakModule(mount,at){
    if(!eligible.has(mount)||!Number.isFinite(at)||broken.has('Hull')||broken.has(mount))return false;
    broken.set(mount,capture(mount,at));return true;
  }
  function defeat(at){
    if(broken.has('Hull')||!Number.isFinite(at))return false;
    broken.set('Hull',capture('Hull',at));return true;
  }
  model.traverse(obj=>{
    if(!obj.isMesh || !obj.name.startsWith('Griffin_'))return;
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
  // Cache muzzle transforms at the actual event, before the recoil or banking.
  function prepare(name,setTime){
    shots=griffinCues(name,rig).map(({at,mount,cell})=>{
      setTime(at);model.updateMatrixWorld(true);
      if(eligible.has(mount)||mount==='Hull')return capture(mount,at);
      const node=model.getObjectByName(mount);
      const p=node.getWorldPosition(vec()), d=node.getWorldDirection(vec());
      if(cell){
        const i=Number(cell[1]);
        p.copy(node.localToWorld(vec((i%3-1)*.2108,.08866*(1-2*Math.floor(i/3)),.015)));
      }
      if(name==='Hit')p.copy(node.localToWorld(vec(.68,.31,-.93)));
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
      if(eligible.has(cue.mount)||cue.mount==='Hull')damage.set(cue.mount,[cue,time-cue.at]);
    }
    const lost=damage.has('Hull');
    for(const {obj,base,dim,visible} of saved){
      const id=obj.name.slice('Griffin_'.length);
      const off=lost||damage.has(id)||(id.startsWith('Fan_')&&damage.has('Engine_'+id.slice(-1)));
      obj.visible=visible;
      obj.material=off?dim:base;
    }
    for(const [cue,a] of damage.values()){
      if(lost&&cue.mount!=='Hull')continue;
      wreckage.draw(cue,a);
      if(a<=.45)fireball(cue.p,a,lost?1.91:1,false);
    }
    wreckage.end();
    if(!lost && (name==='Lock'||name==='Search') && shots.length===2){
      const power=Math.max(0,Math.min(1,(time-shots[0].at)*6,(shots[1].at-time)*7));
      if(power>0){
        const node=model.getObjectByName('Lens');
        const p=node.getWorldPosition(vec()),d=node.getWorldDirection(vec());
        const lock=name==='Lock',pulse=.8+.2*Math.sin(time*(lock?33:10));
        const length=Math.min(8.6,p.y/Math.max(.001,-d.y));
        const c=lock?0xff2035:0xff5936;
        beam(p,d,length,(lock?.017:.009)*power*pulse,c);
        mist(p,.94,c,power*pulse);
        for(let j=1;j<25;j++)mist(p.clone().addScaledVector(d,j*length/25),.18+j*.017,c,power*.105);
        const aim=p.clone().addScaledVector(d,length);
        mist(aim,.85,c,power*pulse);
        if(aim.y<.01){
          const r=(lock?.29:.5)*pulse;
          for(let j=0;j<32;j++){
            const a=j*Math.PI/16;
            mist(aim.clone().add(vec(r*Math.cos(a),.022,r*Math.sin(a))),.112,c,power);
          }
        }
      }
    }
    if(!lost && name==='Deploy' && time>=1.44){
      const drone=model.getObjectByName('Wasp');
      for(const s of [1,-1])mist(drone.localToWorld(vec(s*.45,.011,.02)),.23,0x68cdff,.68+.28*Math.sin(time*26));
    }
    for(const {p,d,at,mount} of shots){
      if(lost||damage.has(mount))continue;
      // Never erase a missile that had already cleared the rack.
      if(name==='Salvo' && (damage.get('Pod_'+mount.slice(-1))?.[1]??-1)>=time-at && time>=at)continue;
      const a=time-at;
      if(a<0)continue;
      const along=x=>p.clone().addScaledVector(d,x);
      if(name==='Salvo'){
        const l=13*a+14*a*a;
        if(l>14)continue;
        beam(along(l-.31),d,.31,.068,0x303442);beam(along(l),d,.093,.061,0xd53528);
        beam(along(l-.75),d,.45,.035,0xffdb6c);mist(along(l-.4),1.15,0xff8426,.91);
        if(a<.2)mist(p,1.6,0xffad41,.95*(1-a/.2));
        for(let i=0;i<15&&l>.74+i*.15;i++){
          const q=along(l-.74-i*.15);q.y+=i*.008;
          mist(q,.22+i*.038,0xffd4ad,.19*(1-i/15),true);
        }
      }else if(name==='Hit'){spark(p,a);if(a<.18)mist(p,1.35,0xffb442,.9*(1-a/.18));}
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
