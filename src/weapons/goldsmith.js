import {readCareer} from '../core/career-account.js';
import {equippedSkin,readWallet,finishes,outbreakPreviews} from './skin-choice.js';
import * as T from '../../vendor/three.module.min.js';

// Softboxes in linear HDR. Three prefilters the map once for each renderer.
// Keep the reflections local to the finish so nearby characters stay unchanged.
let reflection;
function lightTent() {
  if(reflection) return reflection;
  const w=512,h=256;
  const pixels=new Uint16Array(w*h*4);
  const half=T.DataUtils.toHalfFloat;
  for(let j=0;j<h;j++) {
    const lat=Math.PI*((j+.5)/h-.5),y=Math.sin(lat);
    for(let i=0;i<w;i++) {
      const a=(i+.5)*Math.PI*2/w;
      const band=y+.22*Math.sin(3*a+.35)+.13*Math.cos(7*a);
      const window=Math.pow(Math.abs(Math.cos(2*a+.25)),8);
      const box=(b,size)=>Math.exp(-Math.pow((band-b)/size,4));
      const key=box(.33,.14)*(.8+window*2.9);
      const edge=box(-.41,.085)*(.95+1.7*window);
      const strip=box(.81,.042)*2.3+box(-.75,.045)*2;
      const l=.035+.04*(1+y)+key+edge+strip+window*.24+box(.035,.031)*1.6;
      const k=(j*w+i)*4;
      pixels[k]=half(l);
      pixels[k+1]=half(l*.98+strip*.065);
      pixels[k+2]=half(l*.97+key*.13);
      pixels[k+3]=half(1);
    }
  }
  reflection=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.HalfFloatType);
  reflection.mapping=T.EquirectangularReflectionMapping;
  reflection.needsUpdate=true;
  return reflection;
}
export function polishGoldsmith(root) {
  root.traverse(mesh=>{
    if(!mesh.isMesh) return;
    mesh.material.envMap=lightTent();
    mesh.material.envMapIntensity=mesh.material.metalness>.8 ? .93 : .47;
    mesh.material.needsUpdate=true;
  });
  return root;
}

const resolveFinish=value=>typeof value==='string'?finishes.find(item=>item.weapon===value):value;
export async function loadGoldsmith(loader,finish='deagle') {
  const file=resolveFinish(finish).model;
  const asset=await loader.loadAsync('./assets/models/'+file+'.glb?v=1');
  return polishGoldsmith(asset.scene.getObjectByName('WarFan')??asset.scene.getObjectByName('Hatchet')??asset.scene.getObjectByName('AK47')??asset.scene.getObjectByName('USP'));
}

// The range and character viewer can equip several skins at once.
// Match libraries request a single variant for each rolled finish.
export async function goldsmithLibrary(loader,stock,active,finish='deagle') {
  let selected;
  if(active===undefined){
    try{
      const career=readCareer(),wallet=readWallet();
      selected=Array.from(new Set(finishes.map(item=>item.weapon)),id=>equippedSkin(id,career,wallet)).filter(Boolean);
    }catch{return stock;}
  }else selected=active?[resolveFinish(finish)]:[];
  const skins={};
  await Promise.all(selected.map(async item=>{
    try {
      skins[item.weapon]=outbreakPreviews.includes(item)
        ?await (await import('./hive.js')).loadHive(loader,item):await loadGoldsmith(loader,item);
    }
    catch {} // A missing finish should not disable the other weapon.
  }));
  return Object.keys(skins).length?{skins,getObjectByName:name=>stock.getObjectByName(name)}:stock;
}
