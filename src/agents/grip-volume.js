import {BufferGeometry,DynamicDrawUsage} from '../../vendor/three.module.min.js';

// Sorted records: little-endian vertex index and three signed displacements
// in 25 micron steps. Only decode the sparse pads for a weapon when used.
export function decodeGripPads(encoded,count) {
  if(!encoded) return null;
  const data=Int8Array.from(atob(encoded),c=>c.charCodeAt(0));
  if(data.length%5) throw Error('Invalid grip pad length');
  for(let k=0;k<data.length;k+=5) {
    const i=(data[k]&255)+((data[k+1]&255)<<8);
    if(i>=count) throw Error('Invalid grip pad vertex');
  }
  return data;
}

export function adjustGripPads(pads,vertices,step,rest) {
  if(!pads) return;
  for(let k=0;k<pads.length;k+=5) {
    const i=3*((pads[k]&255)+((pads[k+1]&255)<<8));
    for(let j=0;j<3;j++)
      vertices[i+j]=rest?rest[i+j]:vertices[i+j]+step*pads[k+2+j];
  }
}

// The scan is shared by the preview, player and observer. Only these two
// attributes vary per grip. Leave UVs, sleeve, original weights and bind alone.
export function gripVolume(source) {
  const {position,skinWeight,_pistol_fit:pistol,_rifle_fit:rifle}=source.attributes;
  if(!pistol || !rifle) return {geometry:source,apply(){}};
  const geometry=new BufferGeometry();
  geometry.setIndex(source.index);
  for(const [key,attr] of Object.entries(source.attributes))
    if(attr!==pistol && attr!==rifle) geometry.setAttribute(key,attr);
  const output=position.clone().setUsage(DynamicDrawUsage);
  const weights=skinWeight.clone().setUsage(DynamicDrawUsage);
  geometry.setAttribute('position',output);
  geometry.setAttribute('skinWeight',weights);
  const affected=[];
  for(let i=0;i<position.count;i++) {
    for(let j=4*i;j<4*i+4;j++) if(pistol.array[j] || rifle.array[j]) {
      affected.push(i);
      break;
    }
  }
  const rest=position.array,base=skinWeight.array;
  const cache=new Map(),pads=source.userData.gripPads;
  let last,amount=0,active=null;
  function apply(mode,pressure,weapon) {
    const profile=mode==='rifle'?rifle:pistol;
    const t=Math.round(pressure*255)/255;
    let next=null;
    if(t && pads?.[weapon]) {
      if(!cache.has(weapon)) cache.set(weapon,decodeGripPads(pads[weapon],position.count));
      next=cache.get(weapon);
    }
    if(t===amount && (!t || (profile===last && active===next))) return;
    // Some pad vertices have zero family-level offset. Restore these too
    // on a same-slot swap, a magazine hand-off or a change of grip pressure.
    adjustGripPads(active,output.array,0,rest);
    active=next;
    amount=t;
    geometry.userData.gripMix=t;
    last=profile;
    const fit=profile.array;
    for(const i of affected) {
      const j=4*i;
      // xyz holds the volume correction in 25 micron steps. The fourth
      // component shifts influence toward the closest joint within a pad.
      for(let k=0;k<3;k++) output.array[3*i+k]=rest[3*i+k]+t*fit[j+k]*.000025;
      const blend=t*fit[j+3]/127;
      let norm=0;
      for(let k=j;k<j+4;k++) norm+=base[k]*base[k];
      for(let k=j;k<j+4;k++) weights.array[k]=base[k]*(1+blend*(base[k]/norm-1));
    }
    adjustGripPads(active,output.array,t*.000025);
    output.needsUpdate=weights.needsUpdate=true;
  }
  return {geometry,apply};
}
