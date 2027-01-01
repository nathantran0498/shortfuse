import {bindFan} from './war-fan.js';
import {inspectMount} from './rewind-inspect.js';
import {blossomEffects} from './cherry-blossom.js';
import {firecrackerEffects} from './firecracker.js';
import {hiveEffects} from './hive.js';
import {orreryDial,connectOrrery} from './orrery.js';
import {connectRewind,rewindMeter} from './rewind-meter.js';
import {machinePistol} from './bm93r.js';
import {guns,gunSkin} from './loadout.js';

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
        if(!mesh.isMesh || mesh.userData.variant || mesh.parent?.userData.variant) return;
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

export function fitWeapon(root,id,library,meter) {
  const find=name=>root.getObjectByName(name);
  const view=inspectMount(root);
  if(!view) meter=null;
  if(id==='dagger') {
    const blade=find('Dagger'),skin=library.skins?.dagger;
    // New silhouettes need their own hand poses. Never assume an axe grip.
    const part=skin?.name;
    const keris=part==='Keris',fan=part==='WarFan',hatchet=part==='Hatchet';
    const mounted=replace(blade,keris||fan||hatchet?part:null,skin);
    bindFan(blade,fan?mounted:null,fan && view && find('HandR'));
    if(keris||fan) {
      mounted.position.set(0,0,0);
      mounted.quaternion.identity();
      mounted.scale.setScalar(1);
    }
    blade.userData.keris=keris;
    blade.userData.hatchet=hatchet;
    return;
  }
  if(guns[id].slot===2) {
    // The stock USP is part of the rig. A finished USP supplies its own
    // ceramic body and moving slide, just like the other pistol variants.
    const skin=library.skins?.[id];
    const variant=id!=='usp' || !!skin;
    const pistol=find('USP');
    pistol.userData.drawTime??=0;
    pistol.userData.weaponId=id;
    pistol.userData.rackProfile=skin?.userData.skin??id;
    pistol.userData.blossom=id==='usp' && skin?.userData.gripProfile==='cherry-blossom';
    pistol.userData.rewind=id==='bm93r' && !!skin;
    for(const child of pistol.children) {
      if(/^(USP_frame|Dust_cover|Breech|Adapter|Suppressor|Sleeve_band|End_cap|Bore)/.test(child.name))
        child.visible=!variant;
    }
    const parts=skin || (id==='bm93r'?machinePistol(library):library);
    const extension=id==='bm93r'?'bm93rExtension':skin?.getObjectByName('uspRim')?.name;
    pistol.userData.porcelainRim=extension==='uspRim';
    for(const name of ['Magazine','FreshMagazine']) mount(find(name),extension,parts);
    pistolFinish(pistol,skin);
    mount(pistol,variant?id+'Body':null,parts);
    const slide=replace(find('SlideAssembly'),variant?id+'Slide':null,parts);
    if(skin && id==='bm93r') connectRewind(slide,meter);
    return;
  }
  const variant=id!=='ak';
  const finish=library.skins?.[id];
  // Keep the animated rig nodes and the original magazine pivots. Only
  // swap their visual children. M1A also uses the stock carrier.
  for(const name of ['Rifle','AKCarrier','AKMagazine','AKFreshMagazine']) {
    const pivot=find(name);
    const magazine=name==='AKMagazine'||name==='AKFreshMagazine';
    // AK skins replace the embedded receiver and carrier. ACR and MP5 skins use
    // the separate body and left charging handle below, with shared mag pivots.
    if(finish && (magazine || !variant || (id==='m1a' && name==='AKCarrier'))) {
      const model=replace(pivot,magazine?'AKMagazine':name,finish);
      model.name=name+'Finish';
      model.position.set(0,0,0);
    } else if(magazine) {
      replace(pivot,variant?id+'Mag':null,library);
    } else if(pivot.children.some(child=>child.userData.variant)) {
      replace(pivot,null,library);
    }
  }
  const rifle=find('AK47').userData;
  rifle.weaponId=id;
  rifle.orrery=!!finish && (id==='m1a'||id==='m700');
  rifle.firecracker=id==='acr' && finish?.userData?.gripProfile==='firecracker';
  find('Rifle').visible=!variant;
  find('AKCarrier').visible=id==='ak'||id==='m1a';
  mount(find('LeftCharge'),id==='mp5'||id==='acr'?'leftHandle':null,finish??library);
  mount(find('BoltTravel'),id==='m700'?'m700Bolt':null,finish??library);
  find('AKFlash').visible=id!=='acr';
  find('AKFlash').position.z=({ak:-.643,acr:-.72,mp5:-.41,m1a:-.746,m700:-.77})[id];
  const body=mount(find('AK47'),variant?id+'Body':null,finish??library);
  if(finish && (id==='m700' || id==='m1a')) connectOrrery(body,meter,view);
  if(finish && id==='mp5') connectRewind(body,meter);
}

export function weaponParts(library,owner,gun) {
  return library.variants?.get(gunSkin(owner,gun))??library.stock??library;
}

export function bindArsenal(actor,library,...rigs) {
  // World actors retain the physical finish and weapon rig. Only hands
  // receive animated materials, particles and the matching sound events.
  const views=rigs.filter(inspectMount);
  actor.motion.firstPerson=views.length>0;
  const installed={};
  const melee={id:'dagger'};
  function install(slot,gun) {
    const id=gun.id;
    const parts=weaponParts(library,actor,gun);
    if(installed[slot]?.id===id && installed[slot].parts===parts) return;
    const meter=views.length && parts.skins?.[id]?.getObjectByName('Signal') ? rewindMeter() : null;
    const orrery=views.length && (id==='m700'||id==='m1a') && parts.skins?.[id]?orreryDial(id,()=>actor.guns[slot]):null;
    installed[slot]?.effects?.forEach(effect=>effect.dispose());
    for(const rig of rigs) fitWeapon(rig,id,parts,orrery??meter);
    const hive=(id==='ak'||id==='p228') && parts.skins?.[id]?.userData.skin?.startsWith('The Hive - ');
    const firecracker=id==='acr' && parts.skins?.acr?.userData?.gripProfile==='firecracker';
    const blossom=id==='usp' && parts.skins?.usp?.userData.gripProfile==='cherry-blossom';
    const attach=blossom?blossomEffects:firecracker?firecrackerEffects:hive?rig=>hiveEffects(rig,id):null;
    const effects=attach && views.length?views.map(attach):null;
    installed[slot]={id,parts,meter,orrery,effects,firecracker,blossom};
  }
  // Detach the previous TDM phase's meshes before disposing their textures.
  actor.motion.clearFirearms=()=>{
    for(const slot of [1,2])if(installed[slot]){
      installed[slot].effects?.forEach(effect=>effect.dispose());
      for(const rig of rigs)fitWeapon(rig,slot===1?'ak':'usp',library.stock??library);
      delete installed[slot];
    }
    actor.motion.skinEffects=actor.motion.rewind=actor.motion.orrery=null;
  };
  // The buy panel can open before the first draw of the melee weapon.
  if(weaponParts(library,actor,melee).skins?.dagger) install(3,melee);
  actor.motion.onEquip=slot=>{
    actor.showCase?.(slot===4);
    actor.bolt=0;
    const gun=slot===3?melee:actor.guns[slot];
    actor.motion.weaponId=actor.guns[slot]?.id;
    if(gun?.id) install(slot,gun);
    actor.motion.skinEffects?.forEach(effect=>effect.sample(null,0));
    actor.motion.skinEffects=gun?.id?installed[slot].effects:null;
    actor.motion.blossom=actor.motion.firstPerson && !!gun?.id && installed[slot].blossom;
    actor.motion.firecracker=actor.motion.firstPerson && !!gun?.id && installed[slot].firecracker;
    actor.motion.rewind=gun?.id?installed[slot].meter:null;
    actor.motion.orrery=gun?.id?installed[slot].orrery:null;
  };
}

// mirror() cannot see a skin change between two teammates holding the same gun.
export function followArsenal(observer,subject) {
  observer.guns=subject.guns;
  const slot=subject.motion.slot,gun=subject.guns[slot];
  if(observer.skinLoadout===subject.skinLoadout && observer.followedGun===gun) return;
  observer.skinLoadout=subject.skinLoadout;
  observer.followedGun=gun;
  if(slot===3 || subject.guns[slot]?.id && observer.motion.weaponId===subject.guns[slot].id)
    observer.motion.onEquip(slot);
}

// Clones for dropped guns and inventory images contain only the rest pose.
export function restWeapon(rig,id,library) {
  const model=rig.getObjectByName(guns[id].slot===1?'AK47':'USP').clone();
  model.scale.setScalar(1);
  fitWeapon(model,id,library);
  const hidden=[];
  model.traverse(part=>{
    if(!part.visible||!part.scale.lengthSq()||part.name==='AKFlash'||
        part.name==='FirecrackerSparks'||part.name==='FirecrackerBand'||part.name==='BlossomDrift') hidden.push(part);
  });
  for(const part of hidden) part.removeFromParent();
  return model;
}
