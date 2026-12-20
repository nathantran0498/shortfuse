import * as T from './vendor/three.module.min.js';

// The depth of a particular pixel, not the actor's origin, decides how much
// smoke separates it from the eye. The weapon pass comes after this pass.
export const centreHeight=.45;
export const opaqueDepth=.46;
export function obscured(a,b,o) {
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  const length=Math.hypot(dx,dy,dz);
  if(!length) return false;
  const x=o.x-a.x,y=o.y+centreHeight-a.y,z=o.z-a.z;
  const mid=(x*dx+y*dy+z*dz)/length;
  const chord=mid*mid+o.radius*o.radius-x*x-y*y-z*z;
  if(chord<=0) return false;
  const half=Math.sqrt(chord);
  return Math.min(length,mid+half)-Math.max(0,mid-half)>=opaqueDepth;
}

export function createSmokePass(renderer) {
  if(!renderer.capabilities.isWebGL2 && !renderer.extensions.has('WEBGL_depth_texture')) return null;
  const size=new T.Vector2(),scene=new T.Scene(),screen=new T.Camera();
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),minFilter:T.NearestFilter,magFilter:T.NearestFilter
  });
  if(renderer.capabilities.isWebGL2) target.texture.colorSpace=T.SRGBColorSpace;
  // Two Bastions can have at most four concurrent clouds in a 3v3 round.
  const spheres=Array.from({length:4},()=>new T.Vector4());
  const uniforms={
    frameMap:{value:target.texture},depthMap:{value:target.depthTexture},
    invProj:{value:null},viewWorld:{value:null},count:{value:0},
    cloud:{value:spheres},times:{value:new Float32Array(4)}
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
      uniform vec4 cloud[4];
      uniform float times[4];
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
      void main(){
        vec3 rgb=texture2D(frameMap,st).rgb;
        float depth=texture2D(depthMap,st).r;
        vec4 eye=invProj*vec4(2.*st-1.,2.*depth-1.,1.);
        vec3 delta=mat3(viewWorld)*(eye.xyz/eye.w);
        float end=length(delta);
        vec3 dir=delta/end;
        float opacity=0.,nearest=end;
        vec3 haze=vec3(0.);
        for(int i=0;i<4;i++){
          if(i>=count) break;
          vec3 centre=cloud[i].xyz-viewWorld[3].xyz;
          float mid=dot(centre,dir),r=cloud[i].w;
          float h2=r*r-dot(centre,centre)+mid*mid;
          if(h2<=0.) continue;
          float halfLen=sqrt(h2);
          float entry=max(0.,mid-halfLen);
          float travel=min(end,mid+halfLen)-entry;
          if(travel<=0.) continue;
          float density=smoothstep(0.,${opaqueDepth},travel);
          opacity=max(opacity,density);
          if(entry>=nearest) continue;
          nearest=entry;
          vec3 local=((entry+min(.54,travel*.5))*dir-centre)/r;
          float t=times[i];
          vec3 p=local*4.-vec3(.09,.24,.05)*t;
          float a=noise(p),b=noise(p*2.4+a*1.4+.19*t);
          float l=.47*a+.26*b+.11*noise(p*6.+b)+.35*local.y;
          haze=mix(vec3(.029,.05,.084),vec3(.22,.29,.36),smoothstep(.25,.82,l));
          haze+=vec3(.14,.17,.2)*smoothstep(.71,.93,l);
          haze+=vec3(.07,.115,.13)*pow(1.-clamp(halfLen/r,0.,1.),3.);
        }
        gl_FragColor=vec4(mix(rgb,haze,opacity),1.);
        #include <colorspace_fragment>
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  quad.frustumCulled=false;scene.add(quad);
  return (world,camera,objects)=>{
    let n=0;
    for(const o of objects) if(o.kind==='smoke' && n<spheres.length) {
      spheres[n].set(o.x,o.y+centreHeight,o.z,o.radius);
      uniforms.times.value[n++]=o.age;
    }
    if(!n) {renderer.render(world,camera);return;}
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(world,camera);
    renderer.setRenderTarget(null);
    uniforms.count.value=n;
    uniforms.invProj.value=camera.projectionMatrixInverse;
    uniforms.viewWorld.value=camera.matrixWorld;
    renderer.render(scene,screen);
  };
}
