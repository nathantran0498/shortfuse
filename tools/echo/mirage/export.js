import * as T from '../../../vendor/three.module.min.js';
import {GLTFExporter} from '../../../node_modules/three/examples/jsm/exporters/GLTFExporter.js';
import {halls,approaches,obstacles,cols,rooms,shortcuts} from '../../../src/maps/mirage-layout.js';
import {mapState} from '../../../src/maps/mirage.js';
export async function exportScene(map){
  const copy=new T.Scene();copy.name='HELIOS / MIRAGE';
  copy.userData={unit:'metre',rooms,shortcuts,obstacles,halls,approaches,cols};
  const st=mapState();
  for(const [i,z] of [10,-24,-74,-114].entries()){
    map.update(st,new T.Vector3(0,1.67,z),5);
    const section=map.rooms[i].clone(true);
    section.traverse(o=>{
      const m=o.material;
      if(o.isSprite||o.isPoints||m?.isShaderMaterial||m?.blending===T.AdditiveBlending||o.name.endsWith(' · shade'))o.visible=false;
      if(o.isMesh&&m)for(const t of [m.normalMap,m.roughnessMap,m.transparent?null:m.map])if(t)t.userData.mimeType='image/jpeg';
    });
    for(const [j,[x,y,d,c,p,r]] of map.lightPlan[i].entries()){
      const light=new T.PointLight(c,p,r);light.name='MIRAGE / '+i+' / '+j;
      light.position.set(x,y,d);section.add(light);
    }
    copy.add(section);
  }
  const data=await new GLTFExporter().parseAsync(copy,{binary:true,onlyVisible:true,trs:true,maxTextureSize:1024});
  return new Promise((ok,fail)=>{
    const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=fail;
    reader.readAsDataURL(new Blob([data]));
  });
}
