// Mark only pixels that win the normal world depth test. The compositor
// reads their alpha before smoke and nearsight, without a second geometry pass.
const variants=new WeakMap();
function marked(source,screen) {
  let pair=variants.get(source);
  if(!pair) {pair={};variants.set(source,pair);}
  if(pair[screen]) return pair[screen];
  const m=source.clone(),key=source.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-enemy-'+screen;
  m.onBeforeCompile=(shader,renderer)=>{
    source.onBeforeCompile(shader,renderer);
    // Older WebGL 1 contexts without depth textures use a local rim only.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',screen?
      `#include <opaque_fragment>
       gl_FragColor.a=0.;`:
      `float edge=1.-abs(dot(normal,normalize(vViewPosition)));
       outgoingLight+=vec3(1.,.016,.022)*(.28*pow(edge,2.)+.92*smoothstep(.62,.94,edge));
       #include <opaque_fragment>`);
  };
  source.addEventListener('dispose',()=>m.dispose());
  return pair[screen]=m;
}

export function enemyFor(eye,actor) {
  return actor!==eye && actor.hp>0 &&
    (actor.team!==eye.team || Boolean(eye.hp && eye.kit?.paranoia));
}

export function enemyMask(screen) {
  const active=[];
  function add(scene) {
    scene.traverseVisible(mesh=>{
      const m=mesh.material;
      if(!mesh.isMesh || !m?.isMeshStandardMaterial || m.transparent || !m.depthWrite) return;
      active.push(mesh,m);
      mesh.material=marked(m,screen);
    });
  }
  function restore() {
    while(active.length) {
      const original=active.pop();
      active.pop().material=original;
    }
  }
  return {add,restore,get enabled(){return active.length>0;}};
}

// Keep the halo inside the visible silhouette. A one-pixel slit must never
// paint a second silhouette over a foreground wall, even at grazing angles.
export const outlineShader=`
  uniform vec2 pixel;
  uniform bool outlines;
  float boundary(vec2 delta) {
    vec2 a=vec2(delta.x,0.),b=vec2(0.,delta.y);
    return max(max(texture2D(frameMap,st+a).a,texture2D(frameMap,st-a).a),
               max(texture2D(frameMap,st+b).a,texture2D(frameMap,st-b).a));
  }
  vec3 markEdge(vec4 surface) {
    if(!outlines || surface.a>.4) return surface.rgb;
    float line=boundary(pixel);
    float glow=.22*boundary(pixel*2.)+.105*boundary(pixel*3.)+.052*boundary(pixel*5.);
    vec3 lit=surface.rgb+vec3(.83,.003,.009)*glow;
    return mix(lit,vec3(1.,.008,.018),.94*line);
  }
`;
