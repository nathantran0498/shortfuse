import {teamFabric} from './miro.js?v=speare1';
import {createReaction} from './reactions.js';
import * as T from 'three';
import {createHandMotion} from './hand-motion.js?v=motion2';

export const colors=[0x159cd1, 0xff5024];

export function recolor(scene,team) {
  scene.traverse(node=>{
    if(node.material?.name==='Bastion plate') node.material.color.setHex(team?0x993141:0x204588);
    if(node.material?.name==='Suture cloth') node.material.color.setHex(team?0xb02a49:0x216eb3);
    if(node.material?.name==='Dune enamel') node.material.color.setHex(team?0x9a202d:0x32205e);
    if(node.material?.name==='Miro cloth') node.material.color.setHex(team?0xa62b34:0x20458c);
    if(node.material?.name==='Team') node.material.color.setHex(colors[team]);
  });
}

// A deep clone of the node tree still shares skeleton references in Three.js.
// Rebind meshes to each actor's own bones, sharing geometry and animation clips.
export function cloneRig(root) {
  const scene=root.clone();
  const copies=new Map();
  function match(original,copy) {
    copies.set(original,copy);
    original.children.forEach((child,i)=>match(child,copy.children[i]));
  }
  match(root,scene);
  const skeletons=new Map();
  for(const [original,copy] of copies) {
    if(original.isSkinnedMesh) {
      const source=original.skeleton;
      if(!skeletons.has(source)) {
        const rig=source.clone();
        rig.bones=source.bones.map(b=>copies.get(b));
        skeletons.set(source,rig);
      }
      copy.bind(skeletons.get(source),original.bindMatrix);
      copy.frustumCulled=false;
    }
    const scoutFabric=copy.material?.map && copy.material.name.startsWith('Scout ');
    if(scoutFabric || copy.material?.name==='Team') {
      // Material.clone() omits the WebGL 1 shader callbacks.
      const material=copy.material;
      copy.material=material.clone();
      copy.material.onBeforeCompile=material.onBeforeCompile;
      copy.material.customProgramCacheKey=material.customProgramCacheKey;
      if(scoutFabric) teamFabric(copy.material);
    }
  }
  return scene;
}

export function createScout(asset,team) {
  const scene=cloneRig(asset.scene);
  recolor(scene,team);
  const locomotion=new T.AnimationMixer(scene);
  const loop=name=>locomotion.clipAction(T.AnimationClip.findByName(asset.animations,name)).play();
  const hold=loop('Hold'), walk=loop('Walk'), low=loop('Crouch'), sneak=loop('CrouchWalk');
  let moving=0;
  walk.weight=low.weight=sneak.weight=0;
  // Hold and Walk animate the spine and legs. One-shots own only the arms and weapon.
  const motion=createHandMotion({scene,animations:asset.animations});
  return {scene,motion,reaction:createReaction(scene,asset.animations),update(dt,speed,duck=0,casting=false) {
    moving=T.MathUtils.damp(moving,speed>.01?1:0,15,dt);
    hold.weight=(1-duck)*(1-moving);
    walk.weight=(1-duck)*moving;
    low.weight=duck*(1-moving);
    sneak.weight=duck*moving;
    sneak.timeScale=Math.max(1,speed/.9);
    walk.timeScale=Math.max(1,speed/1.7);
    locomotion.update(dt);
    if(!casting) return motion.advance(dt);
  }};
}
