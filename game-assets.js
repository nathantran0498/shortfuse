import {finish} from './finishes.js';
// Keep the release identifier in sync with changes to the shared rigs.
export function modelURL(name) {
  const version=name==='Outfits'?'stride1':name==='Quay'?'dock2':name==='Arsenal'?'black1':['Scout','Hands'].includes(name)?'finish3':name==='Hands-Base'?'place1':name==='Case'?'quay1':'ak4';
  return './models/'+name+'.glb?v='+version;
}

const weaponClips=['LeftDraw','LeftReload','BoltDraw','BoltReload','BoltFire','AKHold','AKDraw','AKFire','AKReload','Draw','Fire','Reload','KnifeHold','KnifeDraw','Slash','Stab'];
function validateModel(name,asset) {
  if(name==='Hands'||name==='Scout') {
    const required=name==='Scout'?[...weaponClips,'Walk','Hold','Crouch','CrouchWalk','HitHead','HitBody','HitLegL','HitLegR','DeathFront','DeathBack','DeathLeft','DeathRight']:weaponClips;
    const missing=required.filter(key=>!asset.animations.some(clip=>clip.name===key));
    if(missing.length) throw new Error('Thiếu hoạt ảnh '+missing.join(', '));
  }
  if(['Port','Quay'].includes(name)&&!asset.scene.getObjectByName(name)?.userData.walls) {
    throw new Error('Thiếu dữ liệu vật chắn');
  }
}

// Three r160's skinning shader reads integer texels. WebGL 1 needs normalized
// coordinates at the centers of the same four texels per bone.
export function adaptSkinning(mesh) {
  if(!mesh.isSkinnedMesh) return;
  const skeleton=mesh.skeleton;
  if(!skeleton.boneTexture) skeleton.computeBoneTexture();
  const size=skeleton.boneTexture.image.width;
  mesh.material=mesh.material.clone();
  mesh.material.customProgramCacheKey=()=> 'skin-webgl1-'+size;
  mesh.material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <skinning_pars_vertex>',`
      uniform mat4 bindMatrix;
      uniform mat4 bindMatrixInverse;
      uniform highp sampler2D boneTexture;
      mat4 getBoneMatrix(const in float i) {
        const float size = ${size}.0;
        float x = mod(4.0*i, size) + 0.5;
        float y = floor(4.0*i/size) + 0.5;
        return mat4(texture2D(boneTexture, vec2(x, y)/size),
                    texture2D(boneTexture, vec2(x+1.0, y)/size),
                    texture2D(boneTexture, vec2(x+2.0, y)/size),
                    texture2D(boneTexture, vec2(x+3.0, y)/size));
      }`);
  };
}

export async function loadModel(loader,renderer,name) {
  const url=modelURL(name);
  for(let attempt=0;attempt<2;attempt++) {
    try {
      const asset=await loader.loadAsync(attempt ? url+'&retry='+Date.now() : url);
      validateModel(name,asset);
      if(name==='Hands') {
        // Draw starts below the camera. Three caches the skinned bounds from
        // that first pose, even after the wrists have moved into the frame.
        asset.scene.traverse(mesh=>{
          if(mesh.isSkinnedMesh) mesh.frustumCulled=false;
        });
      }
      if(!renderer.capabilities.isWebGL2) asset.scene.traverse(adaptSkinning);
      if(['Arsenal','Scout','Hands','Hands-Base','Outfits'].includes(name)) asset.scene.traverse(m=>finish(m.material));
      return asset;
    } catch(error) {
      if(attempt) {
        const reason=error.response?.status ? 'HTTP '+error.response.status : 'Kiểm tra kết nối rồi thử lại';
        throw new Error('Không tải được '+name+'.glb. '+reason+'.',{cause:error});
      }
    }
  }
}
