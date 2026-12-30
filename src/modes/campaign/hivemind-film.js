import * as T from 'three';
import {cloneRig} from '../../agents/scout.js';
import {adaptSkinning} from '../../core/game-assets.js';
import {performer,contactShadow,releaseSet} from './campaign-film.js';
import {vault} from './greenhouse-vault.js';
import {core} from './scenario-core.js';
import {cinematicFall} from './infected-motion.js';
import {hiveSkin} from './scenario-hive-view.js';
import {stages} from './scenario-stages.js';

const V=(...v)=>new T.Vector3(...v),S=T.MathUtils.smoothstep;
export const finaleCues=[[.04,'hivePulse'],[.56,'catch'],[.78,'hiveDown'],[1.98,'hiveImpact'],
  [2.77,'stationRelay'],[3.19,'stationLatch'],[3.72,'stationRelay'],[4.76,'step'],[5.27,'step'],[6.32,'confirm']];

// Borrow only the skins and clips. The victory tableau has no game entities.
function fall(scene,asset,legacy,queen=false){
  const body=cloneRig(asset.scene),nodes={};
  body.traverse(o=>{
    if(legacy)adaptSkinning(o);
    if(o.isBone)nodes[o.name]=o;
  });
  const borrowed=new Set(body.children);
  const skin=queen&&hiveSkin(body,nodes);
  const mixer=new T.AnimationMixer(body),clip=asset.animations.find(c=>c.name==='Death');
  const death=mixer.clipAction(clip).setLoop(T.LoopOnce,1).play();
  death.clampWhenFinished=true;
  const sample=cinematicFall(body,nodes,mixer,clip,queen?-1:1);
  scene.add(body);
  return {body,heart:nodes.core,update(t){
    sample(t);
    if(skin)skin({hp:t<0?1:0,life:t+1,coreOpen:true,dead:1.8-t});
  },dispose(){
    mixer.stopAllAction();mixer.uncacheRoot(body);
    // Keep the borrowed GLB outside releaseSet's traversal. Reparent just
    // the temporary heart, shock rings and swarm for disposal.
    if(queen){
      scene.add(nodes.core);
      for(const child of [...body.children])if(!borrowed.has(child))scene.add(child);
    }
    body.removeFromParent();
    body.traverse(o=>{o.skeleton?.dispose();if(legacy&&o.isSkinnedMesh)o.material.dispose();});
  }};
}

function fracture(scene){
  const g=new T.Group();scene.add(g);
  const mat=new T.MeshBasicMaterial({color:0xffdb62,transparent:true});
  const geo=new T.OctahedronGeometry(.052);
  for(let i=0;i<60;i++)g.add(new T.Mesh(geo,mat));
  const flash=new T.PointLight(0xff991e,0,10);scene.add(flash);
  return (t,origin)=>{
    const age=Math.max(0,t-.77);
    g.visible=age>0&&age<1.47;
    flash.position.copy(origin);flash.position.z+=.55;
    flash.intensity=.65+44*Math.exp(-((t-.82)**2)/.018);
    if(!g.visible)return;
    mat.opacity=1-S(age,.78,1.47);
    g.children.forEach((p,i)=>{
      const a=i*2.4,d=age*(1.2+i%10*.41);
      p.position.set(Math.sin(a)*d,Math.cos(a)*d+2*age-4.9*age*age,d*(.3+.12*(i%7))).add(origin);
      p.position.y=Math.max(.05,p.position.y);
      p.rotation.set(a,t*9,a+age*4);p.scale.set(.24,.42+.32*(i%5),.48);
    });
  };
}

export function victory(assets,library,survivors,legacy=false){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.025,100);
  const update=core(scene,stages[3],true);
  const gate=new T.Group();scene.add(gate);vault(gate)(15,0);
  const queen=fall(scene,assets.hive,legacy,true);
  queen.body.position.set(0,0,-13);
  const shards=fracture(scene),origin=V(),shade=contactShadow();
  const brood=[[-3.4,-10],[3.1,-11.1],[-2,-7.5],[3.4,-6.5]].map(([x,z],i)=>{
    const actor=fall(scene,i%2?assets.runner:assets.walker,legacy);
    actor.body.position.set(x,0,z);actor.body.rotation.y=-x*.2;
    return actor;
  });
  const squad=survivors.map((p,i)=>{
    const a=performer(scene,p,assets,library,i!==1);
    const x=(i-(survivors.length-1)*.5)*1.18;
    a.root.position.set(x,0,25.88+Math.abs(x)*.43);
    const shadow=shade.clone();shadow.position.copy(a.root.position);shadow.position.y=.021;scene.add(shadow);
    return a;
  });
  const wash=new T.PointLight(0xffc996,12,8,1.4);scene.add(wash);
  wash.position.set(-1,3.6,23.5);
  const rim=new T.PointLight(0x8aeaff,14,7,1.5);rim.position.set(2.7,2.56,24.1);scene.add(rim);
  scene.fog=new T.FogExp2(0x151325,.02);
  function render(renderer,t,dt,aspect){
    const dead=t-.77,team=t>=4.08;
    gate.visible=team;
    queen.body.visible=!team;
    if(!team){
      queen.update(dead*.83);
      if(dead<=0||!origin.lengthSq())queen.heart.getWorldPosition(origin);
      shards(t,origin);
    }
    for(const [i,b] of brood.entries()){
      b.body.visible=t>1.66&&!team;
      if(b.body.visible)b.update(t-1.78-.21*i);
    }
    for(const [i,a] of squad.entries()){
      a.root.visible=team;if(!team)continue;
      const f=S(t,4.13+i*.14,5.7+i*.19),duck=i===1?.53*(1-f):.045;
      a.root.rotation.y=-.17*a.root.position.x+.105*Math.sin(t*1.8+i*2);
      a.model.update(dt,0,duck);
      a.chest.rotation.x=-.09-.45*f+.035*Math.sin(t*4+i);
      a.root.userData.deform.pose(dt,a.motion,duck);
    }
    update(t,null,null,{hp:t<2.09?1:0,blackout:S(t,2.03,4.03)});
    let pos,look,fov;
    if(t<1.76){
      const u=S(t,.24,1.85);
      pos=V(.5-1.83*u,2.91-1.66*u,-10.49+6.35*u);
      look=origin.clone().lerp(V(0,1.72,-13),u);fov=31+19*u;
    }else if(!team){
      const u=S(t,1.76,4.17);
      pos=V(-2.39+6.13*u,2.32+5.52*u,-2.6+9*u);
      look=V(0,1.54+1.1*u,-13.1);fov=48+14*u;
    }else{
      const u=S(t,4.08,6.85);
      pos=V(1.12-1.95*u,1.43-.53*u,22.52-1.78*u);
      look=V(.14,1.28-.17*u,26.13);fov=41-4*u;
    }
    camera.position.copy(pos);camera.lookAt(look);camera.aspect=aspect;
    camera.fov=Math.min(98,fov*Math.max(1,1.53/aspect));
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    renderer.clear();renderer.render(scene,camera);
  }
  return {render,cues:finaleCues,dispose:()=>releaseSet(scene,[queen,...brood,...squad])};
}
