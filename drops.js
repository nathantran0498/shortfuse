import * as T from 'three';
import {deinterleaveGeometry,mergeGeometries} from './vendor/BufferGeometryUtils.js';
import {distance} from './arena.js?v=quay1';
import {takeGun,pickup,guns,gunSkin} from './loadout.js?v=options1';
import {restWeapon,weaponParts} from './armory-models.js?v=options1';

// Keep a rest-pose weapon separate from the animated first-person objects.
export function createDrops(scene,rig,arena,playSound,library) {
  const templates={};
  function build(id,partsLibrary) {
    const model=restWeapon(rig,id,partsLibrary);
    model.scale.setScalar(1);
    model.rotation.z=Math.PI/2;
    // Bake the visible pieces once. Hidden reload parts have zero scale
    // and would otherwise move the pickup bounds away from the gun.
    model.updateMatrixWorld(true);
    const groups=new Map(), template=new T.Group();
    model.traverse(part=>{
      if(!part.isMesh || !part.matrixWorld.determinant()) return;
      const {geometry,material}=part;
      const key=[material.uuid,!!geometry.index,...Object.keys(geometry.attributes).sort()].join('/');
      if(!groups.has(key)) groups.set(key,{material,parts:[]});
      groups.get(key).parts.push(geometry.clone().applyMatrix4(part.matrixWorld));
    });
    for(const {material,parts} of groups.values()) {
      // GLB vertex attributes can share a buffer. Three's merger needs packed
      // attributes, so only unpack the clones that actually need merging.
      if(parts.length>1) parts.forEach(deinterleaveGeometry);
      template.add(new T.Mesh(parts.length===1?parts[0]:mergeGeometries(parts),material));
    }
    const center=new T.Box3().setFromObject(template).getCenter(new T.Vector3());
    template.children.forEach(part=>part.geometry.translate(-center.x,-center.y,-center.z));
    return template;
  }
  const stock=library.stock??library;
  for(const id of Object.keys(guns)) templates[id]=new Map([[stock,build(id,stock)]]);
  const halo=new T.Mesh(new T.RingGeometry(.31,.32,36),new T.MeshBasicMaterial({
    color:0xffbb65,transparent:true,opacity:.86
  }));
  halo.rotation.x=-Math.PI/2;
  const items=[];
  const ray=new T.Raycaster();
  const axis=new T.Vector2();
  function remove(item) {
    scene.remove(item.mesh);
    items.splice(items.indexOf(item),1);
  }
  function toss(owner,gun,angle,travel) {
    if(!gun) return;
    const mesh=new T.Group();
    const parts=weaponParts(library,owner,gun),models=templates[gun.id];
    if(!models.has(parts)) models.set(parts,build(gun.id,parts));
    mesh.add(models.get(parts).clone(),halo.clone());
    mesh.rotation.y=angle+.8;
    const bounds=new T.Box3().setFromObject(mesh.children[0]).expandByScalar(.065);
    const item={...gun,skin:gunSkin(owner,gun),owner,mesh,bounds,x:owner.x,z:owner.z,age:0,blocked:true};
    // Travel at the original throw speed until the path hits cover.
    // Stop horizontal motion there while the weapon continues falling.
    item.stop=1;
    const edge=arena.dropPoint(owner);
    if(edge) {
      Object.assign(item,edge);
      item.ledge=owner.ground+owner.height-arena.ground(edge.x,edge.z);
    } else for(let i=1;i<=64;i++) {
      const d=travel*i/64;
      const x=owner.x-Math.sin(angle)*d,z=owner.z-Math.cos(angle)*d;
      if(!arena.clear(x,z)) {item.stop=(i-1)/64;break;}
      Object.assign(item,{x,z});
    }
    mesh.position.set(owner.x,1+(owner.ground||0),owner.z);
    item.start={x:owner.x,z:owner.z};
    scene.add(mesh);
    items.push(item);
  }
  function discard(p,angle) {
    const gun=takeGun(p,p.motion.slot);
    if(!gun) return;
    toss(p,gun,angle,1.85);
    p.motion.equip(p.guns[1]!==undefined?1:p.guns[2]!==undefined?2:3,true);
  }
  function onDeath(p) {
    toss(p,takeGun(p,1),Math.PI/2,.6);
    toss(p,takeGun(p,2),-Math.PI/2,.6);
  }
  function collect(p,item,explicit,angle) {
    if(!item) return;
    const result=pickup(p,item,explicit);
    if(!result.taken) return;
    remove(item);
    toss(p,result.previous,angle,1.4);
    p.motion.equip(item.slot,true);
    return 'Đã nhặt '+guns[item.id].name+' · '+item.ammo+' / '+item.reserve;
  }
  function hovered(p,camera) {
    ray.setFromCamera(axis,camera);
    let best,near=Infinity;
    for(const item of items) {
      if(item.age<.42 || distance(p,item)>3.25 || !arena.open(p,item)) continue;
      // Allow a small margin around the barrel without selecting the whole halo.
      const local=ray.ray.clone().applyMatrix4(item.mesh.matrixWorld.clone().invert());
      const point=local.intersectBox(item.bounds,new T.Vector3());
      if(!point) continue;
      const d=local.origin.distanceTo(point);
      if(d<near){best=item;near=d;}
    }
    return best;
  }
  function update(dt,p,autoPickup=true) {
    for(const item of items) {
      const previous=item.age;
      item.age+=dt;
      const t=Math.min(1,item.age/.42);
      const y=item.slot===1 ? .081 : .071;
      const progress=item.stop===0?1:Math.min(t/item.stop,1);
      item.mesh.position.set(T.MathUtils.lerp(item.start.x,item.x,progress),
        y+(1-t)*(1+1.3*t),T.MathUtils.lerp(item.start.z,item.z,progress));
      // Slide to the rim before falling, so the mesh never sinks into the stone.
      item.mesh.position.y+=arena.ground?.(item.mesh.position.x,item.mesh.position.z)||0;
      if(item.ledge) item.mesh.position.y+=item.ledge*(1-Math.max(0,(t-.7)/.3)**2);
      if(item.stop<1 && !item.collided && t>=item.stop) {
        item.collided=true;
        playSound('wall',item.slot,item,item.id);
      }
      if(previous<.42 && t===1) playSound('ground',item.slot,item,item.id);
      item.mesh.children[1].position.y=-y+.034;
      item.mesh.children[1].visible=t===1;
      item.mesh.updateMatrixWorld(true);
      if(t<1 || !p.hp || !autoPickup) continue;
      const d=distance(p,item);
      if(d>1.05) item.blocked=false;
      if(item.owner===p && (item.age<.7||item.blocked)) continue;
      if(d<.76 && p.guns[item.slot]===undefined && arena.open(p,item)) return collect(p,item,false,0);
    }
  }
  return {toss,discard,onDeath,hovered,collect,update,clear(){while(items.length) remove(items[0]);}};
}
