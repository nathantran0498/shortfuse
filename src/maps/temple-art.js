import * as T from '../../vendor/three.module.min.js';
import {batch as fittings} from './map-geometry.js';

const pi=Math.PI;
const white=new T.Color(0xffffff),gilt=new T.Color(0xffc76e),rim=new T.Color(0x71351f);
const trimColor=0xffdd90,brass=0xedb465;

// Batch by finish. Glazed roofs stop placement rays, unlike hanging
// leaves, gilded trim and plaques in front of solid stone.
export function ornaments(scene,batch,layers,parts,band) {
  const surface=(name,roughness,extra={})=>batch(scene,new T.MeshStandardMaterial({
    map:layers[name],roughness,vertexColors:true,side:T.DoubleSide,...extra
  }));
  const leaf=surface('ivy',.91,{alphaTest:.46});
  const pattern=surface('lotus',.62,{emissive:0x120c05});
  const roof=surface('tile',.54,{normalMap:layers['tile-n']});
  const wood=surface('lacquer',.67);
  const metal=fittings(scene,new T.MeshStandardMaterial({
    map:layers.bronze,vertexColors:true,roughness:.44,metalness:.22
  }),false,false);
  const bright=fittings(scene,new T.MeshPhongMaterial({
    vertexColors:true,shininess:38,specular:0x714620
  }),false,false);
  const cap=(x,y,z)=>bright.shape(parts.cap,0x456360,x,y,z,1,1,1);
  function fascia(x,y,z,w,d,h) {
    for(const s of [-1,1]) for(const cross of [false,true]) {
      const span=cross?d:w;
      if(span<.5) continue;
      const at=(u,v)=>cross?[x+s*w/2,y+v,z-s*u]:[x+s*u,y+v,z+s*d/2];
      pattern.quad(at(-span/2,0),at(span/2,0),at(span/2,h),at(-span/2,h),
                   white,Math.max(1,Math.round(span/(4*h))));
    }
  }

  // Four curved planes meet at the hips. Use continuous UVs from the
  // gold-edged soffit to the high ridge, including the upturned corners.
  function eaves(x,y,z,w,d,h,steps=10) {
    for(const s of [-1,1]) for(const side of [false,true]) {
      const span=side?d:w;
      function at(u,v,dy=0) {
        const a=side?s:s*u,b=side?-s*u:s;
        const rise=h*(.21*v+.79*v*v+.26*(1-v)**2*u**6);
        return [x+a*(w*.5-v*d*.39),y+rise+dy,z+b*d*(.5-v*.39)];
      }
      for(let j=0;j<steps;j++) {
        const u=j*2/steps-1,r=(j+1)*2/steps-1;
        const width=span/3.1;
        for(let k=0;k<3;k++) {
          const a=k/3,b=(k+1)/3;
          roof.patch(at(u,a),at(r,a),at(r,b),at(u,b),white,
            width*j/steps,a*d*.41,width*(j+1)/steps,b*d*.41);
        }
        for(const [dy,t,col] of [[0,.076,gilt],[-.076,.14,rim],[-.216,.04,gilt]])
          wood.quad(at(u,0,dy-t),at(r,0,dy-t),at(r,0,dy),at(u,0,dy),col);
        wood.tri(at(r,0,-.255),at(u,0,-.255),[x,y-.255,z],rim);
      }
      if(side)continue;
      for(const k of [-1,1]) {
        const [u,v,t]=at(k,0);
        band(u,v-.09,t,.145,.38,.145,brass,.16,6);
        for(let j=0;j<5;j++) {
          const a=j/5,b=(j+1)/5;
          wood.quad(at(k,a,-.03),at(k,b,-.03),at(k,b,.085),at(k,a,.085),gilt);
        }
      }
    }
    const rx=(w-.78*d)*.5,rz=d*.11;
    roof.quad([x-rx,y+h,z+rz],[x+rx,y+h,z+rz],[x+rx,y+h,z-rz],[x-rx,y+h,z-rz],white);
    band(x,y+h-.06,z,w-.72*d,.17,.20,brass);
  }

  function bell(x,y,z) {
    metal.shape(parts.bell,0xffffff,x,y,z,1,1,1);
    bright.shape(parts.bail,brass,x,y+3.27,z,1,1,1,0,0,pi/2);
    for(const [t,r] of [[.06,1.608],[.37,1.414],[.58,1.37],[2.16,1.19],[2.48,1.166],[2.68,1.08]])
      bright.shape(parts.lip,brass,x,y+t,z,r,.88,r);
    const point=(a,r,h)=>[x+r*Math.sin(a),y+h,z+r*Math.cos(a)];
    for(let j=0;j<48;j++) {
      const t=j*pi/24,u=(j+1)*pi/24;
      pattern.patch(point(t,1.43,.42),point(u,1.43,.42),point(u,1.371,.61),point(t,1.371,.61),
                    white,j/4,0,(j+1)/4,1);
      pattern.patch(point(t,1.205,2.22),point(u,1.205,2.22),point(u,1.189,2.5),point(t,1.189,2.5),
                    white,j/8,0,(j+1)/8,1);
      if(j%6===0) {
        bright.shape(parts.boss,trimColor,...point(t,1.243,1.36),1.75,1.34,1.75,t,0,pi/2);
        for(const s of [-1,1]) {
          const a=t+s*.377;
          wood.quad(point(a-.015,1.374,.62),point(a+.015,1.374,.62),
                    point(a+.015,1.201,2.17),point(a-.015,1.201,2.17),gilt);
        }
      }
      if(j%2===0)
        bright.shape(parts.boss,brass,...point(t,1.214,1.91),.46,.55,.46,t,0,pi/2);
    }
  }
  function nozzle(point,yaw) {
    metal.shape(parts.mouth,0xffffff,...point,1.35,1,1.2,yaw,0,pi/2);
    bright.shape(parts.boss,0x14282b,...point,1.92,.2,1.73,yaw,0,pi/2);
    bright.shape(parts.lip,brass,...point,.308,1.72,.286,yaw,0,pi/2);
  }
  function ivy(x,z,w,d,h,random) {
    for(const s of [-1,1]) for(const side of [false,true]) {
      const length=side?d:w;
      if(length<1.32)continue;
      const n=Math.ceil(length/3.8),size=length/n;
      for(let j=0;j<n;j++) {
        if(random()<.26)continue;
        const t=h+.15,drop=.54+random()*Math.min(1.28,h*.21),a=-length/2+j*size;
        const at=(u,y,v)=>side?[x+s*(w/2+v),y,z-s*u]:[x+s*u,y,z+s*(d/2+v)];
        leaf.quad(at(a,t-drop,.17),at(a+size,t-drop,.17),at(a+size,t,.14),at(a,t,.14),
                  new T.Color(0xf3e6b8).multiplyScalar(.84+random()*.48));
      }
    }
  }
  function finish() {
    for(const m of [leaf,pattern,roof,wood]) {
      const part=m.finish();
      if(m!==roof) part.raycast=()=>{};
      if(m===leaf) part.userData.unlit=true;
    }
    metal.finish();bright.finish();
  }
  return {cap,fascia,eaves,bell,nozzle,ivy,timber:wood.block,finish};
}
