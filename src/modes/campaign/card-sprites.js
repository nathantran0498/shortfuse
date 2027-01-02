import * as T from 'three';

// Matches tools/outbreak/card_atlas.py. Atlas values are coverage, not sRGB.
export const tile={glow:0,streak:1,flame:2,vortex:3,heal:4,shield:5,crack:6,focus:7,
  arrow:8,impact:9,bolt:10,embers:11,rim:12,mesh:13,arc:14,orbit:15,coals:16,spiral:17,ripple:18,dust:19};

export function cardSprites(root){
  const capacity=768,geometry=new T.PlaneGeometry();
  const style=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4);
  geometry.setAttribute('style',style.setUsage(T.DynamicDrawUsage));
  const atlas=typeof document==='undefined'?null:new T.TextureLoader().load('./assets/textures/outbreak/card-fx.png');
  const material=new T.ShaderMaterial({
    uniforms:{atlas:{value:atlas}},transparent:true,depthWrite:false,toneMapped:false,
    side:T.DoubleSide,forceSinglePass:true,blending:T.CustomBlending,
    blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`
      attribute vec4 style;
      varying vec2 tex;
      varying vec4 tint;
      void main(){
        vec2 cell=vec2(mod(style.x,4.),4.-floor(style.x*.25));
        tint=vec4(instanceColor,style.y);
        vec3 p=position;
        // Taper the inner edge of adjoining floor quads into a continuous arc.
        p.x*=1.-style.w*(1.-uv.y);
        vec2 coord=uv;
        if(style.z<0.){
          // Project one continuous texture over the unoccluded sectors.
          vec2 offset=instanceMatrix[0].xz*p.x+instanceMatrix[1].xz*uv.y;
          float a=style.z+1.,c=cos(a),s=sin(a);
          coord=.5+.5*mat2(c,s,-s,c)*offset/length(instanceMatrix[1].xz);
        }
        tex=(cell+mix(vec2(.009),vec2(.991),coord))*vec2(.25,.2);
        vec4 v;
        if(style.z>0.){
          v=modelViewMatrix*instanceMatrix[3];
          v.xy+=mat2(instanceMatrix[0].xy,instanceMatrix[1].xy)*p.xy;
        }else v=modelViewMatrix*instanceMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      varying vec2 tex;
      varying vec4 tint;
      void main(){
        float mask=texture2D(atlas,tex).r;
        float power=min(1.,mask*tint.a);
        vec3 light=mix(tint.rgb,vec3(1.),.64*smoothstep(.74,1.,mask));
        gl_FragColor=vec4(light*power*1.19,power*.68);
      }`
  });
  const batch=new T.InstancedMesh(geometry,material,capacity);
  batch.name='Card cues';batch.frustumCulled=false;batch.visible=false;batch.count=0;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.setColorAt(0,new T.Color());batch.instanceColor.setUsage(T.DynamicDrawUsage);
  root.add(batch);
  const matrix=new T.Matrix4(),color=new T.Color();
  function emit(sprite,tint,power,face,taper=0){
    if(batch.count>=capacity||power<.006)return;
    const i=batch.count++;
    batch.setMatrixAt(i,matrix);
    batch.setColorAt(i,color.setHex(tint,T.LinearSRGBColorSpace));
    style.setXYZW(i,sprite,power,face,taper);
  }
  function sprite(type,x,y,z,w,h,tint,power,angle=0){
    const c=Math.cos(angle),s=Math.sin(angle);
    matrix.set(c*w,-s*h,0,x, s*w,c*h,0,y, 0,0,1,z, 0,0,0,1);
    emit(type,tint,power,1);
  }
  // Local +Y points along (nx,nz). X is tangent to a radial wave.
  function floor(type,x,y,z,nx,nz,w,h,tint,power,taper=0,spin=null){
    matrix.set(-nz*w,nx*h,0,x, 0,0,1,y, nx*w,nz*h,0,z, 0,0,0,1);
    emit(type,tint,power,spin===null?0:-1-spin,taper);
  }
  function finish(){
    batch.visible=batch.count>0;
    if(batch.visible)batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=style.needsUpdate=true;
  }
  return {batch,sprite,floor,finish};
}
