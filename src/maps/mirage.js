import * as T from '../../vendor/three.module.min.js';
import {GLTFLoader} from '../../vendor/GLTFLoader.js';
import {group,atelier} from './mirage-kit.js';
import {labMaterials,reflection} from './mirage-materials.js';
import {arrival} from './mirage-station.js';
import {atrium} from './mirage-lab.js';
import {validation} from './mirage-validation.js';
import {chamber} from './mirage-gemini.js';
export function mapState(){
  return {branch:1,t:0,on:0,running:false,open:[false,false,false],armour:[0,0,0],
    closed:[false,false,false],gate:[0,0,0],fog:[-9,-9,-9],door:0,unlocked:false,
    lowered:[false,false],post:[0,0],pair:false,pods:0,descent:0,end:-10};
}
export async function buildMirage(scene,load=k=>'./assets/'+k){
  const loader=new GLTFLoader(),[surface,optic,wheel]=await Promise.all([labMaterials(load),
    loader.loadAsync(load('models/mirage/optic.glb')),loader.loadAsync(load('models/transit/wheel.glb'))]);
  const root=group(scene,'ECHO / MIRAGE'),k=atelier(surface,optic.scene);
  const rooms=['01 · Arrival','02 · Atrium','03 · Validation','04 · Gemini'].map(title=>group(root,title));
  const ticks=[arrival(rooms[0],k,surface.mats,wheel.scene),atrium(rooms[1],k),validation(rooms[2],k),chamber(rooms[3],k)];
  scene.background=new T.Color(0x102233);scene.environment=surface.env;
  scene.fog=new T.FogExp2(0x19314a,.021);
  const floorFX=reflection();scene.add(floorFX);
  const ambient=new T.HemisphereLight(0xe0f3ff,0x7d88a8,1.04);
  const fill=new T.DirectionalLight(0xf2faff,1.17);fill.position.set(7,13,6);
  scene.add(ambient,fill);
  const lamps=Array.from({length:6},()=>{
    const p=new T.PointLight();scene.add(p);return p;
  });
  const lightPlan=[
    [[-11,3,7,0xff5431,57,15],[-6,4,18,0xff6037,71,16],[7,4,16,0xff4528,83,21],
     [1,4,4,0x72dfff,66,14],[4,4,25,0xf45937,58,14],[0,3,-6,0x58b6ff,41,11]],
    [[0,5,-24,0x66eeff,162,20],[0,7,-16,0xe7faff,99,17],[-22,4,-23,0xffb17d,96,15],
     [22,4,-23,0xff7da8,97,15],[0,4,-46,0x86ffe5,93,16],[0,5,-33,0x60f3fc,87,16]],
    [[-8,4,-72,0xff9653,81,15],[0,4,-73,0x63daff,78,15],[8,4,-72,0xb7a2ff,69,15],
     [0,4,-84,0xffad71,79,15],[0,4,-63,0xc9eaff,84,13],[0,4,-54,0x66fcd3,43,13]],
    [[-7,3,-121,0xff3935,154,19],[8,6,-121,0x3199ff,185,19],[0,6,-112,0xf2f6ff,107,17],
     [-10,4,-107,0xff4236,140,20],[10,4,-107,0x289bff,138,20],[0,3,-140,0xff3121,81,13]]
  ];
  const daylightTint=new T.Color(0xbce3ff);
  function update(st,eye,time){
    const z=eye.z,phase=z> -7?0:z> -57?1:z> -92?2:3;
    const ranges=[[-34,50],[-80,18],[-114,-36],[-160,-67]];
    rooms.forEach((o,i)=>{
      o.visible=z>=ranges[i][0]&&z<=ranges[i][1];
      if(o.visible)ticks[i](st,eye,time);
    });
    // Switch lamp banks under cover of the opaque ceiling in each connecting tunnel.
    const daylight=st.on?T.MathUtils.smoothstep(time-st.on,0,1.45):0;
    const passage=T.MathUtils.smoothstep(-z,1,11),arena=T.MathUtils.smoothstep(-z,88,96);
    ambient.intensity=1.05-.5*(1-daylight)*(1-passage)-.32*arena;
    fill.intensity=1.26-.6*(1-daylight)*(1-passage)-.4*arena;
    const gain=.38+.62*T.MathUtils.smoothstep(Math.min(Math.abs(z+7),Math.abs(z+57),Math.abs(z+92)),0,4);
    lamps.forEach((lamp,i)=>{
      const [x,y,d,c,p,r]=lightPlan[phase][i];
      lamp.position.set(x,y,d);lamp.color.set(c);
      if(phase===0&&i>0)lamp.color.lerp(daylightTint,daylight);
      lamp.intensity=p*gain*(phase===0?1+daylight*.37:1);lamp.distance=r;
    });
    floorFX.material.uniforms.clock.value=time;
    floorFX.visible=st.descent<.001&&st.reflections!==false;
  }
  return {root,rooms,update,floorFX,lightPlan};
}
