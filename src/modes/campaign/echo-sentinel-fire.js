// The same noise, plume and ejected pieces drive the offline studio and the movie.
import * as T from '../../../vendor/three.module.min.js';
import {shards} from './echo-sentinel-shards.js';

export const plumeGLSL = `
uniform sampler2D field;
uniform float age, phase, intensity, blast;
float n(vec2 v){return texture2D(field,v/128.).r;}
float cloud(vec2 v){
  return .55*n(v)+.26*n(v*2.12+7.)+.13*n(v*4.42+13.)+.06*n(v*9.12);
}
vec4 plume(vec2 uv){
  vec2 p=vec2(uv.x-.5,uv.y-.13)*vec2(2.7,3.65);
  float h=max(0.,p.y);
  float t=age+phase*7.13;
  vec2 wind=vec2(.124*h*h+.12*h*sin(t*2.+h*4.),0.);
  vec2 v=(p-wind)*vec2(2.65,2.15)+vec2(phase*20.,-t*2.55);
  vec2 warp=vec2(cloud(v*.81),cloud(v*.74+3.8))-.5;
  float soot=cloud(v+warp*2.1);
  float edge=abs(p.x-wind.x+.58*warp.x*h)/(.195+.32*h);
  float ash=(soot-.38)*1.95+.53-edge*edge*.82;
  float smoke=smoothstep(.08,.79,ash)*smoothstep(.12,.84,h)*(1.-smoothstep(1.04,3.12,h))*.91;
  smoke*=1.-smoothstep(age*1.24,age*1.24+.47,h);
  float front=1.-smoothstep(.88,1.31,abs(p.x));
  vec3 gas=mix(vec3(.062,.059,.073),vec3(.34,.34,.37),smoothstep(.11,.93,soot));
  gas+=vec3(.26,.068,.013)*exp(-h*1.73);
  vec2 f=p*vec2(4.3,2.65)+vec2(phase*39.,-t*4.94);
  float a=cloud(f+warp*2.26);
  float x=p.x+.42*warp.x*(h+.18)+.041*sin(10.*p.y-6.*t);
  float tongue=.83-abs(x)/(.47-.21*min(1.,h))-.77*h+1.45*(a-.49);
  float fire=smoothstep(-.13,.12,tongue)*smoothstep(-.24,.03,p.y)*(1.-smoothstep(.97,1.45,p.y));
  vec3 flame=mix(vec3(.97,.127,.018),vec3(1.,.55,.035),smoothstep(.04,.39,tongue));
  flame=mix(flame,vec3(1.,.975,.65),smoothstep(.34,.77,tongue));
  float flicker=.88+.12*sin(28.*t+soot*9.);
  float halo=exp(-3.8*length(vec2(p.x*1.42,p.y-.23)))*flicker*.9;
  float boom=blast*max(0.,1.-length(p*vec2(1.,.83)+warp*.6)*1.1);
  vec3 col=mix(gas,vec3(1.,.31,.024),min(1.,halo*2.3));
  col=mix(col,flame,fire)+vec3(1.,.84,.31)*boom*2.5;
  float opacity=max(max(smoke,fire),max(halo,boom*2.));
  return vec4(col,clamp(opacity,0.,1.)*intensity*front*smoothstep(0.,.09,uv.y));
}`;

const vec=()=>new T.Vector3();
const clamp=x=>Math.max(0,Math.min(1,x));
function random(seed){
  return ()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
}
export function combustionField(){
  const rng=random(71245);
  return Uint8Array.from({length:128*128},()=>rng()*256);
}
const devices=['Pod_L','Pod_R','Lens_L','Lens_R','Mantlet','Turret'];
export const damagePoint=(node,mount)=>{
  const p=vec();
  if(mount.startsWith('Pod')) p.set(0,.37,.69);
  else if(mount==='Mantlet')p.set(0,.34,.57);
  else if(mount==='Turret')p.set(0,1.46,.15);
  else p.set(0,.04,.01);
  return node.localToWorld(p);
};
export function createWreckage(holder,model,config={}) {
  const mounts=config.mounts||devices;
  const point=config.point||damagePoint;
  const scales=config.scales||[.93,.93,.564,.564,1.065,1.66];
  const field=new T.DataTexture(combustionField(),128,128,T.RedFormat);
  field.wrapS=field.wrapT=T.RepeatWrapping;
  field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true;
  const quad=new T.PlaneGeometry(1,1);
  const fires=mounts.map((mount,i)=>{
    const uniforms={field:{value:field},age:{value:0},phase:{value:i+1},intensity:{value:1},blast:{value:0}};
    const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,toneMapped:false,
      vertexShader:`varying vec2 tc;void main(){
        tc=uv; vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=(uv-vec2(.5,.13))*vec2(2.7,3.65)*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*center;
      }`,
      fragmentShader:'varying vec2 tc;'+plumeGLSL+'\nvoid main(){gl_FragColor=plume(tc);}'});
    const plume=new T.Mesh(quad,mat);plume.frustumCulled=false;
    plume.name='Burn_'+mount;plume.visible=false;holder.add(plume);
    return plume;
  });
  const temp=new T.Object3D(),color=new T.Color();
  const pools=Object.entries(shards).map(([id,[verts,indices]])=>{
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();
    const pool=new T.InstancedMesh(geo,new T.MeshStandardMaterial({metalness:.47,roughness:.46}),96);
    pool.name='Splinters_'+id;pool.count=0;pool.frustumCulled=false;pool.instanceMatrix.setUsage(T.DynamicDrawUsage);
    holder.add(pool);return pool;
  });
  const embers=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({toneMapped:false}),256);
  embers.count=0;embers.frustumCulled=false;embers.name='HotMetal';holder.add(embers);
  function stamp(pool,hex){
    temp.updateMatrix();pool.setMatrixAt(pool.count,temp.matrix);
    pool.setColorAt(pool.count++,color.setHex(hex));
  }
  function shatter(cue,t,size,id) {
    if(t>2.2)return;
    const rng=random(3992+id*2207),sign=cue.mount.endsWith('L')?1:-1;
    const spread=Math.sqrt(size);
    for(let i=0;i<(id===mounts.length-1?34:17);i++){
      const idx=(i+id)%3;
      const radius=(.071+.224*rng())*spread*(id<2?1:.84);
      const a=(rng()-.5)*2.95, power=(2.4+4.7*rng())*spread;
      const vx=(Math.sin(a)*.88+sign*(id<4?.41:0))*power;
      const vy=(.65+rng()*4.7)*spread;
      const vz=(.31+Math.cos(a)*.89)*power;
      const life=1.49+.71*rng();
      const spin=8+23*rng();
      const shade=[0xe1d5ba,0x31519f,0x202633,0x536077,0xff6a1c,0x171b28,0xc43220][i%7];
      if(t>=life)continue;
      const y0=cue.p.y,ground=.045;
      const land=(vy+Math.sqrt(vy*vy+19.62*Math.max(y0-ground,0)))/9.81;
      const b=Math.max(0,t-land),dist=Math.min(t,land)+.035+.18*Math.min(.38,b);
      temp.position.copy(cue.p);
      temp.position.x+=vx*dist;temp.position.z+=vz*dist;
      temp.position.y=t<land?y0+t*(vy-4.905*t):ground+Math.max(0,b*(1.63-4.905*b));
      const spinT=Math.min(t,land+.32);
      temp.rotation.set((1-clamp(b*4))*spinT*spin,spinT*spin*.76,.5*spinT*spin);
      temp.scale.setScalar(radius*clamp((life-t)*3.5));stamp(pools[idx],shade);
    }
  }
  function draw(cue,t){
    const id=mounts.indexOf(cue.mount);
    if(id<0||t<0)return;
    const final=id===mounts.length-1;
    const node=model.getObjectByName(cue.mount);
    const p=point(node,cue.mount);
    const size=scales[id];
    shatter(cue,t,size,id);
    const fire=fires[id],u=fire.material.uniforms;
    fire.visible=!final||t<1.37;
    fire.position.copy(p);fire.scale.setScalar(size*(1+.025*Math.sin(11*t+id)));
    u.age.value=t;u.intensity.value=final?clamp((1.37-t)*1.17):1;
    u.blast.value=clamp(1-t/.38);
    // Reconstruct live cinders by birth time, even after reverse scrubbing.
    if(!final){
      for(let i=0;i<18;i++){
        const q=t*1.1+i/18,f=q%1;
        if(t*1.1<f)continue;
        const r=id*1.17+i*11.52+Math.floor(q)*3.9;
        temp.position.copy(p);
        temp.position.x+=size*(Math.sin(r)*(.11+.39*f)+.092*f);
        temp.position.z+=size*Math.cos(3*r)*(.12+.28*f);
        temp.position.y+=size*(.08+f*(1.31+.51*Math.sin(r*8)));
        temp.rotation.set(.22*Math.cos(r),0,-.25*Math.sin(r));
        temp.scale.set(.012,.045,.012).multiplyScalar(.93*Math.sin(Math.PI*f)*Math.sqrt(size));
        stamp(embers,i%3?0xff7a17:0xffdf74);
      }
    }
  }
  const meshes=[...pools,embers];
  function begin(){
    for(const m of meshes)m.count=0;
    for(const f of fires)f.visible=false;
  }
  function end(){
    for(const m of meshes)if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;}
  }
  return {begin,draw,end,dispose(){field.dispose();quad.dispose();}};
}
