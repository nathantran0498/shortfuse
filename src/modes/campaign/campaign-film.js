import * as T from 'three';
import {cloneRig,createScout} from '../../agents/scout.js';
import {dress} from '../../agents/uniforms.js';
import {bindArsenal} from '../../weapons/armory-models.js';
import {adaptSkinning} from '../../core/game-assets.js';
import {paint} from './scenario-scenery.js';

// Cutscenes borrow live rigs. Shared meshes and textures remain owned by
// the campaign. Only the temporary actors and set are released at the cut.
export function performer(scene,p,assets,library,primary=true){
  // Borrow existing bot rigs. The local player needs a full body in this shot.
  const own=!p.model?.motion,model=own?createScout(assets.WeaponDriver):p.model;
  const {scene:root,motion}=model,origin=root.parent,visible=root.visible;
  if(own){
    dress(root,assets[p.hero],p.hero);
    bindArsenal({motion,guns:p.guns,skinLoadout:p.skinLoadout},library,root);
  }
  const cues=motion.onInterval;motion.onInterval=null;
  motion.reset();motion.equip(p.guns[1]&&primary?1:2,true);
  const chest=root.getObjectByName('Chest');
  model.reaction.reset();root.visible=true;scene.add(root);
  return {root,model,motion,chest,dispose(){
    motion.onInterval=cues;chest.rotation.x=0;root.visible=visible;
    root.removeFromParent();
    if(origin)origin.add(root);
    if(own){
      motion.skinEffects?.forEach(effect=>effect.dispose());
      root.userData.deform.dispose();
      root.traverse(o=>o.skeleton?.dispose());
    }
  }};
}

export function extra(stage,asset,i,legacy,shadow){
  const body=cloneRig(asset.scene),mixer=new T.AnimationMixer(body);
  if(legacy)body.traverse(adaptSkinning);
  const clip=name=>asset.animations.find(c=>c.name===name);
  const run=clip('Run'),stride=run.userData?.strideMeters||asset.userData.speed*run.duration;
  const sprint=mixer.clipAction(run).play();
  const reach=mixer.clipAction(clip(i%2?'AttackR':'AttackL')).play();
  const shade=shadow.clone();stage.add(body,shade);
  const speed=asset.userData.speed*(.955+(i%4)*.042);
  return {body,shade,mixer,sprint,reach,speed,run,stride,dispose(){
    shade.removeFromParent();body.removeFromParent();
    mixer.stopAllAction();mixer.uncacheRoot(body);
    body.traverse(o=>{o.skeleton?.dispose();if(legacy&&o.isSkinnedMesh)o.material.dispose();});
  }};
}

export function contactShadow(){
  const shadeMap=paint(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#020a10c7');g.addColorStop(1,'#020a1000');c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  const shadow=new T.Mesh(new T.PlaneGeometry(1.19,.94),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:shadeMap}));
  shadow.rotation.x=-Math.PI/2;
  return shadow;
}

export function releaseSet(scene,cast){
  for(const actor of cast)actor.dispose();
  const owned=new Set();
  scene.traverse(o=>{
    if(o.geometry&&!o.isSprite)owned.add(o.geometry);
    if(o.material){
      owned.add(o.material);
      for(const tex of Object.values(o.material))if(tex?.isTexture)owned.add(tex);
    }
  });
  for(const resource of owned)resource.dispose();
  scene.clear();
}
