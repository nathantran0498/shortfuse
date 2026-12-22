import {createLocomotion} from './locomotion.js?v=codaRig1';
import {createReaction} from './reactions.js?v=coda78';
import {createHandMotion} from './hand-motion.js?v=charge1';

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
  }
  return scene;
}

export function createScout(asset) {
  const scene=cloneRig(asset.scene);
  const step=createLocomotion(scene);
  const motion=createHandMotion({scene,animations:asset.animations});
  let phase=0;
  return {scene,motion,get phase(){return phase;},reaction:createReaction(scene,asset.animations),update(dt,speed,duck=0,casting=false,travel) {
    phase=step(dt,speed,duck,travel);
    scene.userData.deform?.travel?.(dt,speed,duck,travel);
    if(!casting) return motion.advance(dt);
  }};
}
