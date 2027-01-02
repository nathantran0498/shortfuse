import {GLTFExporter} from '../../../node_modules/three/examples/jsm/exporters/GLTFExporter.js';
import {walls,devices,roofs,stops} from '../../../src/maps/breach-layout.js';

export function enable(lab){
  lab.export=async()=>{
    lab.start(0);
    lab.map.update(0,lab.cam.position,false,false,lab.state);
    const scene=lab.map.root.clone(true);
    scene.userData={stage:'BREACH',metres:true,devices,stops,walls,roofs};
    // Store the raised shutter in its wall pocket, even though the walk viewer
    // skips it while the passage is clear.
    const east=scene.getObjectByName('east');
    east.visible=true;east.scale.y=.06;
    scene.getObjectByName('TRANSIT / north bore').visible=true;
    scene.getObjectByName('Ridgeline').visible=true;
    scene.getObjectByName('Sentinel / scale reference').visible=true;
    scene.getObjectByName('HELIOS / utility truck').visible=true;
    scene.getObjectByName('Cutaway').visible=true;
    scene.traverse(o=>{
      if(o.isSprite||o.material?.isShaderMaterial||o.name.endsWith(' · shade')||o.name.endsWith(' · pool')||o.material?.blending===2)o.visible=false;
    });
    const data=await new GLTFExporter().parseAsync(scene,{binary:true,onlyVisible:true,trs:true});
    const reader=new FileReader();
    return new Promise((done,fail)=>{
      reader.onerror=fail;reader.onload=()=>done(reader.result.split(',')[1]);reader.readAsDataURL(new Blob([data]));
    });
  };
}
