import * as T from '../../../vendor/three.module.min.js';
import {GLTFExporter} from '../../../node_modules/three/examples/jsm/exporters/GLTFExporter.js';
import {regions,boxes,docks,arcZ} from '../../../src/maps/nexus-layout.js';
import {mapState} from '../../../src/maps/nexus-layout.js';
export async function exportScene(map){
  const copy=new T.Scene();copy.name='HELIOS / NEXUS';
  copy.userData={unit:'metre',regions,boxes,docks,arcZ};
  const st=mapState(),geometries=new Map();
  function prepare(original,bump){
    if(geometries.has(original))return geometries.get(original);
    const g=original.clone(),col=g.attributes.color;
    if(col)for(let i=0;i<col.array.length;i++)col.array[i]=Math.min(1,Math.max(0,col.array[i]));
    if(bump&&g.index&&g.attributes.normal&&g.attributes.uv){
      g.computeTangents();
      const tangent=g.attributes.tangent,normal=g.attributes.normal;
      const n=new T.Vector3(),v=new T.Vector3();
      for(let i=0;i<tangent.count;i++){
        n.fromBufferAttribute(normal,i);
        v.fromBufferAttribute(tangent,i);
        if(!(v.lengthSq()>1e-8)||Math.abs(v.dot(n))>.999){
          if(Math.abs(n.x)<.8)v.set(1,0,0);else v.set(0,1,0);
        }
        v.addScaledVector(n,-v.dot(n)).normalize();
        tangent.setXYZ(i,v.x,v.y,v.z);
      }
    }
    geometries.set(original,g);
    return g;
  }
  for(const [i,z] of [4,-31,-81,-131].entries()){
    map.update(st,new T.Vector3(0,1.67,z),5);
    const section=map.rooms[i].clone(true);
    section.traverse(o=>{
      const m=o.material;
      if(o.isSprite||o.isPoints||m?.isShaderMaterial||m?.blending===T.AdditiveBlending||o.name.endsWith(' · shade'))o.visible=false;
      if(o.isMesh&&m)o.geometry=prepare(o.geometry,m.normalMap);
      if(o.isMesh&&m)for(const t of [m.normalMap,m.roughnessMap,m.transparent?null:m.map])if(t)t.userData.mimeType='image/jpeg';
    });
    for(const [j,[x,y,d,c,p,r]] of map.lightPlan[i].entries()){
      const light=new T.PointLight(c,p,r);light.name='NEXUS / '+i+' / '+j;
      light.position.set(x,y,d);section.add(light);
    }
    copy.add(section);
  }
  const exporter=new GLTFExporter();
  exporter.register(()=>({writeMaterial(source,def){
    const p=def.pbrMetallicRoughness;
    if(p?.roughnessFactor>1)p.roughnessFactor=1;
    if(p?.metallicRoughnessTexture)delete p.metallicRoughnessTexture.channel;
  }}));
  const data=await exporter.parseAsync(copy,{binary:true,onlyVisible:true,trs:true,maxTextureSize:1024});
  return new Promise((ok,fail)=>{
    const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=fail;
    reader.readAsDataURL(new Blob([data]));
  });
}
