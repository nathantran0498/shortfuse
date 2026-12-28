// Three.js objects frequently share geometry, textures and skeletons across
// several agents. Dispose each resource once, including unused loaded assets.
export function releaseGraphics(renderer,scenes) {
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
      collect(node.geometry);
      collect(node.skeleton);
      collect(node.shadow);
      if(Array.isArray(node.material)) node.material.forEach(collect);
      else collect(node.material);
      if(node.isInstancedMesh) collect(node);
    });
  }
  for(const item of resources) item.dispose();
  for(const image of images) image.close();
  for(const scene of scenes) scene.clear();
  renderer.dispose();
  renderer.forceContextLoss?.();
}
