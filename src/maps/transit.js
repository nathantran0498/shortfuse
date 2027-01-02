import * as T from '../../vendor/three.module.min.js';
import {GLTFLoader} from '../../vendor/GLTFLoader.js';
import {group,finishes} from './transit-kit.js';
import {makeTrain} from './transit-train.js';
import {buildStation,terminus} from './transit-stations.js';
import {landscape} from './transit-landscape.js';
import {phaseIndex} from './transit-layout.js';

export async function buildTransit(scene,load=k=>'./assets/'+k,reference=null,playable=false){
  const loader=new GLTFLoader();
  const [{mats,sky,blur},wheel,ship]=await Promise.all([finishes(load),loader.loadAsync(load('models/transit/wheel.glb')),
    reference?loader.parseAsync(reference,''):null]);
  const root=group(scene,'ECHO / TRANSIT'),blocks=[];
  const train=makeTrain(root,mats,wheel.scene,blocks,playable),base=buildStation(root,mats,blocks);
  const world=landscape(root,mats,scene,sky),mirage=terminus(root,mats);
  // The second locomotive closes the gap before the last two wagons drop away.
  const pursuit=train.coaches[0].clone(true);pursuit.name='Reinforcements';root.add(pursuit);
  const wheels=[];
  for(const assembly of [train.train,pursuit])assembly.traverse(n=>{if(n.name==='Rolling wheel')wheels.push(n)});
  const gate=train.coaches[3].getObjectByName('Cut gate');
  const gunship=group(root,'Griffin / scale reference');
  let mixer;
  if(ship){
    gunship.add(ship.scene);
    mixer=new T.AnimationMixer(ship.scene);
    mixer.clipAction(ship.animations.find(a=>a.name==='Pursuit')).play();
  }
  const halo=new T.SpriteMaterial({map:blur,blending:T.AdditiveBlending,opacity:.83,depthWrite:false,color:0xffdfa0});
  for(const vehicle of [train.coaches[0],pursuit])for(const s of [-1,1]){
    const lens=new T.Sprite(halo);lens.position.set(s*1.34,.57,-10.18);lens.scale.set(1.86,1.64,1);vehicle.add(lens);
  }
  const skyLight=new T.HemisphereLight(0xc7deff,0x8696b4,1.75),sun=new T.DirectionalLight(0xffd3ad,2.09);
  sun.position.set(-63,77,76);sun.target.position.set(0,0,43);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-74,right:74,top:72,bottom:-72,near:.5,far:225});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(2048,2048);
  sun.shadow.bias=-.00016;sun.shadow.normalBias=.036;
  const rim=new T.DirectionalLight(0xafd6ff,1.31);rim.position.set(40,17,-42);
  const close=new T.PointLight(0xcbeaff,12,8,1.7);
  const spill=new T.PointLight(0xffae66,30,11,1.83);
  const signal=new T.PointLight(0x6effef,14,7,1.82);
  scene.add(skyLight,sun,sun.target,rim,close,spill,signal);
  scene.fog=new T.FogExp2(0xacc3df,.004);
  const clamp=T.MathUtils.clamp,smooth=t=>t*t*(3-2*t);
  function update({time,step,local,dist,view,hero=false,cut=false,split=0}){
    const phase=hero?3:phaseIndex(step),day=phase===3,atBase=phase===0,under=phase===1||phase===2;
    world.outside.visible=day;world.tunnel.visible=under;base.station.visible=atBase;mirage.visible=phase===4;
    scene.fog.density=day?.0041:under?.019:atBase?.013:.014;
    scene.fog.color.set(day?0x9eb3d1:under?0x0b1521:atBase?0x263b53:0xbcd2de);
    skyLight.intensity=day?1.75:atBase?1.45:under?1.31:2.6;
    sun.intensity=day?2.08:under?.14:.47;rim.intensity=day?1.25:.52;
    const inCar=Math.abs(view.x)<2.95&&view.y<3.6;
    close.position.set(inCar?0:view.x, inCar?2.84:Math.max(view.y+1.6,3),view.z-1.85);
    close.intensity=inCar?10:atBase?46:8;
    spill.position.set(atBase?-11:0,atBase?5.1:2.65,atBase?89:Math.round(view.z/9)*9+3.8);
    spill.intensity=atBase?126:under?16:8;
    signal.position.set(atBase?-19:0,atBase?5.44:2.51,atBase?79:36);signal.intensity=atBase?54:17;
    base.lever.rotation.x=step>=2?-.73:.73;
    base.blade.rotation.y=step>=2?0:-.17;
    base.lift.rotation.z=Math.PI*.499*(1-(step>=3?step===3?smooth(clamp(local/1.6,0,1)):1:0));
    const arrive=step<2?0:step===2?clamp(local/5,0,1):1;
    train.train.position.z=atBase?125*(1-arrive)**2:0;
    for(const wheel of wheels)wheel.rotation.x=(atBase?train.train.position.z:-dist)/.465;
    for(const {door,s,after} of train.locks){
      const t=hero||step>after?1:step===after?smooth(clamp(local/.64,0,1)):0;
      door.position.x=s*(.636+1.27*t);door.visible=t<1;
    }
    gate.visible=!hero&&step>=6;
    gate.position.y=-1.18*smooth(clamp((split-.65)/.35,0,1));
    train.coaches[5].getObjectByName('Boarding door').visible=!atBase;
    train.tail.visible=hero||step<6||split>0;
    train.tail.position.z=step>=6&&!hero?74*(1-split)**2:0;
    for(const roof of train.roofs)roof.visible=!cut;
    pursuit.visible=!hero&&(phase===1||split>0);
    pursuit.position.set(0,0,109.28+train.tail.position.z+(step===4?Math.max(0,31-dist*.24):0));
    gunship.visible=day&&!hero&&!!ship;
    if(gunship.visible){
      gunship.position.set(15+Math.sin(time*.44)*3.1,4.44+1.17*Math.sin(time*1.14),39+Math.sin(time*.43)*15);
      gunship.rotation.y=-2.1+.25*Math.cos(time*.43);mixer.setTime(time);
    }
    world.update(time,view,dist);
  }
  return {root,blocks,...base,...train,...world,mirage,gunship,pursuit,update};
}
