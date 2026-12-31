import * as T from '../../../vendor/three.module.min.js';

export function add(parent,g,material,x,y,z){
  const mesh=new T.Mesh(g,material);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function box(parent,w,h,d,x,y,z,c,lit=false){
  return add(parent,new T.BoxGeometry(w,h,d),lit?new T.MeshBasicMaterial({color:c}):
    new T.MeshStandardMaterial({color:c,roughness:.52,metalness:.31}),x,y,z);
}
export function target(root){
  const dummy=new T.Group();root.add(dummy);
  const shell=new T.MeshStandardMaterial({color:0x303247,metalness:.3,roughness:.54});
  const glow=new T.MeshBasicMaterial();
  add(dummy,new T.CylinderGeometry(.23,.15,.6,6),shell,0,1.12,0);
  add(dummy,new T.IcosahedronGeometry(.163,1),shell,0,1.64,0);
  add(dummy,new T.BoxGeometry(.29,.051,.18),glow,0,1.64,.082);
  add(dummy,new T.BoxGeometry(.108,.108,.11),glow,0,1.22,.169).rotation.z=.785;
  for(const s of [-1,1]){
    add(dummy,new T.CylinderGeometry(.096,.075,.79,6),shell,s*.114,.43,0);
    add(dummy,new T.BoxGeometry(.135,.45,.185),shell,s*.26,1.185,0).rotation.z=.22*s;
  }
  const position=(x,z,hit,t)=>{
    dummy.position.set(x,0,z);
    glow.color.setHex(hit?0xf0e3ff:0xff9366);
    shell.emissive.setHex(hit?0x8222c9:0x230c19);shell.emissiveIntensity=hit?.83+.22*Math.cos(14*t):1;
  };
  position.root=dummy;
  return position;
}
export function floor(parent){
  const g=new T.PlaneGeometry(100,100);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:
    'varying vec2 pt; void main(){pt=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
    varying vec2 pt;
    float grid(vec2 p){
      vec2 d=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.001));
      return (1.-min(1.,min(d.x,d.y)))*(1.-smoothstep(.2,.6,length(fwidth(p))));
    }
    void main(){
      float r=length(pt-vec2(0.,3.));
      vec3 c=mix(vec3(.215,.238,.35),vec3(.054,.063,.14),smoothstep(0.,17.,r));
      c+=vec3(.075,.072,.13)*(grid(pt)+.36*grid(pt*4.));
      c+=vec3(.14,.054,.19)*exp(-.6*length(pt-vec2(-2.,5.)));
      c*=1.-.56*exp(-length(pt)*3.);
      gl_FragColor=vec4(c,1.-smoothstep(13.,32.,r));
    }`});
  const m=add(parent,g,mat,0,-.013,0);m.rotation.x=-Math.PI/2;m.renderOrder=-2;
}
export function pillar(root,x,z,w,h,d){
  box(root,w,h,d,x,h/2,z,0x373d56);
  box(root,w+.015,.044,d+.015,x,h-.075,z,0xb2adff,true);
  for(const s of [-1,1])box(root,.022,h-.23,.019,x+s*(w/2-.041),h/2,z+d/2,0x9878f4,true);
  box(root,w+.055,.12,d+.055,x,.06,z,0x171827);
}
// Only the set owns its geometry and materials. Live ability meshes may
// share a material with the hands or the next take and dispose separately.
export function disposeSet(root){
  const resources=new Set();
  root.traverse(o=>{if(o.isMesh)resources.add(o.geometry);if(o.material)resources.add(o.material);});
  for(const r of resources)r.dispose();
}
