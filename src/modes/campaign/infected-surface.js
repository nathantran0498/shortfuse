import * as T from 'three';
import {clip,disc} from './acid-footprint.js';

// World-space noise keeps the small foam cells anchored as the pool spreads.
export const noise=`
float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.103,.113,.137));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z);
}
float grain(vec2 p){
  vec2 b=floor(p),q=fract(p);q=q*q*(3.-2.*q);
  return mix(mix(hash(b),hash(b+vec2(1.,0.)),q.x),
    mix(hash(b+vec2(0.,1.)),hash(b+1.),q.x),q.y);
}
float band(float x,float w){return 1.-smoothstep(0.,w,abs(x));}
`;
const fragment=`
varying vec2 local;
uniform float time,progress,style,alpha,radius;
uniform vec3 tint;
${noise}
void main(){
  float r=length(local)/radius;
  float theta=atan(local.y,local.x);
  float edge=smoothstep(.974,.99,r);
  float ticks=step(.89,r)*step(.77,fract(theta*5.093));
  vec3 col=tint;
  float opacity=alpha;
  if(style<.5){
    // Wind-up: one expanding timing line inside the fixed reach.
    float wave=band(r-progress,.026);
    opacity*=.12+.1*progress+.78*wave+.76*edge+.54*ticks;
    col=mix(tint,vec3(1.,.86,.54),wave*progress*.72);
  }else if(style<2.5){
    float wet=style<1.5?1.:0.;
    vec2 p=local*2.35;
    float n=grain(p+time*.26)*.57+grain(p*2.3-time*.36)*.29+grain(p*6.)*.14;
    vec2 flow=p*1.46+vec2(n,.28*sin(time+theta*4.));
    vec2 cell=fract(flow)-.5;
    float seed=hash(floor(flow));
    float age=fract(time*(.32+.73*seed)+seed);
    float bead=length(cell-vec2(.12*sin(15.*seed),.1*cos(32.*seed)));
    float foam=band(bead-.24*age,.034)*smoothstep(.32,.9,seed)*(1.-age);
    float ripples=band(fract(3.7*r+n*.72-time*.86)-.5,.18);
    float front=mix(.86,.96,wet)*progress+mix(.37,.23,wet)*(n-.47)+.044*sin(theta*17.+n*7.);
    float fill=1.-smoothstep(front-.05,front,r);
    float drops=(1.-smoothstep(.045,.11,bead))*step(.71,seed)*smoothstep(.25,.84,progress);
    float lip=band(front-r,.057);
    float shine=band(n+.056*ripples-.62,.056);
    col=mix(vec3(.009,.044,.009),vec3(.24,.62,.012),smoothstep(.28,.72,n));
    col+=vec3(.58,.86,.072)*(lip*.8+.18*ripples+.27*shine);
    col+=vec3(.93,1.,.47)*(foam+shine*.16+wet*edge*.86);
    opacity*=max(max(fill*.93,drops),wet*max(edge,.63*ticks));
  }else{
    float n=grain(local*3.)*.64+grain(local*8.)*.36;
    float vein=theta*3.1831+(n-.5)*.73;
    float end=.29+.7*hash(vec2(floor(vein),1.));
    float fissure=band(fract(vein)-.5,.09)*(1.-smoothstep(end-.1,end,r));
    fissure+=band(fract(2.*vein+n*.64)-.5,.041)*band(r-.35,.32);
    float wake=band(r-progress,.1);
    float splinter=fissure*(1.-smoothstep(progress-.14,progress,r));
    float flash=band(r-progress+(n-.5)*.13,.055);
    col=mix(tint,vec3(1.,.96,.73),flash*.9);
    opacity*=max(max(splinter,.8*flash),wake*.5+edge*.45);
  }
  gl_FragColor=vec4(col,clamp(opacity,0.,1.));
  #include <colorspace_fragment>
}`;

const segments=144,up=new T.Vector3(0,1,0);
// Project the wall splatter onto the actual contact face, stopping at its
// sides and floor. The local plane can be tilted or on a rotated panel.
function stain(box,at,rotation,radius){
  let shape=disc(0,0,radius);
  if(box){
    const {min,max}=box.panel?.local||box,v=new T.Vector3();
    function local(p){
      v.set(p.x,0,p.z).applyQuaternion(rotation).add(at);
      return box.panel?v.applyMatrix4(box.panel.inverse):v;
    }
    for(const axis of ['x','y','z']){
      shape=clip(shape,p=>local(p)[axis]-min[axis]);
      if(!shape.length)return [];
      shape=clip(shape,p=>max[axis]-local(p)[axis]);
      if(!shape.length)return [];
    }
  }
  return [shape];
}

function geometry(size){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage));
  geo.setIndex(new T.BufferAttribute(new Uint16Array(size*3),1).setUsage(T.DynamicDrawUsage));
  return geo;
}
function surface(parent){
  const uniforms={tint:{value:new T.Color()},time:{value:0},style:{value:0},alpha:{value:0},radius:{value:1},progress:{value:0}};
  const mesh=new T.Mesh(geometry(192),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 local;
    void main(){local=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:fragment
  }));
  mesh.name='Infected footprint';mesh.frustumCulled=false;mesh.material.forceSinglePass=true;
  parent.add(mesh);
  let prev=null,boxes,x0,y0,z0,cached;
  const sample={x:0,z:0};
  function draw(game,token,at,radius,style,tint,time,progress,alpha,half=Math.PI,normal=null,pieces=null){
    mesh.visible=true;
    uniforms.tint.value.setHex(tint);uniforms.style.value=style;uniforms.time.value=time;
    uniforms.progress.value=progress;uniforms.alpha.value=alpha;uniforms.radius.value=radius;
    const {arena}=game;
    const y=at.y??arena.ground(at.x,at.z);
    if(prev===token&&cached===pieces&&boxes===arena.boxes&&x0===at.x&&y0===y&&z0===at.z)return;
    prev=token;cached=pieces;boxes=arena.boxes;x0=at.x;y0=y;z0=at.z;
    mesh.position.set(at.x,y,at.z).addScaledVector(normal||up,normal?.012:.029);
    mesh.quaternion.setFromUnitVectors(up,normal||up);
    const parts=normal?stain(token.box,at,mesh.quaternion,radius):pieces;
    const size=parts?parts.reduce((n,part)=>n+part.length,0):segments+2;
    if(size>mesh.geometry.attributes.position.count){
      mesh.geometry.dispose();
      mesh.geometry=geometry(size*2);
    }
    const geo=mesh.geometry,vertices=geo.attributes.position,index=geo.index;
    let used=0,count=0;
    function fan(first){
      for(let i=first+2;i<used;i++){
        index.setX(count++,first);index.setX(count++,i-1);index.setX(count++,i);
      }
    }
    if(parts){
      // Each piece is convex; a single fan around the impact would bridge
      // the missing corners and put liquid back inside the obstacle.
      const ox=normal?0:at.x,oz=normal?0:at.z;
      for(const part of parts){
        const first=used;
        for(const p of part)vertices.setXYZ(used++,p.x-ox,0,p.z-oz);
        fan(first);
      }
    }else{
      // Shock waves and directed attacks still require line of sight.
      vertices.setXYZ(used++,0,0,0);
      for(let i=0;i<=segments;i++){
        const angle=(at.yaw||0)+half*(i*2/segments-1),dx=Math.sin(angle),dz=Math.cos(angle);
        let lo=0,hi=radius;
        for(let j=0;j<9;j++){
          const r=j?(lo+hi)*.5:hi;
          sample.x=at.x+dx*r;sample.z=at.z+dz*r;
          if(arena.open(at,sample)){lo=r;if(!j)break;}else hi=r;
        }
        vertices.setXYZ(used++,dx*lo,0,dz*lo);
      }
      fan(0);
    }
    geo.setDrawRange(0,count);
    vertices.needsUpdate=index.needsUpdate=true;
  }
  return {mesh,draw,hide(){mesh.visible=false;prev=boxes=cached=null;}};
}

export function surfaces(parent,game){
  const fields=[];
  let count=0;
  return {
    draw(...args){
      if(!fields[count])fields.push(surface(parent));
      fields[count++].draw(game,...args);
    },
    finish(){
      for(let i=count;i<fields.length;i++)if(fields[i].mesh.visible)fields[i].hide();
      count=0;
    }
  };
}
