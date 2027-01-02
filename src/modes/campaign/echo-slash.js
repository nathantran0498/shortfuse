import * as T from '../../../vendor/three.module.min.js';

// Coordinates in actor space. A single swept strip can be reused since the
// right and left contact windows never overlap, even during a cloaked attack.
export function createShadowknifeTrail(parent){
  const ribbon=new T.BufferGeometry(),N=24,positions=new Float32Array(N*6);
  const uv=new Float32Array(N*4),ix=[];
  for(let i=0;i<N;i++){
    uv.set([i/(N-1),0,i/(N-1),1],i*4);
    if(i<N-1){const a=2*i;ix.push(a,a+1,a+2,a+2,a+1,a+3);}
  }
  ribbon.setIndex(ix);
  ribbon.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
  ribbon.setAttribute('uv',new T.BufferAttribute(uv,2));
  const intensity={value:1};
  const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{energy:intensity},
    vertexShader:`varying vec2 p;
      void main(){
        p=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 p;
      uniform float energy;
      void main(){
        float x=p.x, y=p.y;
        float edge=1.-smoothstep(.008,.061,abs(y-.93));
        float inner=1.-smoothstep(.002,.016,abs(y-.69));
        float wave=pow(y,1.5)*(1.-smoothstep(.89,1.,y));
        float fade=smoothstep(0.,.56,x)*(.40+.6*x);
        vec3 c=mix(vec3(.14,.43,1.),vec3(.79,.97,1.),edge);
        gl_FragColor=vec4(c,energy*fade*(.74*wave+.69*edge+.27*inner*x));
      }`
  });
  const mesh=new T.Mesh(ribbon,material);
  mesh.frustumCulled=false;
  mesh.visible=false;
  parent.add(mesh);
  function sample(events,q,duration,cloaked=false){
    mesh.visible=false;
    const event=events?.find(x=>q>x.t-.062&&q<x.t+.146);
    if(!event)return;
    const {path}=event;
    const span=cloaked?.09:.123;
    for(let i=0;i<N;i++){
      const u=i/(N-1);
      const frame=(path.length-1)*T.MathUtils.clamp((q-span*(1-u))/duration,0,1);
      const j=Math.floor(frame),a=path[j],b=path[j+1]||a;
      for(let k=0;k<3;k++){
        const h=a[0][k]+(b[0][k]-a[0][k])*(frame-j);
        const end=a[1][k]+(b[1][k]-a[1][k])*(frame-j);
        positions[6*i+k]=end-(end-h)*(.12+.59*u);
        positions[6*i+3+k]=end+(end-h)*.035;
      }
    }
    intensity.value=Math.min(1,(q-event.t+.062)*23,(event.t+.146-q)*14);
    ribbon.attributes.position.needsUpdate=true;
    mesh.visible=true;
    return event.hand;
  }
  return {mesh,sample,dispose(){mesh.removeFromParent();material.dispose();ribbon.dispose();}};
}
