import {finish} from './finishes.js';
// Keep the release identifier in sync with changes to the shared rigs.
export const armModel=hero=>({Warden:'WardenArms',Bruma:'BrumaArms',Scout:'ScoutArms',Bastion:'BastionArms',Myth:'MythArms',Miro:'MiroArms',Suture:'SutureArms',Speare:'SpeareArms',Dune:'DuneArms',Amore:'AmoreArms',Coda:'CodaArms',Vitra:'VitraArms'})[hero];
export function modelURL(name) {
  if(name==='WardenArms') return './models/WardenArms.glb?v=warden2';
  if(name==='Warden') return './models/'+name+'.glb?v=warden1';
  if(name==='Bruma'||name==='BrumaArms') return './models/'+name+'.glb?v=bruma1';
  if(name==='Port') return './models/Port.glb?v=walls1';
  if(name==='VitraArms') return './models/VitraArms.glb?v=prism1';
  if(name==='CodaArms') return './models/CodaArms.glb?v=sonar1';
  if(name==='AmoreArms') return './models/AmoreArms.glb?v=rose1';
  if(name==='DuneArms') return './models/DuneArms.glb?v=duneSand2';
  if(name==='SpeareArms') return './models/SpeareArms.glb?v=gold1';
  if(name==='SutureArms') return './models/SutureArms.glb?v=warp3';
  if(name==='MiroArms') return './models/MiroArms.glb?v=lapel1';
  if(name==='MythArms') return './models/MythArms.glb?v=jersey2';
  if(name==='BastionArms') return './models/BastionArms.glb?v=brass1';
  if(name==='WeaponDriver') return './models/WeaponDriver.glb?v=finish3';
  if(name==='ScoutArms') return './models/ScoutArms.glb?v=glove2';
  if(name==='Scout') return './models/Scout.glb?v=scout78';
  const version=name==='Vitra'?'vitra78':name==='Miro'?'miro84':name==='Dune'?'dune84':name==='Bastion'?'bastion78hem1':name==='Suture'?'suture78':name==='Myth'?'myth78':name==='Speare'?'speare78':name==='Amore'?'train85':name==='Coda'?'native78':name==='Quay'?'walls1':name==='Arsenal'?'black1':name==='Hands'?'knife4':name==='Hands-Base'?'place1':name==='Case'?'quay1':'ak4';
  return './models/'+name+'.glb?v='+version;
}

const weaponClips=['LeftDraw','LeftReload','BoltDraw','BoltReload','BoltFire','AKHold','AKDraw','AKFire','AKReload','Draw','Fire','Reload','KnifeHold','KnifeDraw','Slash','Stab'];
function validateModel(name,asset) {
  if(name==='Warden'||name==='Bruma'||name==='Vitra'||name==='Amore'||name==='Coda'||name==='Speare'||name==='Myth'||name==='Suture'||name==='Bastion'||name==='Dune'||name==='Miro'||name==='Scout') {
    const clips=new Set(asset.animations.map(c=>c.name));
    const skills=['Warden','Bruma'].includes(name)?[]:name==='Vitra'?['Q_Reflect','C_Prism','E_Return','X_Wave']:
      name==='Scout'?['Q_Satchel','C_Drone','E_Trap','X_Laser']:
      name==='Miro'?['Q_Alarm','C_Grenade','E_Camera','X_Lock']:
      name==='Dune'?['Q_Sandwall','C_Quicksand','E_Sandorb','X_Sandstorm']:
      name==='Bastion'?['Q_Alloy','C_Fortify','E_Smoke','X_Barrage']:
      name==='Suture'?['Q_Warp','C_Rift','E_Tether','X_Echo']:
      name==='Myth'?['Q_Haste','C_Flash','E_SkyStep','E_InPlace','X_Overdrive']:
      name==='Speare'?['Q_ShockOrb','C_Scrambler','E_Dash','X_Surge']:
      name==='Amore'?['Q_Calm','C_Atomizer','E_Perfume','X_Wild']:['Q_Footsteps','C_Interrupter','E_Sensor','X_Aftershock'];
    const required=[...weaponClips,...skills,'Hold','Walk','Run','Jump','Crouch','CrouchDown','CrouchWalk','StandUp',
      'Backpedal','StrafeLeft','StrafeRight','KnifeRun','CaseDraw','CasePlant','HitHead','HitBody','HitLegL','HitLegR',
      'DeathFront','DeathBack','DeathLeft','DeathRight'];
    if(asset.scene.getObjectByName(name)?.skeleton?.bones.length!==(name==='Amore'?85:['Dune','Miro'].includes(name)?84:78) ||
       !required.every(k=>clips.has(k))) throw new Error('Thiếu khung xương hoặc hoạt ảnh '+name);
  }
  if(name==='WardenArms'||name==='BrumaArms'||name==='VitraArms'||name==='CodaArms'||name==='AmoreArms'||name==='DuneArms'||name==='SpeareArms'||name==='SutureArms'||name==='ScoutArms'||name==='BastionArms'||name==='MythArms'||name==='MiroArms') {
    const hero=name.slice(0,-4);
    if(hero==='Bastion' && !asset.scene.getObjectByName('WristProjector'))
      throw new Error('Thiếu đồng hồ Bastion');
    for(const side of ['L','R']) {
      const glove=asset.scene.getObjectByName(hero+'Glove'+side);
      const skin=glove?.skeleton,fore=skin?.bones[0];
      const sleeveReady=['Warden','Bruma','Miro','Suture','Speare','Dune','Amore','Coda','Vitra'].includes(hero)
        ? skin?.bones.length===23 && skin.getBoneByName('upperSleeve'+side) && skin.getBoneByName('elbowFold'+side)
        : skin?.bones.length===21 && fore.getObjectByName('Cuff'+side) && fore.getObjectByName('Sleeve'+side);
      if(!sleeveReady || !glove.material.map || !glove.material.normalMap)
        throw new Error('Thiếu dữ liệu găng '+hero+' '+side);
    }
  }
  if(name==='Hands'||name==='WeaponDriver') {
    const required=name==='WeaponDriver'?[...weaponClips,'Walk','Hold','Crouch','CrouchWalk','HitHead','HitBody','HitLegL','HitLegR','DeathFront','DeathBack','DeathLeft','DeathRight']:weaponClips;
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
      if(['Arsenal','WeaponDriver','Hands','Hands-Base'].includes(name)) asset.scene.traverse(m=>finish(m.material));
      return asset;
    } catch(error) {
      if(attempt) {
        const reason=error.response?.status ? 'HTTP '+error.response.status : 'Kiểm tra kết nối rồi thử lại';
        throw new Error('Không tải được '+name+'.glb. '+reason+'.',{cause:error});
      }
    }
  }
}
