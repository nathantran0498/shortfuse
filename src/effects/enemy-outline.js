// Mark only pixels that win the normal world depth test. The compositor
// reads their alpha before smoke and nearsight, without a second geometry pass.
const variants=new WeakMap();
const devices=new Set(['trap','satchel','drone','camera','alarm','lock','atomizer','perfume',
  'echo','rift','tether','wall','sensor','footdisc','interrupter','shockorb','scrambler','sandorb','flash']);

function marked(source,screen,utility) {
  let pair=variants.get(source);
  if(!pair) {pair={};variants.set(source,pair);}
  const variant=(utility?'device':'actor')+screen;
  if(pair[variant]) return pair[variant];
  const m=source.clone(),key=source.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-enemy-'+variant;
  m.onBeforeCompile=(shader,renderer)=>{
    source.onBeforeCompile(shader,renderer);
    // Apply the tint after lighting so even dark housings remain readable.
    const tint=utility?'outgoingLight=outgoingLight*vec3(1.,.65,.64)+vec3(.18,.003,.006);':'';
    // Basic materials (lenses and light strips) lack the standard view normal.
    if(!screen && source.isMeshBasicMaterial) {
      shader.vertexShader='varying float deviceRim;\n'+shader.vertexShader.replace('#include <project_vertex>',
        `#include <project_vertex>
         deviceRim=1.-abs(dot(normalize(normalMatrix*normal),normalize(mvPosition.xyz)));`);
      shader.fragmentShader='varying float deviceRim;\n'+shader.fragmentShader;
    }
    const edge=source.isMeshBasicMaterial?'deviceRim':'1.-abs(dot(normal,normalize(vViewPosition)))';
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',screen?
      `${tint}
       #include <opaque_fragment>
       gl_FragColor.a=0.;`:
      `${tint}
       float edge=${edge};
       outgoingLight+=vec3(1.,.016,.022)*(.28*pow(edge,2.)+.92*smoothstep(.62,.94,edge));
       #include <opaque_fragment>`);
  };
  source.addEventListener('dispose',()=>m.dispose());
  return pair[variant]=m;
}

export function enemyFor(eye,actor) {
  return actor!==eye && actor.hp>0 &&
    (actor.team!==eye.team || Boolean(eye.hp && (eye.kit?.paranoia || eye.remote?.kit?.paranoia)));
}

export function enemyMask(screen) {
  const active=[];
  function add(scene,utility=false) {
    scene.traverseVisible(mesh=>{
      const m=mesh.material;
      if(!mesh.isMesh || !(m?.isMeshStandardMaterial || (utility && m?.isMeshBasicMaterial)) || m.transparent || !m.depthWrite || !m.depthTest) return;
      active.push(mesh,m);
      mesh.material=marked(m,screen,utility);
      if(utility) mesh.material.color.copy(m.color);
    });
  }
  function addUtility(o,scene,eye) {
    // The skill view already applies stealth, setup and remote-camera visibility.
    if(!scene.visible || o.owner.team===eye.team) return;
    if(o.echoScene) add(o.echoScene);
    else if(o.flying || devices.has(o.kind)) add(scene,true);
  }
  function restore() {
    while(active.length) {
      const original=active.pop();
      active.pop().material=original;
    }
  }
  return {add,addUtility,restore,get enabled(){return active.length>0;}};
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
