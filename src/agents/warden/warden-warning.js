import * as T from '../../../vendor/three.module.min.js';
import {metre} from '../../effects/sand.js';

// Vertices are in the effect's metre space. The visible edge is the intersection
// of the scan sphere with the floor, even for a charge stuck high on a wall.
function perimeter(origin,ground,radius) {
  const vertices=[],uv=[],index=[],segments=288;
  const horizontal=dy=>Math.sqrt(Math.max(0,radius*radius-dy*dy));
  for(let i=0;i<=segments;i++) {
    const a=2*Math.PI*i/segments,x=Math.cos(a),z=Math.sin(a);
    const floor=r=>(ground(origin.x+x*r*metre,origin.z+z*r*metre)-origin.y)/metre;
    let r=radius;
    for(let j=0;j<4;j++) r=horizontal(floor(r));
    const h=floor(r);
    for(const offset of [-.78,0,1.35]) {
      const d=offset<0?Math.max(0,r+offset):horizontal(h+offset);
      vertices.push(x*d,(offset<0?floor(d):h+offset)+.024,z*d);
      uv.push(i/segments,offset);
    }
    if(i) for(const j of [3*i-3,3*i-2]) index.push(j,j+1,j+3,j+1,j+4,j+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  return g;
}

// The continuous white edge stays put. Only the segmented inner rail,
// outward arrows and short light columns pulse to the countdown.
export function disarmWarning(parent,ground=()=>0) {
  const uniforms={clock:{value:0},danger:{value:0},urgency:{value:0}};
  const mount=parent.parent;
  let rim;
  return (spec,remaining,enemy)=>{
    if(remaining<=0) {if(rim) rim.visible=false;return;}
    if(!rim) {
      const material=new T.ShaderMaterial({
        uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
        vertexShader:`
          varying vec2 v;
          void main(){
            v=uv;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader:`
          varying vec2 v;
          uniform float clock,danger,urgency;
          float line(float d,float w){return 1.-smoothstep(w*.45,w,abs(d));}
          void main(){
            float a=v.x,y=v.y;
            float beat=pow(.5+.5*cos(6.2831853*clock),4.);
            float chase=pow(fract(6.*a-.3*clock),5.);
            float base=line(y,.075);
            float glow=exp(-abs(y)*5.)*(.36+.27*beat+.25*chase);
            float tick=line(fract(a*144.)-.5,.14);
            float glyph=0.;
            if(y<0.){
              float rail=line(y+.22,.043)*smoothstep(.03,.09,fract(a*36.));
              float arrow=line(y+.37+.62*abs(fract(a*36.)-.5),.06);
              glyph=.8*rail+arrow*(.65+.3*beat)+tick*line(y+.11,.096);
            }else{
              float bar=step(.83,fract(a*18.))*line(fract(a*216.)-.5,.25);
              glyph=(bar*.66+tick*.26)*(1.-smoothstep(.04,.72+.55*beat,y));
              glyph+=line(y-.32-.58*fract(clock),.026)*(1.-fract(clock))*.46;
            }
            vec3 cold=mix(vec3(.37,.82,1.),vec3(.79,.45,1.),danger);
            vec3 hot=mix(vec3(.68,.54,1.),vec3(1.,.28,.12),danger);
            vec3 c=mix(cold,hot,urgency);
            float alpha=clamp(base+glyph+glow,0.,1.);
            gl_FragColor=vec4(mix(c,vec3(1.),.86*base+.16*beat),alpha);
          }`
      });
      rim=new T.Mesh(perimeter(mount.position,ground,spec.radius),material);
      rim.name='DisarmWarning';
      rim.renderOrder=2;
      parent.add(rim);
    }
    rim.visible=true;
    // The casing tilts to its mounting normal. The ground warning stays level.
    rim.quaternion.copy(mount.quaternion).invert();
    uniforms.clock.value=spec.fuse-remaining+3*Math.max(0,2-remaining);
    uniforms.danger.value=Number(enemy);
    uniforms.urgency.value=1-T.MathUtils.smoothstep(remaining,1.9,2.4);
  };
}
