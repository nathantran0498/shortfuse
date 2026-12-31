import * as T from '../../vendor/three.module.min.js';
import {texture} from './map-geometry.js';

// Back faces write opaque depth just like the walls. Glass only tints the
// surface in front of the specimen. No screen capture or second scene pass.
export function glazing(clock,liquid) {
  return new T.ShaderMaterial({
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clock},
    defines:liquid?{WATER:1}:{},
    transparent:true,depthWrite:false,fog:true,
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec3 point,eye,n;
      void main(){
        point=position;
        eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
        n=normal;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec3 point,eye,n;
      uniform float clock;
      float band(float x,float w,float soft){
        return 1.-smoothstep(w,w+soft,abs(x));
      }
      void main(){
        vec3 V=normalize(eye);
        vec3 N=normalize(n);
        float f=clamp(dot(N,V),0.,1.);
        float fresnel=.04+.96*pow(1.-f,5.);
        vec3 R=reflect(-V,N);
        // Box-projected reflections of the overhead strip lights. The
        // environment is fixed to the chamber, independent of camera yaw.
        vec2 p=point.xz+R.xz*(3.22-point.y)/max(.13,R.y);
        vec2 cell=mod(p+vec2(2.5,3.5),vec2(5.,7.))-vec2(2.5,3.5);
        float strip=band(abs(cell.x)-.24,.111,.065)*band(cell.y,1.56,.15);
        float haze=exp(-1.8*cell.x*cell.x-.26*cell.y*cell.y);
        float lamps=(strip+.34*haze)*smoothstep(.17,.8,R.y);
        float sheen=pow(max(0.,dot(R,normalize(vec3(-.62,.36,.58)))),34.);
        float frames=band(abs(R.x)-.71,.015,.016)*band(R.y,.32,.45);
        float reflected=clamp(.018+fresnel*.73+lamps*(.18+.77*fresnel)+sheen*.14+frames*.05,0.,.81);
        vec3 light=vec3(.57,.83,.94)+vec3(.3,.25,.18)*lamps;
        #ifdef WATER
          // A shallow meniscus and a long, cooler light path near the base.
          float a=atan(point.x,point.z);
          float h=point.y-2.337-.027*sin(a*6.+clock*1.12)-.014*cos(a*13.-clock*.81);
          float wet=1.-smoothstep(-.015,.006,h);
          float rim=band(h,.007,.025)+.37*band(h+.043,.003,.012);
          float depth=smoothstep(-2.8,2.28,point.y);
          float absorb=wet*(.063+.105*(1.-depth))*(1.-exp(-2.8*f));
          vec3 water=mix(vec3(.008,.24,.22),vec3(.32,.9,.33),depth);
          vec3 rgb=mix(water,light,reflected/(absorb+reflected));
          rgb+=vec3(.21,.51,.42)*pow(1.-f,3.);
          gl_FragColor=vec4(mix(rgb,vec3(.81,1.,.8),min(rim,1.)),clamp(reflected+absorb+rim*.65,0.,.95));
        #else
          gl_FragColor=vec4(light*vec3(.87,.71,1.),reflected);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}

// Tile the light shafts around the vessel without a vertical seam.
export function broth() {
  const map=texture(768,1024,(c,w,h)=>{
    const wash=c.createLinearGradient(0,0,0,h);
    for(const [t,col] of [[0,'#142e34'],[.186,'#608770'],[.195,'#dcffad'],[.24,'#90e666'],
      [.44,'#42cd8b'],[.63,'#10a288'],[.79,'#086166'],[1,'#092e42']]) wash.addColorStop(t,col);
    c.fillStyle=wash;c.fillRect(0,0,w,h);
    c.globalCompositeOperation='screen';
    for(let i=0;i<22;i++) {
      const x=w*(.5+.5*Math.sin(i*34.67)),size=18+26*(1+Math.cos(i*78.4));
      for(const pos of [x-w,x,x+w]) {
        c.save();c.translate(pos,195);c.transform(1,0,.18*Math.sin(i*3.78),1,0,0);
        const shaft=c.createLinearGradient(-size,0,size,0);
        shaft.addColorStop(0,'#caff8a00');shaft.addColorStop(.5,'#e4ffad38');shaft.addColorStop(1,'#caff8a00');
        c.fillStyle=shaft;c.fillRect(-size,0,2*size,640);c.restore();
      }
    }
    for(let i=0;i<330;i++) {
      const x=(i*.61803399%1)*w,y=220+640*(i*.392397%1),r=i%11?1.8:8;
      c.fillStyle=i%11?'#e8ffbb91':'#cbffb52b';
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
    }
    c.globalCompositeOperation='source-over';
    const fall=c.createLinearGradient(0,196,0,840);
    fall.addColorStop(0,'#042a3500');fall.addColorStop(.37,'#042a3530');fall.addColorStop(1,'#042a35a0');
    c.fillStyle=fall;c.fillRect(0,196,w,h-196);
  });
  map.repeat.x=3;
  return map;
}

// A single instanced draw. The centre transmits colour and the contour
// catches the lamp above the liquid, even on bubbles a few pixels across.
export function bubbleCloud(x,z) {
  const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 N;
      void main(){
        N=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 N;
      void main(){
        vec3 n=normalize(N);
        float rim=pow(1.-max(n.z,0.),1.4);
        float glint=pow(max(dot(n,normalize(vec3(-.4,.56,.5))),0.),12.);
        gl_FragColor=vec4(.62+glint,.98,.76+glint,.1+rim*.84+glint);
        #include <colorspace_fragment>
      }`
  }),128);
  bubbles.renderOrder=2;
  bubbles.position.set(x,0,z);
  bubbles.boundingSphere=new T.Sphere(new T.Vector3(0,3.6,0),4.16);
  bubbles.raycast=()=>{};
  const tr=new T.Matrix4();
  function rise(t) {
    for(let i=0;i<bubbles.count;i++) {
      const size=.012+.061*(.5+.5*Math.sin(i*2.531))**2;
      const progress=(i*.618+t*(.048+size*1.1))%1;
      const r=size*Math.min(1,progress*18,(1-progress)*32);
      const a=i%7*.898+.117*Math.sin(t*1.6+7*i)+.08*progress;
      const d=1.96+.89*Math.abs(Math.sin(i*7.32))+.064*Math.sin(2*t+i);
      tr.makeScale(r,r*(.92+.13*Math.cos(i+t*3)),r).setPosition(d*Math.sin(a),1.14+progress*4.99,d*Math.cos(a));
      bubbles.setMatrixAt(i,tr);
    }
    bubbles.instanceMatrix.needsUpdate=true;
  }
  return {bubbles,rise};
}

// The waterline at the glass and the outer vertices of the surface share
// frequencies. Distort the reflections of the concentric lamp rings below it.
export function waterSurface(clock,radius) {
  const shape=new T.RingGeometry(.001,radius,96,12).rotateX(-Math.PI/2);
  const mesh=new T.Mesh(shape,new T.ShaderMaterial({
    uniforms:{clock,radius:{value:radius}},
    side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock,radius;
      varying vec2 p;
      void main(){
        p=position.xz;
        float a=atan(p.x,p.y);
        float h=mix(.017*sin(7.*p.x+clock)*cos(6.*p.y+clock),
          .027*sin(6.*a+clock*1.12)+.014*cos(13.*a-clock*.81),length(p)/radius);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(0.,h,0.),1.);
      }`,
    fragmentShader:`
      uniform float clock,radius;
      varying vec2 p;
      void main(){
        float t=clock*.47;
        vec2 q=p+.154*vec2(sin(4.3*p.y+t),cos(3.8*p.x-t));
        q+=.034*vec2(sin(11.*q.y-2.*t),cos(14.*q.x+t));
        float r=length(q);
        float waves=sin(6.*q.x+t)+cos(7.*q.y-2.*t)+cos(9.*r+2.*t);
        float caustic=pow(max(0.,1.-abs(waves)*.55),6.);
        float ring=exp(-17.*abs(r-2.67))+.68*exp(-14.*abs(r-1.84));
        float rim=smoothstep(radius-.14,radius,length(p));
        float shine=ring+.48*caustic+rim;
        gl_FragColor=vec4(vec3(.18,.79,.32)+shine*vec3(.73,.3,.46),.34+.52*shine);
        #include <colorspace_fragment>
      }`
  }));
  mesh.raycast=()=>{};
  return mesh;
}
