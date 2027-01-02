import * as T from '../../vendor/three.module.min.js';
import {GLTFLoader} from '../../vendor/GLTFLoader.js';
import {reflection} from './mirage-materials.js';
import {group,palette,tools,blue,teal,red,white,amber} from './nexus-kit.js';
import {bridges,archive} from './nexus-archive.js';
import {foundry} from './nexus-print.js';
import {sanctum} from './nexus-sanctum.js';
export {mapState} from './nexus-layout.js';
const plan=[
 [[-6,5,10,amber,113,15],[6,5,10,white,190,18],[0,6,2,white,216,18],[3,3,-5,red,63,11],[-4,4,-6,amber,126,15],[0,3,-13,amber,59,10]],
 [[-9,4.51,-31,teal,201,15],[9,4.51,-31,amber,201,15],[0,5.6,-31,white,165,22],[0,4,-20,white,99,16],[-6,3,-40,blue,96,16],[6,3,-40,amber,107,16]],
 [[0,4.8,-58,amber,192,16],[1,4,-70,blue,184,16],[-4,4.9,-81,white,198,18],[6,5,-82,blue,152,18],[-5.6,3.28,-89,0x86dfff,115,13],[5.6,3.28,-89,0xb3eaff,116,14]],
 [[0,4,-106,red,101,15],[0,5.51,-124,0xffeee0,281,20],[-9,4,-132,0x7ddaff,166,16],[10,4,-132,red,210,17],[0,5,-136,red,452,20],[0,3,-147,amber,86,13]]
];
export async function buildNexus(scene,load=k=>'./assets/'+k){
 const [surface,emitter]=await Promise.all([palette(load),new GLTFLoader().loadAsync(load('models/nexus/emitter.glb'))]);
 const root=group(scene,'HELIOS / NEXUS'),k=tools(surface,emitter.scene);
 const rooms=['01 / Descent','02 / Archive','03 / Replica','04 / Core'].map(name=>group(root,name));
 const steps=[bridges,archive,foundry,sanctum].map((f,i)=>f(rooms[i],k));
 scene.environment=surface.env;scene.background=new T.Color(0x0c1422);
 scene.fog=new T.FogExp2(0x152338,.021);
 const hemi=new T.HemisphereLight(0xe6f3ff,0x687393,.78),sun=new T.DirectionalLight(0xfff9ec,.92);
 sun.position.set(5,11,5);scene.add(hemi,sun);
 const lamps=plan[0].map(()=>{const p=new T.PointLight();scene.add(p);return p});
 const mirror=reflection(true);scene.add(mirror);
 const far=new T.Color(0x301522),near=new T.Color(0x142239),hot=new T.Color(0x60141b);
 const led=new T.Color(0xff2b18),lerp=T.MathUtils.smoothstep;
 const borders=[-15.9,-47.9,-99],reach=[[-49,26],[-79,23],[-134,-16],[-159,-65]];
 function update(st,eye,t){
   const z=eye.z,j=borders.filter(n=>z<n).length,blend=lerp(-z,94,114);
   rooms.forEach((o,i)=>{o.visible=z>=reach[i][0]&&z<=reach[i][1];if(o.visible)steps[i](st,eye,t)});
   scene.fog.color.copy(near).lerp(far,blend).lerp(hot,st.override*blend);
   scene.fog.density=.028-.007*lerp(-z,3,21)-.003*blend;
   hemi.intensity=.76-.36*blend-.12*st.override*blend;sun.intensity=.87-.31*blend;
   const gain=.48+.52*lerp(Math.min(...borders.map(b=>Math.abs(b-z))),0,4.65);
   lamps.forEach((lamp,i)=>{
    const [x,y,d,c,p,r]=plan[j][i];
    lamp.position.set(x,y,d);lamp.color.set(c);lamp.distance=r;
    if(j===3&&i!==1)lamp.color.lerp(led,st.override*.87);
    lamp.intensity=p*gain*(j===3&&i===4?1+.17*Math.sin(t*3)+st.override*.46:1);
   });
   mirror.visible=st.reflections!==false;mirror.material.uniforms.clock.value=t;
 }
 return {root,rooms,update,lightPlan:plan,mirror};
}
