// Three.js objects frequently share geometry, textures and skeletons across
// several agents. Dispose each resource once, including unused loaded assets.
function collectRoots(scenes) {
  const resources=new Set(),images=new Set();
  function collect(resource) {
    if(!resource?.dispose || resources.has(resource)) return;
    resources.add(resource);
    if(resource.isMaterial) {
      for(const value of Object.values(resource)) if(value?.isTexture) collect(value);
    }
    if(resource.isTexture && resource.image?.close) images.add(resource.image);
  }
  for(const scene of scenes) {
    scene.traverse(node=>{
      // Three.js uses one shared quad for all sprites, even across scenes.
      if(!node.isSprite)collect(node.geometry);
      collect(node.skeleton);
      collect(node.shadow);
      if(Array.isArray(node.material)) node.material.forEach(collect);
      else collect(node.material);
      if(node.isInstancedMesh) collect(node);
    });
  }
  return {resources,images};
}

export function releaseRoots(scenes,retained=[]) {
  const {resources,images}=collectRoots(scenes);
  const shared=collectRoots(retained);
  for(const item of resources)if(!shared.resources.has(item))item.dispose();
  for(const image of images)if(!shared.images.has(image))image.close();
  for(const scene of scenes)scene.clear();
}

export function releaseGraphics(renderer,scenes) {
  releaseRoots(scenes);
  renderer.dispose();
  renderer.forceContextLoss?.();
}
