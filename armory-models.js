import {guns} from './loadout.js?v=armory1';

// Keep the grip, slide, magazine and firing tracks on the original rig.
// Only change the geometry attached to each animated node.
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
    for(const child of pistol.children) {
      if(/^(USP_frame|Dust_cover|Breech|Adapter|Suppressor|Sleeve_band|End_cap|Bore)/.test(child.name))
        child.visible=!variant;
    }
    mount(pistol,variant?id+'Body':null,library);
    replace(find('SlideAssembly'),variant?id+'Slide':null,library);
    return;
  }
  const variant=id!=='ak';
  find('Rifle').visible=!variant;
  find('AKCarrier').visible=id!=='m700';
  find('AKFlash').visible=id!=='acr';
  find('AKFlash').position.z=({ak:-.643,acr:-.72,mp5:-.41,m1a:-.746,m700:-.77})[id];
  for(const name of ['AKMagazine','AKFreshMagazine'])
    replace(find(name),variant?id+'Mag':null,library);
  const body=mount(find('AK47'),variant?id+'Body':null,library);
  if(id==='m700') {
    const bolt=library.getObjectByName('m700Bolt').clone();
    body.add(bolt);
    bolt.position.set(0,.116,-.039);
    return bolt;
  }
}

export function bindArsenal(actor,library,...rigs) {
  const installed={};
  let bolts=[],last=0;
  actor.motion.onEquip=slot=>{
    actor.showCase?.(slot===4);
    actor.bolt=last=0;
    for(const bolt of bolts) {bolt.rotation.z=0;bolt.position.z=-.039;}
    const id=actor.guns[slot]?.id;
    actor.motion.weaponId=id;
    if(!id || installed[slot]===id) return;
    const mounted=rigs.map(rig=>fitWeapon(rig,id,library));
    if(slot===1) bolts=mounted.filter(Boolean);
    installed[slot]=id;
  };
  actor.cycleBolt=remaining=>{
    const t=1-remaining/guns.m700.delay;
    if(last<.29 && t>=.29) actor.motion.onInterval?.('Bolt',0,.29);
    if(last<.79 && t>=.79) actor.motion.onInterval?.('Bolt',.29,.79);
    last=t;
    for(const bolt of bolts) {
      bolt.rotation.z=Math.min(1,t*4,(1-t)*5)*.96;
      bolt.position.z=-.039+.072*Math.max(0,1-Math.abs(t-.54)*3.6);
    }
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
