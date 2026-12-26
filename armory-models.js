import {machinePistol} from './bm93r.js';
import {guns,gunSkin} from './loadout.js?v=options1';

// Each weapon attaches to the animated parts on the common rig.
function mount(parent,part,library) {
  let current=parent.children.find(n=>n.userData.variant);
  if(current) current.removeFromParent();
  if(!part) return;
  current=library.getObjectByName(part).clone();
  current.userData.variant=true;
  parent.add(current);
  return current;
}
function replace(parent,part,library) {
  for(const child of parent.children) child.visible=!part;
  return mount(parent,part,library);
}

// The pistols share these animated nodes. Swap only their materials
// so both magazines follow the original clips, including the hidden spare.
const stockMaterials=new WeakMap();
function pistolFinish(pistol,skin) {
  if(!skin && !stockMaterials.has(pistol)) return;
  const restore=stockMaterials.get(pistol)??new Map();
  if(skin) {
    for(const part of ['Trigger','Hammer','Magazine','FreshMagazine']) {
      pistol.getObjectByName(part).traverse(mesh=>{
        if(!mesh.isMesh) return;
        if(!restore.has(mesh)) restore.set(mesh,mesh.material);
        mesh.material=skin.getObjectByName(mesh.name).material;
      });
    }
    stockMaterials.set(pistol,restore);
  } else {
    for(const [mesh,material] of restore) mesh.material=material;
    stockMaterials.delete(pistol);
  }
}

export function fitWeapon(root,id,library) {
  const find=name=>root.getObjectByName(name);
  if(guns[id].slot===2) {
    const variant=id!=='usp';
    const pistol=find('USP');
    pistol.userData.weaponId=id;
    for(const child of pistol.children) {
      if(/^(USP_frame|Dust_cover|Breech|Adapter|Suppressor|Sleeve_band|End_cap|Bore)/.test(child.name))
        child.visible=!variant;
    }
    const skin=id===library.weapon && library.skinRoot;
    const parts=id==='bm93r'?machinePistol(library):skin||library;
    for(const name of ['Magazine','FreshMagazine'])
      mount(find(name),id==='bm93r'?'bm93rExtension':null,parts);
    pistolFinish(pistol,skin);
    mount(pistol,variant?id+'Body':null,parts);
    replace(find('SlideAssembly'),variant?id+'Slide':null,parts);
    return;
  }
  const variant=id!=='ak';
  find('AK47').userData.weaponId=id;
  find('Rifle').visible=!variant;
  find('AKCarrier').visible=id==='ak'||id==='m1a';
  mount(find('LeftCharge'),id==='mp5'||id==='acr'?'leftHandle':null,library);
  mount(find('BoltTravel'),id==='m700'?'m700Bolt':null,library);
  find('AKFlash').visible=id!=='acr';
  find('AKFlash').position.z=({ak:-.643,acr:-.72,mp5:-.41,m1a:-.746,m700:-.77})[id];
  for(const name of ['AKMagazine','AKFreshMagazine'])
    replace(find(name),variant?id+'Mag':null,library);
  mount(find('AK47'),variant?id+'Body':null,library);
}

export function weaponParts(library,owner,gun) {
  return library.variants?.get(gunSkin(owner,gun))??library.stock??library;
}

export function bindArsenal(actor,library,...rigs) {
  const installed={};
  actor.motion.onEquip=slot=>{
    actor.showCase?.(slot===4);
    actor.bolt=0;
    const id=actor.guns[slot]?.id;
    actor.motion.weaponId=id;
    if(!id) return;
    const parts=weaponParts(library,actor,actor.guns[slot]);
    if(installed[slot]?.id===id && installed[slot].parts===parts) return;
    for(const rig of rigs) fitWeapon(rig,id,parts);
    installed[slot]={id,parts};
  };
}

// mirror() cannot see a skin change between two teammates holding the same gun.
export function followArsenal(observer,subject) {
  observer.guns=subject.guns;
  const slot=subject.motion.slot,gun=subject.guns[slot];
  if(observer.skinLoadout===subject.skinLoadout && observer.followedGun===gun) return;
  observer.skinLoadout=subject.skinLoadout;
  observer.followedGun=gun;
  if(subject.guns[slot]?.id && observer.motion.weaponId===subject.guns[slot].id)
    observer.motion.onEquip(slot);
}

// Clones for dropped guns and inventory images contain only the rest pose.
export function restWeapon(rig,id,library) {
  const model=rig.getObjectByName(guns[id].slot===1?'AK47':'USP').clone();
  model.scale.setScalar(1);
  fitWeapon(model,id,library);
  const hidden=[];
  model.traverse(part=>{
    if(!part.visible||!part.scale.lengthSq()||part.name==='AKFlash') hidden.push(part);
  });
  for(const part of hidden) part.removeFromParent();
  return model;
}
