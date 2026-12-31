import * as T from '../../vendor/three.module.min.js';
import {GLTFLoader} from '../../vendor/GLTFLoader.js';

export async function templeMaterials() {
  const textures=new T.TextureLoader();
  async function load(loader,path) {
    const url='./assets/'+path+'?v=cloister2';
    try {return await loader.loadAsync(url);}
    catch {return loader.loadAsync(url+'&retry=1');}
  }
  const names=['ashlar','paving','tile','bronze','lacquer','lotus','ivy','ashlar-n','paving-n','tile-n'];
  const [kit,...maps]=await Promise.all([
    load(new GLTFLoader(),'models/TempleKit.glb'),
    ...names.map(name=>load(textures,'textures/temple/'+name+'.webp')),
    document.fonts.load('800 32px "Be Vietnam"').catch(()=>{})
  ]);
  const parts={};
  kit.scene.traverse(node=>{
    if(!node.isMesh) return;
    const g=node.geometry,p=g.attributes.position;
    const uv=new Float32Array(p.count*2);
    for(let i=0;i<p.count;i++) {
      uv[i*2]=(p.getX(i)+p.getZ(i))*.53;
      uv[i*2+1]=p.getY(i)*.53;
    }
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    parts[node.name]=g;
  });
  const layers={};
  names.forEach((name,i)=>{
    const t=maps[i];
    if(!name.endsWith('-n')) t.colorSpace=T.SRGBColorSpace;
    t.wrapS=T.RepeatWrapping;
    if(name!=='ivy' && name!=='lotus') t.wrapT=T.RepeatWrapping;
    t.anisotropy=4;
    layers[name]=t;
  });
  return {parts,layers};
}

export function templeLighting(sky,sun) {
  // Cool fill in the tunnel and a warm key from the mountain ridge.
  sky.color.setHex(0xffede5);sky.groundColor.setHex(0xb2c4d9);sky.intensity=1.96;
  sun.position.set(-32,32,39);
  sun.color.setHex(0xffc68e);sun.intensity=2.68;
}

export function sky(world) {
  const sky=new T.Mesh(new T.SphereGeometry(1,42,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 v;
      void main(){v=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`,
    fragmentShader:`
      varying vec3 v;
      float rand(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
      float noise(vec2 p){
        vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(rand(q),rand(q+vec2(1,0)),f.x),mix(rand(q+vec2(0,1)),rand(q+1.),f.x),f.y);
      }
      float fbm(vec2 p){
        float sum=0.,w=.52;
        for(int i=0;i<5;i++){sum+=w*noise(p);p=p*2.08+11.2;w*=.49;}
        return sum;
      }
      void main(){
        vec3 dir=normalize(v),sun=normalize(vec3(-.82,.49,1.));
        float h=max(0.,dir.y),d=length(dir-sun);
        vec3 c=mix(vec3(1.,.67,.38),vec3(.94,.45,.41),smoothstep(.035,.29,h));
        c=mix(c,vec3(.13,.24,.44),smoothstep(.22,.78,h));
        c+=vec3(.77,.52,.17)*exp(-d*4.);
        vec2 uv=dir.xz/(h+.095)*vec2(1.55,2.55);
        float cl=fbm(uv+fbm(uv*1.7));
        vec3 cloud=mix(vec3(1.,.56,.44),vec3(.20,.13,.26),smoothstep(.36,.79,cl));
        float alpha=smoothstep(.39,.62,cl)*smoothstep(.015,.15,h);
        c=mix(c,cloud+vec3(.44,.35,.13)*exp(-d*3.),alpha*.87);
        c+=vec3(1.7,1.55,.95)*(1.-smoothstep(.044,.046,d))*(1.-alpha*.68);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-1000;sky.frustumCulled=false;
  world.add(sky);
  world.fog=new T.FogExp2(0xe9b69f,.013);
}

// One water batch for all three fountains. The sheet UV follows flight
// time, so falling water accelerates while its horizontal speed stays steady.
export function springWater(clock) {
  return new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clock},
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec2 st;
      varying float pool;
      void main() {
        pool=color.g;
        st=uv;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      uniform float clock;
      varying vec2 st;
      varying float pool;
      float noise(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        vec4 n=fract(sin(dot(i,vec2(13.71,51.12))+vec4(0.,13.71,51.12,64.83))*4375.7);
        return mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y);
      }
      void main() {
        float t=clock;
        vec3 deep=vec3(.017,.155,.186),lit=vec3(.18,.67,.65),foam=vec3(.82,1.,.98);
        vec3 c;
        float opacity;
        if(pool>.5) {
          // Outer streams are 1.5 world units either side of the centre.
          vec2 q=(st-vec2(.5,.345))*vec2(5.4,1.46);
          vec2 local=q-vec2(1.5*clamp(floor(q.x/1.5+.5),-1.,1.),0.);
          float spray=noise(local*21.+vec2(0.,-t*4.));
          float r=length(local*vec2(.78,1.))+.028*spray;
          float ripple=pow(.5+.5*cos(35.*r-11.*t),5.)*exp(-2.3*r);
          float swell=noise(q*vec2(4.,13.)+t*.9);
          float white=1.-smoothstep(.06,.38+.09*spray,r);
          float edge=max(abs(st.x-.5)*2.,st.y);
          opacity=(1.-smoothstep(.82,1.02,edge+.07*swell))*.88;
          c=mix(deep,lit,.18+.38*swell);
          c=mix(c,foam,clamp(white*(.43+.7*spray)+ripple*.85,0.,1.));
        } else {
          float fall=st.y,run=fall-t*1.09;
          float u=st.x+.022*sin(19.*run+st.x*8.)*fall;
          float filaments=noise(vec2(u*53.,run*3.7));
          float wisps=noise(vec2(u*17.,run*6.));
          float flecks=noise(vec2(u*96.,run*71.));
          float edge=1.-smoothstep(.34,.50,abs(u-.5)+.055*wisps);
          float white=smoothstep(.82,.997,fall+.037*flecks);
          float shine=smoothstep(.66,.94,filaments*.63+wisps*.21+flecks*.26);
          c=mix(deep,lit,.27+.45*filaments+.14*wisps);
          c=mix(c,foam,clamp(.84*shine+white*.75+.19*wisps,0.,1.));
          opacity=edge*(.54+.32*filaments+.14*white);
        }
        gl_FragColor=vec4(c,opacity);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}
