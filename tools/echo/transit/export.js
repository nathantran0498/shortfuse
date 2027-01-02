import {GLTFExporter} from '../../../node_modules/three/examples/jsm/exporters/GLTFExporter.js';
import * as T from '../../../vendor/three.module.min.js';
import {missions} from '../../../src/maps/transit-layout.js';

// Stations are laid out in parallel so no surfaces overlap in a static DCC viewport.
export async function exportMap(map,onlyTrain=false){
  map.update({time:0,local:9,view:new T.Vector3(),dist:0,step:onlyTrain?4:3});
  const scene=new T.Scene();
  scene.name='ECHO · TRANSIT';
  scene.userData={unit:'metre',missions,blocks:map.blocks,offsets:{station:0,bore:64,bridge:730,terminus:221}};
  if(onlyTrain){
    scene.name='HLX 7749';
    scene.userData={unit:'metre',cars:6,roofHeight:3.56};
  }
  const groups=onlyTrain?[[map.train,0]]:[[map.station,0],[map.train,0],[map.tunnel,64],[map.outside,730],[map.mirage,221]];
  for(const [obj,x] of groups){
    const part=obj.clone(true);part.position.x=x;part.visible=true;scene.add(part);
    part.traverse(o=>{
      if(o.isSprite||o.isPoints||o.material?.isShaderMaterial||o.material?.blending===T.AdditiveBlending||o.name.endsWith(' · shade'))o.visible=false;
      if(o.isMesh&&o.material){
        const m=o.material;
        for(const t of [m.normalMap,m.roughnessMap,m.transparent||m.alphaTest?null:m.map]){
          if(t)t.userData.mimeType='image/jpeg';
        }
      }
    });
  }
  const data=await new GLTFExporter().parseAsync(scene,{binary:true,onlyVisible:true,trs:true,maxTextureSize:1024});
  return new Promise((ok,fail)=>{
    const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=fail;
    reader.readAsDataURL(new Blob([data]));
  });
}
