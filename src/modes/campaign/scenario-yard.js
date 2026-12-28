// All cover and the minimap use the same metre-space floor plan.
import * as T from 'three';
import {paint,scenery} from './scenario-scenery.js';
import {stages} from './scenario-stages.js';

const lamps=[[-6,-17.6],[6,-17.6],[-4,17.6],[4,17.6],[-19.6,6],[19.6,6],[-19.6,-12],[19.6,-12]];
function floorMap(random,{name,layout,gates}){
  return paint(2048,2048,(c,w,h)=>{
    c.fillStyle='#233548';c.fillRect(0,0,w,h);
    // Paint the large concrete pours, weathering and painted lanes once.
    c.scale(w/40,h/36);c.translate(20,18);
    for(let i=-20;i<20;i+=4)for(let j=-18;j<18;j+=4){
      c.fillStyle='rgba(0,9,24,'+random()*.11+')';c.fillRect(i,j,4,4);
      c.lineWidth=.027;c.strokeStyle='#0e192760';c.strokeRect(i,j,4,4);
    }
    for(let i=0;i<2400;i++){
      c.fillStyle=i%2?'#1d354211':'#bac0b708';c.beginPath();
      c.ellipse(random()*40-20,random()*36-18,random()*.62,random()*.22,random()*.4,0,Math.PI*2);c.fill();
    }
    c.fillStyle='#ebb75d96';
    for(const k of [-1,1]){
      c.fillRect(k*2.45,-17,.09,25);
      c.fillRect(k*16,-17,.075,34);
      for(let i=-17;i<16;i+=1.4)c.fillRect(k*2.16,i,.08,.72);
      for(let i=-19;i<19;i+=1.3)c.fillRect(i,5.5*k,.67,.08);
    }
    c.textAlign='center';c.font='900 1.03px sans-serif';c.fillStyle='#b4cde588';
    c.fillText(name,0,-4,3.85);
    for(const [x,z,w,d] of layout.walls){
      c.shadowColor='#0b121b';c.shadowBlur=38;c.shadowOffsetY=10;
      c.fillStyle='#172131';c.fillRect(x-w/2,z-d/2,w,d);c.fillRect(x-w/2,z-d/2,w,d);
      c.shadowBlur=c.shadowOffsetY=0;
      c.strokeStyle='#dbc28699';c.lineWidth=.06;c.strokeRect(x-w/2-.32,z-d/2-.32,w+.64,d+.64);
    }
    // Static lamp spill and wet concrete reflections need no extra shadow maps.
    function spill(x,z,w,d,rgb,opacity){
      c.save();c.translate(x,z);c.scale(w,d);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      for(const [k,v] of [[0,1],[.32,.65],[1,0]]) g.addColorStop(k,'rgba('+rgb+','+v*opacity+')');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
    c.globalCompositeOperation='lighter';
    spill(1,0,11,22,'41,76,114',.38);
    for(const [x,z] of gates){
      spill(x,z,5,5,'242,57,19',.45);
      const end=Math.abs(x)>18;
      for(let i=0;i<75;i++){
        const t=random()*6;
        c.fillStyle='rgba(255,82,46,'+(1-t/6)*random()*.22+')';
        const off=(random()-.5)*1.9;
        if(end)c.fillRect(x-Math.sign(x)*t,z+off,.03,.3+random()*.8);
        else c.fillRect(x+off,z-Math.sign(z)*t,.3+random()*.8,.03);
      }
    }
    for(const [x,z] of lamps)spill(x*.82,z*.82,6,6,'247,161,61',.37);
    c.globalCompositeOperation='source-over';
    for(let i=0;i<100000;i++){
      c.fillStyle=i%2?'#0d19232a':'#d7e8e418';c.fillRect(random()*40-20,random()*36-18,.024+random()*.05,.022);
    }
  });
}
export function yard(scene,stage=stages[0]){
  const {layout,gates}=stage;
  let seed=147;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  scene.background=new T.Color(0x091729);scene.fog=new T.FogExp2(0x152d49,.018);
  nightSky(scene);
  const moon=new T.DirectionalLight(0x93caff,1.66);moon.position.set(10,17,-20);
  const fill=new T.DirectionalLight(0xc4dcff,.92);fill.position.set(-3,8,14);
  scene.add(moon,fill,new T.HemisphereLight(0x93bdff,0x8c6a58,1.03));
  const ground=new T.Mesh(new T.PlaneGeometry(40,36),new T.MeshBasicMaterial({map:floorMap(random,stage)}));
  ground.rotation.x=-Math.PI/2;scene.add(ground);
  const {box,sign,light,finish}=scenery(scene),beacons=[];
  const steel=0x253344,frame=0x354357,rust=0xb85231,gold=0xf2ad46;
  for(let i=0;i<layout.walls.length;i++){
    const [x,z,w,d,h]=layout.walls[i],big=i<4;
    const color=big?[0x266074,rust,0x425571,0x256573][i]:0x465866;
    box(x,h/2,z,w,h,d,color);
    for(const side of [-1,1]){
      for(const y of [.1,h-.1]){
        box(x,y,z+side*d/2,w+.05,.16,.1,steel);
        box(x+side*w/2,y,z,.1,.16,d+.05,steel);
      }
      for(const s of [-1,1])box(x+s*w/2,h/2,z+side*d/2,.13,h,.13,steel);
      for(let u=-w/2+.3;u<w/2-.16;u+=big?.34:.67)box(x+u,h/2,z+side*d/2,.09,h-.25,.074,color);
      for(let v=-d/2+.3;v<d/2-.16;v+=big?.34:.67)box(x+side*w/2,h/2,z+v,.074,h-.25,.09,color);
      const face=side===1?0:Math.PI;
      if(big){
        sign(x,h*.62,z+side*(d/2+.055),face,2.05,.56,'SF  LOGISTICS','#f2ddbe','#252e40');
        sign(x+side*(w/2+.055),h*.59,z,side*Math.PI/2,2.3,.58,'SF  LOGISTICS','#f2ddbe','#252e40');
      }else{
        box(x,.48,z+side*d/2,w,.093,.1,gold);
        box(x+side*w/2,.48,z,.1,.093,d,gold);
        sign(x,h*.67,z+side*(d/2+.065),face,1.12,.31,'CAUTION','#ffba52','#121c26');
      }
    }
  }
  // Perimeter warehouses, gantries, sodium lamps and recessed entryways.
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,s=Math.sin(a),c=Math.cos(a),l=i%2?18:20,depth=i%2?20:18;
    const wall=(u,y,v,w,h,d,col,glow=false)=>box(u*c+v*s,y,v*c-u*s,w,h,d,col,a,0,glow);
    wall(0,3.2,-depth-.28,l*2,6.4,.5,0x344254);
    wall(0,6.25,-depth,l*2,.23,.45,steel);
    wall(0,.42,-depth,l*2,.84,.16,frame);
    for(let u=-l+1;u<l;u+=3.7){
      wall(u,3.3,-depth, .18,6.6,.2,steel);
      wall(u+1.87,5.1,-depth,3.42,1.24,.09,0x182b40);
      for(let j=0;j<5;j++)wall(u+.52+.66*j,5.1,-depth+.05,.57,1,.05,random()<.21?0xffb469:random()<.35?0x325679:0x142032,true);
    }
    for(let u=-l+3;u<l;u+=12){
      wall(u,7.45,-depth-.9,5.7,2.3,2,frame);wall(u,8.6,-depth-.9,6,.15,2.5,steel);
      wall(u,8.9,-depth-.7,.23,.42,.23,0xff583a,true);
      light(u*c-depth*s,8.95,-depth*c-u*s,0xff5632,1.75);
    }
    for(let j=0;j<18;j++){
      const h=6+random()*18;
      wall((random()-.5)*105,h/2,-depth-14-random()*30,3+random()*6,h,4,0x303e57);
    }
  }
  for(const [x,z] of lamps){
    const side=Math.abs(x)>19,a=side?Math.PI/2:0;
    const dx=side?-Math.sign(x):0,dz=side?0:-Math.sign(z);
    box(x,3.75,z,1.58,.46,.53,steel,a);
    box(x+.29*dx,3.72,z+.29*dz,1.35,.21,.08,0xffd997,a,0,true);
    light(x+dx*.45,3.68,z+dz*.45,0xffaa51,4.6);
  }
  gates.forEach(([x,z],i)=>{
    const a=[0,Math.PI/2,-Math.PI/2,Math.PI,Math.PI][i],s=Math.sin(a),c=Math.cos(a);
    const bx=x-s*(i===1||i===2?1.2:1),bz=z-c*(i===1||i===2?1.2:1);
    const beam=(u,y,v,w,h,d,col,glow=false)=>box(bx+u*c+v*s,y,bz-u*s+v*c,w,h,d,col,a,0,glow);
    beam(0,2,.16,4.9,4,.12,0x060a11);
    for(const k of [-1,1]){
      beam(2.5*k,2,.24,.31,4,.37,rust);
      for(let j=0;j<5;j++)beam(2.5*k,.25+j*.47,.45,.32,.22,.07,gold);
    }
    for(let j=0;j<4;j++)beam(0,3.4+j*.16,.29,4.8,.12,.14,frame);
    beam(0,4.05,.26,5.34,.26,.4,steel);beam(0,3.89,.5,4.3,.085,.035,0xff4025,true);
    sign(bx+s*.58,4.58,bz+c*.58,a,3.15,.74,'GATE   0'+(i+1),'#ab4226','#ffe0b7');
    beacons.push(light(bx+s*.6,3.88,bz+c*.6,0xff2813,5.7));
  });
  for(const [x,z,d] of [[-12,-24,1],[26,13,-1],[-26,15,1],[8,29,-1]]){
    for(const k of [-1,1])box(x+k*.78,7,z,.34,14,.68,rust);
    for(let j=0;j<7;j++)box(x,j*2+1,z,.2,2.58,.19,rust,0,j%2?.69:-.69);
    box(x,15,z,.34,5,.4,steel);
    for(const y of [13,14])box(x+3*d,y,z,21,.3,.7,rust);
    for(let j=-7;j<13;j++)box(x+j*d,13.5,z,.17,1.36,.46,rust,0,j%2?.74:-.74);
    box(x-5*d,13,z,3.2,2,2,steel);
    box(x+11*d,11.7,z,.055,2.7,.065,steel);box(x+11*d,10.3,z,.42,.48,.48,gold);
  }
  finish();
  return t=>beacons.forEach((b,i)=>b.material.opacity=.68+.27*Math.sin(t*5+i));
}

export function nightSky(scene){
  const sky=new T.Mesh(new T.SphereGeometry(86,44,26),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v;void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;
      float hash(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 x){
        vec2 i=floor(x),u=fract(x);u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
      }
      void main(){
        vec3 p=normalize(v);
        vec2 uv=p.xz/max(.25,p.y+.18);
        float cloud=noise(uv*3.)*.55+noise(uv*8.)*.29+noise(uv*20.)*.16;
        vec3 col=mix(vec3(.145,.255,.38),vec3(.011,.029,.087),smoothstep(.04,.69,p.y));
        col+=vec3(.055,.092,.14)*smoothstep(.45,.78,cloud);
        vec2 grid=uv*98.;
        col+=step(.984,hash(floor(grid)))*(1.-smoothstep(.02,.165,length(fract(grid)-.5)))*vec3(.54,.66,.81);
        float a=length(p-normalize(vec3(.62,.535,-1.)));
        col+=vec3(.32,.51,.68)*(exp(-7.*a)*.58+exp(-26.*a));
        col=mix(col,vec3(.81,.92,1.)-noise(uv*50.)*.087,1.-smoothstep(.046,.048,a));
        gl_FragColor=vec4(col,1.);
      }`
  }));sky.renderOrder=-1;sky.onBeforeRender=(_,s,c)=>{sky.position.copy(c.position);sky.updateMatrixWorld();};scene.add(sky);
}
