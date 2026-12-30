import * as T from '../../vendor/three.module.min.js';

// Clip seconds. The rifle is ready to shoot at the LeftReload lock.
const draw=[.28,.78],reload=[.29,2.216],inspect=[.18,4.38];

const vertexShader=`
  attribute vec4 strip;
  uniform float clock;
  varying vec4 path;

  // Distance along the ACR, from the butt plate to the suppressor.
  // Hug the stock, flare over the handguard, taper around the barrel.
  vec3 rail(float u,float side){
    float receiver=smoothstep(.185,.25,u);
    float guard=smoothstep(.44,.54,u)-smoothstep(.665,.748,u);
    float barrel=smoothstep(.67,.76,u);
    float can=smoothstep(.765,.84,u);
    float width=.031+.009*receiver+.015*guard-.018*barrel+.011*can;
    float y=.102+.015*receiver+.008*guard-.011*barrel;
    float wave=12.5*u-6.6*clock+side;
    float swell=.008+.012*guard;
    return vec3(side*(width+.004*cos(wave)),y+swell*sin(wave)+.004*sin(2.3*wave),.303-1.019*u);
  }
  void main(){
    float side=strip.z,seed=strip.w;
    bool ember=seed>0.;
    float u=ember?fract(seed*2.391+clock*(.73+.54*fract(seed*.431))):strip.x;
    vec3 pos=rail(u,side);
    vec3 p=(modelViewMatrix*vec4(pos,1.)).xyz;
    vec3 dir=mat3(modelViewMatrix)*(rail(u+.002,side)-pos);
    vec2 tangent=normalize(p.xy*dir.z-dir.xy*p.z+vec2(.0000001));
    vec2 normal=vec2(-tangent.y,tangent.x);
    float pulse=sin(21.*u-14.*clock+side);
    if(ember){
      float spread=sin(seed*8.51);
      float arc=sin(3.14159*u);
      float offset=spread*(.018+.025*arc)+.006*cos(19.*u+seed);
      p.xy+=normal*offset;
      p.xy+=tangent*strip.x*(.004+.012*fract(seed*7.37))+normal*strip.y*.0023;
    }else{
      p.xy+=normal*strip.y*(.019+.005*pulse+.003*sin(57.*u-18.*clock));
    }
    path=vec4(u,strip.y,side,ember?strip.x:2.);
    gl_Position=projectionMatrix*vec4(p,1.);
  }
`;

const fragmentShader=`
  uniform float clock;
  uniform vec2 bounds;
  varying vec4 path;
  void main(){
    float u=path.x,y=path.y,side=path.z;
    float mask=smoothstep(bounds.x,bounds.x+.12,u)*(1.-smoothstep(bounds.y-.12,bounds.y,u));
    mask*=smoothstep(0.,.058,u)*(1.-smoothstep(.94,1.,u));
    float phase=21.*u-14.*clock+side;
    float flash=.5+.5*cos(phase+.55*sin(phase*2.));
    vec3 red=vec3(1.,.038,.009),gold=vec3(1.,.68,.07);
    vec3 light;
    float alpha;
    if(path.w<1.5){
      float spark=max(0.,1.-length(vec2(path.w,y)));
      light=mix(red,gold,flash)*spark*(.82+.58*flash);
      alpha=spark*.86;
    }else{
      // Unbroken lacquer-red sweep, with two narrower threads of gold
      // crossing in the direction of travel. Only the highlights pulse.
      float line=.24*sin(phase*1.48);
      float core=exp(-95.*(y-line)*(y-line));
      float edge=exp(-118.*pow(abs(y+.51*sin(phase*.74)),2.));
      float band=exp(-6.*y*y);
      float glow=exp(-3.*y*y)*(1.-smoothstep(.65,1.,abs(y)));
      float gleam=core*(.64+.51*flash)+edge*(.22+.53*flash);
      light=red*(.55*band+.26*glow)+gold*gleam+vec3(.19,.34,.36)*core*flash;
      alpha=min(1.,.66*band+.47*core+.24*edge);
    }
    gl_FragColor=vec4(light,alpha)*mask;
  }
`;

export function firecrackerBand(body) {
  const strips=[],indices=[];
  // A pair of continuous ribbons and small trailing embers in one draw.
  function ribbon(side,steps,seed) {
    for(let i=0;i<=steps;i++) {
      const n=strips.length/4,u=seed?2*i-1:i/steps;
      strips.push(u,-1,side,seed,u,1,side,seed);
      if(i) indices.push(n-2,n-1,n,n,n-1,n+1);
    }
  }
  for(const side of [-1,1]) {
    ribbon(side,128,0);
    for(let i=1;i<=24;i++) ribbon(side,1,side<0?i:i+24);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(strips.length/4*3),3));
  geometry.setAttribute('strip',new T.Float32BufferAttribute(strips,4));
  geometry.setIndex(indices);
  const clock={value:0},bounds={value:new T.Vector2()};
  const material=new T.ShaderMaterial({uniforms:{clock,bounds},vertexShader,fragmentShader,
    transparent:true,premultipliedAlpha:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  material.forceSinglePass=true;
  const band=new T.Mesh(geometry,material);
  band.name='FirecrackerBand';
  band.frustumCulled=false;
  band.visible=false;
  body.add(band);
  return {
    sample(clip,t) {
      const span=clip==='AKDraw'?draw:clip==='AKReload'?reload:clip==='Inspect'?inspect:null;
      band.visible=!!span && t>span[0] && t<span[1];
      if(!band.visible) return;
      const edge=Math.min(.5,(span[1]-span[0])*.45);
      clock.value=t-span[0];
      bounds.value.set(1.-1.12*(span[1]-t)/edge,1.12*clock.value/edge);
    },
    dispose() {
      band.removeFromParent();
      geometry.dispose();
      material.dispose();
    }
  };
}
