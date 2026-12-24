import {guns} from './loadout.js?v=armory1';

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
    mount(pistol,variant?id+'Body':null,library);
    replace(find('SlideAssembly'),variant?id+'Slide':null,library);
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

export function bindArsenal(actor,library,...rigs) {
  const installed={};
  actor.motion.onEquip=slot=>{
    actor.showCase?.(slot===4);
    actor.bolt=0;
    const id=actor.guns[slot]?.id;
    actor.motion.weaponId=id;
    if(!id || installed[slot]===id) return;
    for(const rig of rigs) fitWeapon(rig,id,library);
    installed[slot]=id;
  };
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
