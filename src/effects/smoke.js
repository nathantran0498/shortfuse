import {outlineShader} from './enemy-outline.js';
import * as T from '../../vendor/three.module.min.js';

// A hollow shell blocks the first crossing between the eye and each pixel.
// Inside the cloud, that crossing is the far wall of the sphere.
export const smokeRadius=2.75;
export const centreHeight=.45;
export const smokeDuration=16;
export const smokeWarningAt=smokeDuration-2;
export const perfumeDelay=.45,perfumeDuration=smokeDuration;
const fadeDuration=.35;
export function smokeOpacity(age=0,duration=smokeDuration) {
  if(age<=duration-fadeDuration) return 1;
  return Math.max(0,(duration-age)/fadeDuration);
}

export function obscured(a,b,o) {
  // Bots and squad spotting recover sight when the cloud is half transparent.
  if(smokeOpacity(o.age,o.duration)<=.5+1e-8) return false;
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  const length=Math.hypot(dx,dy,dz);
  if(!length) return false;
  const x=o.x-a.x,y=o.y+(o.sand?0:centreHeight)-a.y,z=o.z-a.z;
  const mid=(x*dx+y*dy+z*dz)/length;
  const chord=mid*mid+o.radius*o.radius-x*x-y*y-z*z;
  if(chord<=0) return false;
  const half=Math.sqrt(chord);
  const surface=mid-half>0 ? mid-half : mid+half;
  return surface>=0 && surface<length;
}

// Apply after the agent's own palette, before opacity and depth compositing.
export const hostileRim=`
  vec3 smokeRim(vec3 base,float rim,float age,float hostile){
    float light=.94+.06*sin(3.2*age);
    float strength=hostile*light*(.035+.38*sqrt(clamp(rim,0.,1.)));
    return base*(1.-strength*vec3(0.,.78,.63))+vec3(1.,.023,.038)*strength;
  }
`;

// Shared linear-space blush palette for the diffuser and Wild Mist.
// A red wash stays visible even from the centre, where there is no rim.
export const roseMist=`
  vec3 blush(float value){
    return mix(vec3(.79,.306,.455),vec3(1.,.73,.845),clamp(value,0.,1.));
  }
  vec3 roseRim(vec3 rgb,float rim,float age,float hostile){
    float red=hostile*(.28+.28*sqrt(clamp(rim,0.,1.)))*(.96+.04*sin(age*3.2));
    return mix(rgb,vec3(1.,.014,.038),red);
  }
`;

// Both render paths use the same rising wave and accelerated wisps.
export const smokeShading=`
  ${hostileRim}
  ${roseMist}
  float hash(vec3 a){
    a=fract(a*.1031);a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    vec3 x=vec3(1,0,0),y=x.zxy,z=x.yzx;
    return mix(mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
      mix(mix(hash(i+z),hash(i+x+z),f.x),mix(hash(i+y+z),hash(i+x+y+z),f.x),f.y),f.z);
  }
  vec3 smokeColor(vec3 local,float age,float rim){
    float elapsed=max(0.,age-${smokeWarningAt.toFixed(1)});
    float lift=elapsed*elapsed;
    vec3 p=local*4.-vec3(.09,.24,.05)*age;
    p.y-=lift*(.65+.28*local.x);
    float a=noise(p),b=noise(p*2.4+a*1.4+.19*age);
    float l=.47*a+.26*b+.11*noise(p*6.+b)+.35*local.y;
    vec3 rgb=mix(vec3(.029,.05,.084),vec3(.22,.29,.36),smoothstep(.25,.82,l));
    rgb+=vec3(.14,.17,.2)*smoothstep(.71,.93,l);
    rgb+=vec3(.07,.115,.13)*rim;
    if(elapsed>0.){
      float front=local.y+.32*(a-.5)+.14*(b-.5);
      float wave=1.-smoothstep(.025,.22,abs(front+.48-2.35*elapsed));
      float pulse=smoothstep(0.,.11,elapsed)*(1.-smoothstep(.24,.79,elapsed));
      rgb+=vec3(.17,.39,.46)*pulse*(wave+.58*rim+.42*b);
    }
    return rgb;
  }
  vec3 roseColor(vec3 rgb,vec3 local,float age,float rim){
    vec3 rose=blush((rgb.b-.08)*2.25);
    float start=${(smokeDuration-perfumeDuration).toFixed(1)};
    float bloom=1.-smoothstep(start,start+.46,age);
    float lift=smoothstep(${smokeWarningAt.toFixed(1)},${(smokeDuration-fadeDuration).toFixed(2)},age);
    if(bloom+lift>0.){
      float twist=local.y*4.-age*(2.+lift);
      vec2 curl=mat2(cos(twist),-sin(twist),sin(twist),cos(twist))*local.xz;
      float mist=noise(vec3(curl*4.,local.y*5.-age*2.));
      float silk=pow(.5+.5*cos(local.y*16.+mist*9.-age*6.),5.);
      rose+=vec3(.42,.14,.17)*(bloom+lift)*(.26*rim+silk*mist);
    }
    return rose;
  }
  vec3 coldColor(vec3 local,float age,float rim,float hostile){
    // Advect the mist and foam around the same gently tilted vortex.
    float lift=max(0.,age-${smokeWarningAt.toFixed(1)});
    vec3 p=local;
    p.yz=mat2(.96,-.28,.28,.96)*p.yz;
    float spin=2.6*p.y-.44*age;
    p.xz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*p.xz;
    float tide=age*.17+lift*lift;
    vec3 flow=p*vec3(2.7,4.6,2.7)-vec3(0.,tide,0.);
    float swell=noise(flow),eddy=noise(flow*2.2+1.3*swell+.09*age);
    float depth=smoothstep(.12,.98,.56*swell+.28*eddy+.24*local.y+.1);
    vec3 jade=mix(vec3(.003,.065,.084),vec3(.018,.57,.44),depth);
    float radius=length(p.xz);
    float theta=atan(p.z,p.x+.00001);
    float wave=3.*theta+25.*p.y+2.3*swell+1.1*eddy-tide;
    float curl=.5+.5*cos(wave);
    float foam=pow(curl,9.)+.45*pow(.5+.5*cos(wave+1.1+.6*eddy),28.);
    float strands=smoothstep(.02,.25,radius)*(.16+.84*eddy);
    jade+=vec3(.32,.54,.46)*strands*(foam+.22*curl);
    jade+=vec3(.11,.32,.29)*rim;
    jade=mix(jade,vec3(1.,.05,.085),hostile*(.34*rim+.12*foam*strands));
    float crest=1.-smoothstep(.03,.21,abs(local.y+.29*swell+.37-2.35*lift));
    return jade+vec3(.2,.52,.41)*crest*smoothstep(0.,.11,lift);
  }
  vec3 sandColor(vec3 rgb){
    return mix(vec3(.15,.046,.017),vec3(1.,.69,.28),clamp(rgb.g*2.3,0.,1.));
  }
`;

export function createSmokePass(renderer) {
  if(!renderer.capabilities.isWebGL2 && !renderer.extensions.has('WEBGL_depth_texture')) return null;
  const size=new T.Vector2(),scene=new T.Scene(),screen=new T.Camera();
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),minFilter:T.NearestFilter,magFilter:T.NearestFilter
  });
  if(renderer.capabilities.isWebGL2) target.texture.colorSpace=T.SRGBColorSpace;
  // Three controllers plus perfume on both sides.
  const spheres=Array.from({length:14},()=>new T.Vector4());
  const uniforms={
    outlines:{value:false},pixel:{value:new T.Vector2()},
    frameMap:{value:target.texture},depthMap:{value:target.depthTexture},
    invProj:{value:null},viewWorld:{value:null},count:{value:0},
    cloud:{value:spheres},limit:{value:0},coldSight:{value:false},timing:{value:new Float32Array(56)}
  };
  const mat=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      void main(){ st=uv;gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader:`
      varying vec2 st;
      uniform sampler2D frameMap,depthMap;
      uniform mat4 invProj,viewWorld;
      uniform int count;
      uniform vec4 cloud[14];
      uniform vec4 timing[14];
      uniform float limit;
      uniform bool coldSight;
      ${smokeShading}
      ${outlineShader}
      void main(){
        vec3 rgb=markEdge(texture2D(frameMap,st));
        float depth=texture2D(depthMap,st).r;
        vec4 eye=invProj*vec4(2.*st-1.,2.*depth-1.,1.);
        vec3 delta=mat3(viewWorld)*(eye.xyz/eye.w);
        float end=length(delta);
        vec3 dir=delta/end;
        float opacity=0.,nearest=end;
        vec3 haze=vec3(0.);
        for(int i=0;i<14;i++){
          if(i>=count) break;
          vec3 centre=cloud[i].xyz-viewWorld[3].xyz;
          float mid=dot(centre,dir),r=cloud[i].w;
          float h2=r*r-dot(centre,centre)+mid*mid;
          if(h2<=0.) continue;
          float halfLen=sqrt(h2);
          float surface=mid-halfLen>0. ? mid-halfLen : mid+halfLen;
          if(surface<0. || surface>=end) continue;
          float density=timing[i].y;
          if(surface>=nearest && opacity>=1.) continue;
          vec3 local=(surface*dir-centre)/r;
          float rim=pow(1.-clamp(halfLen/r,0.,1.),3.);
          vec3 tint=timing[i].z>1.?coldColor(local,timing[i].x,rim,timing[i].w):smokeColor(local,timing[i].x,rim);
          if(timing[i].z==1.) tint=sandColor(tint);
          if(timing[i].z<0.) {
            tint=roseRim(roseColor(tint,local,timing[i].x,rim),rim,timing[i].x,timing[i].w);
          } else tint=smokeRim(tint,rim,timing[i].x,timing[i].w);
          // An expiring cloud cannot clear another smoke in the same sightline.
          if(surface<nearest){
            haze=mix(haze,tint,opacity>0.?density/max(opacity,density):1.);
            nearest=surface;
          } else if(density>opacity){
            haze=mix(tint,haze,opacity/density);
          }
          opacity=max(opacity,density);
        }
        rgb=mix(rgb,haze,opacity);
        if(limit>0.) {
          float veil=smoothstep(.58*limit,limit,end);
          vec3 fog=vec3(.26,.102,.036)+.04*dir.y;
          if(coldSight){
            float mist=noise(dir*6.)+.33*noise(dir*13.);
            fog=mix(vec3(.019,.062,.105),vec3(.086,.26,.29),mist*.69+.27*dir.y);
          }
          rgb=mix(rgb,fog,veil);
        }
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  quad.frustumCulled=false;scene.add(quad);
  const pass=(world,camera,objects,limit=0,outlines=false,team,coldSight=false,preview=false)=>{
    let n=0;
    for(const o of objects) if(o.kind==='smoke' && n<spheres.length) {
      spheres[n].set(o.x,o.y+(o.sand?0:centreHeight),o.z,o.radius);
      uniforms.timing.value[4*n]=o.age+(smokeDuration-(o.duration??smokeDuration));
      uniforms.timing.value[4*n+2]=o.cold?2:o.perfume?-1:Number(!!o.sand);
      uniforms.timing.value[4*n+1]=smokeOpacity(o.age,o.duration);
      uniforms.timing.value[4*n+3]=Number(team!=null && o.owner?.team!==team);
      n++;
    }
    uniforms.limit.value=limit;
    uniforms.coldSight.value=coldSight;
    if(!n && !limit && !outlines && !preview) {renderer.render(world,camera);return;}
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    if(preview){
      target.scissor.set(0,0,1,1);
      target.scissorTest=true;
    }
    uniforms.outlines.value=outlines;
    uniforms.pixel.value.set(1/size.x,1/size.y);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(world,camera);
    renderer.setRenderTarget(null);
    uniforms.count.value=n;
    uniforms.invProj.value=camera.projectionMatrixInverse;
    uniforms.viewWorld.value=camera.matrixWorld;
    renderer.render(scene,screen);
    return target.depthTexture;
  };
  // Exercise the composite and its full-size depth attachment without
  // shading a full screen. Offscreen targets have their own scissor state.
  pass.preview=(world,camera,outlines)=>{
    try {
      return pass(world,camera,[],0,outlines,null,false,true);
    } finally {
      target.scissorTest=false;
      target.scissor.copy(target.viewport);
      renderer.setRenderTarget(null);
    }
  };
  pass.prepare=async(world,camera)=>{
    const previous=renderer.getRenderTarget();
    const composite=renderer.compileAsync(scene,screen);
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    let shaders;
    try {
      // compileAsync submits shader work synchronously. Never leave this
      // target bound while awaiting the GPU or loading the next map.
      renderer.setRenderTarget(target);
      shaders=renderer.compileAsync(world,camera);
    } finally {
      renderer.setRenderTarget(previous);
    }
    await Promise.all([composite,shaders]);
    // Only a single pixel is needed to exercise the depth path.
    target.scissor.set(0,0,1,1);
    target.scissorTest=true;
    try {
      renderer.setRenderTarget(target);
      renderer.render(world,camera);
    } finally {
      target.scissorTest=false;
      target.scissor.copy(target.viewport);
      renderer.setRenderTarget(previous);
    }
  };
  return pass;
}
