import * as T from '../../vendor/three.module.min.js';

// Project small copies of the pickup silhouette in a ring. Opaque geometry
// (including the item itself) masks the inside, so seams between parts stay
// dark and the effect respects walls. No extra scene pass or depth texture.
export function pickupOutline(mesh){
  const source=mesh.geometry,geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute('position',source.getAttribute('position'));
  geometry.setIndex(source.index);
  const offsets=[];
  // Outer falloff first, then a narrow, almost white edge.
  for(const [radius,alpha,count] of [[6,.035,12],[3.5,.12,10],[1.65,.97,10]]){
    for(let i=0;i<count;i++){
      const a=i*2*Math.PI/count;
      offsets.push(radius*Math.cos(a),radius*Math.sin(a),alpha);
    }
  }
  geometry.setAttribute('rim',new T.InstancedBufferAttribute(new Float32Array(offsets),3));
  geometry.instanceCount=offsets.length/3;
  const pixel=new T.Vector2(),viewport=new T.Vector4();
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.BackSide,
    uniforms:{pixel:{value:pixel},pulse:{value:1}},
    vertexShader:`
      attribute vec3 rim;
      uniform vec2 pixel;
      uniform float pulse;
      varying float alpha;
      void main(){
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        float scale=clamp(14./max(.1,p.w),.55,1.);
        float glow=step(.9,rim.z);
        p.xy+=rim.xy*pixel*p.w*scale*mix(pulse,1.,glow);
        // Bias behind shallow raised details so only the contour lights up.
        p.z-=projectionMatrix[3][2]*.04/(max(0.,p.w)+.04);
        alpha=rim.z;
        gl_Position=p;
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){
        vec3 c=mix(vec3(1.,.36,.015),vec3(1.,.89,.41),step(.9,alpha));
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`
  });
  const halo=new T.Mesh(geometry,material);
  halo.name='Pickup outline';
  halo.onBeforeRender=renderer=>{
    renderer.getCurrentViewport(viewport);
    const unit=2*renderer.getPixelRatio();
    pixel.set(unit/viewport.z,unit/viewport.w);
  };
  mesh.add(halo);
  return time=>{material.uniforms.pulse.value=1+.16*Math.sin(time*3.4);};
}
