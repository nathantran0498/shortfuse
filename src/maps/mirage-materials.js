import * as T from '../../vendor/three.module.min.js';
import {Reflector} from '../../node_modules/three/examples/jsm/objects/Reflector.js';
import {paint,generator} from './breach-geometry.js';

function display(id,colour){
  return paint(768,384,c=>{
    const rnd=generator(938),blue='#2c5272',white='#e4f6ff';
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
    const type=(txt,x,y,s,col=white)=>{c.fillStyle=col;c.font='800 '+s+'px Be,sans-serif';c.fillText(txt,x,y)};
    rect(0,0,768,384,'#061324');
    for(let x=0;x<768;x+=24)rect(x,0,1,384,'#142839');
    for(let y=0;y<384;y+=24)rect(0,y,768,1,'#142839');
    rect(0,0,768,56,'#132539');rect(0,53,768,3,colour);
    type('H E L I O S    /    '+id,24,38,24);type('●   LIVE',630,39,23,colour);
    const values={'SYNAPSE':['MOTION','346','SYNC'],'ECHO':['AUDIO','089','dB'],'IRIS':['OPTICS','456','nm'],'GRID':['LINE  Y','7749','HLX'],'ACCESS':['ACCESS','001','ENTRY'],'GEMINI':['LINK','02','ACTIVE'],'NEXUS':['ELEVATOR','04','ID']};
    const [title,value,unit]=values[id];
    type(title,32,125,38,colour);type(value,28,239,96);type(unit,34,279,23);
    for(let i=0;i<14;i++)rect(32+16*i,302,12,11,i===13?blue:colour);
    if(id==='GRID'){
      c.beginPath();c.moveTo(309,191);c.lineTo(391,191);c.lineTo(485,105);c.lineTo(575,105);c.lineTo(664,191);c.lineTo(575,279);c.lineTo(485,279);c.lineTo(391,191);c.strokeStyle=colour;c.lineWidth=8;c.stroke();
      type('01',309,164,20);type('02',646,164,20);type('L',528,143,22);type('R',528,255,22);
    }else if(id==='ACCESS'||id==='NEXUS'){
      for(let i=0;i<5;i++){rect(291,93+i*46,428,38,i?'#11354a':'#844632');type('0'+(i+1)+'    /    '+(i||id==='NEXUS'?'VERIFIED':'DUPLICATE')+'     +00:0'+i,313,119+i*46,18)}
    }else{
      for(let i=0;i<100;i++){
        const v=(Math.sin(i*.163)**2+.1)*(.35+rnd()*.65)*92;
        rect(293+4.33*i,190-v,2.7,2*v,i%8?colour:white);
      }
      for(let i=0;i<3;i++){rect(293+i*151,303,133,8,blue);rect(293+i*151,303,48+rnd()*72,8,colour)}
    }
    rect(0,343,768,41,'#142f46');type('MIRAGE     /     RESEARCH  DIVISION                           SYS.   03',27,370,19,colour);
    for(let i=0;i<384;i+=4)rect(0,i,768,1,'#0000003a');
  });
}
function labEnv(){
  const env=paint(1024,512,c=>{
    const g=c.createLinearGradient(0,0,0,512);
    ['#d5eef6','#4f6984','#182c47','#314359','#152336'].forEach((v,i)=>g.addColorStop(i/4,v));
    c.fillStyle=g;c.fillRect(0,0,1024,512);
    for(let i=0;i<8;i++){
      c.fillStyle='#e3fcff';c.fillRect(i*128+9,115,94,9);c.fillRect(i*128+9,132,94,3);
      c.fillStyle=i%3===0?'#fed4ad':'#bad7fb';
      for(let k=0;k<4;k++)c.fillRect(i*128+9+k*12,177,10,64);
      c.fillStyle='#81a4ba';c.fillRect(i*128+3,260,114,3);
    }
  });env.mapping=T.EquirectangularReflectionMapping;return env;
}
export async function labMaterials(load){
  const mats={},loader=new T.TextureLoader(),tex={};
  await Promise.all(['mirage/ceramic','mirage/alloy','mirage/vellum','breach/grille','breach/grip','transit/hull'].map(async k=>{
    const [map,normalMap,roughnessMap]=await Promise.all(['','-n','-r'].map(s=>loader.loadAsync(load('textures/'+k+s+'.webp'))));
    map.colorSpace=T.SRGBColorSpace;
    for(const t of [map,normalMap,roughnessMap]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4}
    tex[k.split('/')[1]]={map,normalMap,roughnessMap};
  }));
  function finish(id,key,metalness,roughness,n,envMapIntensity){
    mats[id]=new T.MeshStandardMaterial({...tex[key],metalness,roughness,normalScale:new T.Vector2(n,n),envMapIntensity,vertexColors:true});
  }
  finish('cement','ceramic',.15,1.05,.57,.39);
  finish('deck','ceramic',.39,.86,.54,.34);
  finish('sheet','alloy',.57,.96,.35,.67);
  finish('steel','alloy',.74,.71,.25,.76);
  finish('enamel','hull',.28,.82,.42,.6);
  finish('grille','grille',.41,.88,.62,.53);
  finish('grip','grip',.4,.84,.39,.48);
  finish('visor','alloy',.75,.34,.05,.95);
  finish('black',null,.42,.3,0,.6);finish('flat',null,.12,.52,0,.35);
  mats.glass=new T.MeshPhysicalMaterial({...tex.vellum,vertexColors:true,transparent:true,opacity:.218,side:T.DoubleSide,
    depthWrite:false,envMapIntensity:1.22,roughness:.69,metalness:.16,clearcoat:1,clearcoatRoughness:.074,normalScale:new T.Vector2(.16,.16)});
  mats.glass.forceSinglePass=true;
  mats.glass.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float grazing = pow(1.0-abs(dot(normal,normalize(vViewPosition))),3.0);
      diffuseColor.a = clamp(diffuseColor.a + grazing*.43 + min(.18,length(totalSpecular)*.085),0.,.88);
      #include <opaque_fragment>`);
  };
  mats.lit=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const haze=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    ['#fff','#ffffffa3','#ffffff47','#ffffff14','#fff0'].forEach((v,i)=>g.addColorStop(i/4,v));
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  for(const k of ['shade','pool'])mats[k]=new T.MeshBasicMaterial({map:haze,vertexColors:true,transparent:true,depthWrite:false,
    opacity:k==='pool'?.44:.91,blending:k==='pool'?T.AdditiveBlending:T.NormalBlending});
  for(const [key,colour] of Object.entries({SYNAPSE:'#ffb34e',ECHO:'#ff7197',IRIS:'#61ffda',ACCESS:'#80cdfb',GRID:'#ffbc71',GEMINI:'#95d5fa',NEXUS:'#ff9569'})){
    mats[key]=new T.MeshBasicMaterial({map:display(key,colour),vertexColors:true});
  }
  for(const [k,m] of Object.entries(mats))m.name='MIRAGE / '+k;
  return {mats,haze,env:labEnv()};
}

// A single reflection pass for contiguous polished floors. Mask openings and the lowered tracks.
export function reflection(nexus=false){
  const mirror=new Reflector(new T.PlaneGeometry(66,nexus?184:176),{
    textureWidth:704,textureHeight:396,multisample:0,clipBias:.002,shader:{
      uniforms:{tDiffuse:{value:null},textureMatrix:{value:null},color:{value:null},clock:{value:0}},
      vertexShader:`uniform mat4 textureMatrix;
        varying vec4 proj;varying vec3 world;
        void main(){proj=textureMatrix*vec4(position,1.);world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D tDiffuse;uniform float clock;
        varying vec4 proj;varying vec3 world;
        void main(){
          vec2 p=world.xz;
          ${nexus?`
          float z=p.y,x=abs(p.x);
          if(z>22.||z< -155.)discard;
          float w=z>16.?3.:z> -10.?9.:z> -16.?2.94:z> -46.?15.:z> -50.?3.:z> -65.?8.:z> -97.?13.5:z> -101.?3.:z> -113.?7.:3.;
          if(x>w && length(p-vec2(0.,-131.))>18.1)discard;
          if(x<2.22 && abs(abs(z+31.)-5.)<3.9)discard;
          bool wet=false;`:`if((p.y>0.0 && p.x< -8.68)||length(p-vec2(0.,-24.))<4.39||abs(p.x)>30.||p.y< -144.)discard;
          bool wet=p.y< -60.&&p.y> -88.;`}
          float rip=wet?sin(length(p-vec2(-.55,-71.))*27.-clock*5.)*.0015:0.;
          vec2 v=proj.xy/proj.w+vec2(0.,rip);
          vec2 off=wet?vec2(.001,.002):vec2(.003,.008);
          vec3 c=texture2D(tDiffuse,v).rgb*.32;
          c+=(texture2D(tDiffuse,v+off).rgb+texture2D(tDiffuse,v-off).rgb+texture2D(tDiffuse,v+vec2(-off.x,off.y)).rgb+texture2D(tDiffuse,v+vec2(off.x,-off.y)).rgb)*.17;
          float f=1.-abs(normalize(cameraPosition-world).y);
          gl_FragColor=vec4(c,(wet?.23:.086)+f*f*.2);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }});
  mirror.rotation.x=-Math.PI/2;mirror.position.set(0,.006,nexus?-66:-57);mirror.material.transparent=true;
  mirror.material.depthWrite=false;mirror.renderOrder=-4;mirror.name='Floor / planar';
  return mirror;
}
