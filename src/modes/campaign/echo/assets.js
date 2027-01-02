import {armModel,loadModel} from '../../../core/game-assets.js';

const troops=['Trooper','Engineer','Sentry','Marksman','Wasp','Specter','Bulwark'];
const specials=[['Sentinel'],['Juggernaut','Griffin'],['Juggernaut','Alpha','Beta'],['Juggernaut','Replica','Architect']];
export function modelsFor(roster,index){
  const shared=['Arsenal','Hands','WeaponDriver',armModel(roster[0]),...roster];
  return {shared,enemies:[...troops,...specials[index]]};
}

// Only the enemy meshes use the ECHO gzip container. The squad, rig and
// weapons go through the same validation and versioned URLs as every match.
async function enemy(loader,name){
  const path='./assets/models/echo/'+name+'.bin';
  for(let i=0;i<2;i++){
    try{
      const response=await fetch(path,i?{cache:'reload'}:undefined);
      if(!response.ok)throw Error('HTTP '+response.status);
      const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const {scene,animations,userData}=await loader.parseAsync(bytes,'');
      return {scene,animations,userData};
    }catch(error){
      if(i)throw Error('Không tải được '+name+'. '+error.message,{cause:error});
    }
  }
}
export async function loadSquad(assets,loader,renderer,roster,index,progress){
  const {shared,enemies}=modelsFor(roster,index);
  const names=[...new Set([...shared,...enemies])],total=names.length;
  let n=0;
  // Bound simultaneous GLB decodes and let pending loads settle before cleanup.
  async function worker(){
    while(names.length){
      const k=names.shift();
      const asset=enemies.includes(k)?await enemy(loader,k):await loadModel(loader,renderer,k);
      asset.scene.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false});
      assets[k]=asset;progress(++n,total);
    }
  }
  const jobs=await Promise.allSettled([worker(),worker(),worker()]);
  const failed=jobs.find(r=>r.status==='rejected');
  if(failed)throw failed.reason;
}
