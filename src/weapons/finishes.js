import * as T from '../../vendor/three.module.min.js';

// One tile shared across the whole arsenal. The channels carry fine grain,
// brushed lines, wood fibres and woven cloth. Coordinates stay in bind space.
let detail;
function surfaceTile() {
  if(detail) return detail;
  const n=256,bytes=new Uint8Array(n*n*4);
  let seed=39247;
  const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let y=0;y<n;y++) {
    const line=noise();
    for(let x=0;x<n;x++) {
      const i=4*(n*y+x),u=x*Math.PI*2/n,v=y*Math.PI*2/n;
      const vein=v*19+Math.sin(2*u+3*v)+.8*Math.sin(u+v*6);
      bytes[i]=255*noise();
      bytes[i+1]=185*line+70*noise();
      bytes[i+2]=114+58*Math.sin(vein)+29*Math.sin(3*vein)+19*Math.sin(v*5+u)+30*noise();
      bytes[i+3]=115+50*Math.cos(x*Math.PI/2)*Math.sin(y*Math.PI/2)+58*noise();
    }
  }
  detail=new T.DataTexture(bytes,n,n);
  detail.wrapS=detail.wrapT=T.RepeatWrapping;
  detail.generateMipmaps=true;
  detail.minFilter=T.LinearMipmapLinearFilter;
  detail.magFilter=T.LinearFilter;
  detail.needsUpdate=true;
  return detail;
}

const polished=new WeakSet();
export function finish(m) {
  if(!m?.isMeshStandardMaterial || polished.has(m)) return m;
  polished.add(m);
  const name=m.name;
  if(/^(Flash|Flare|Lens|Paint|Sight paint|ivory|red|Marker)$/.test(name)) return m;
  const metal=/^(Alloy|Silver|Graphite|Brushed|Machined steel|Blued steel|Black oxide|steel2?|blue|coal|BlueSteel|Blued|Worn|Bolt|Titanium|Hone|Copper|Oxide|Glass|glass)$/i.test(name);
  const textile=/^(Team|Suit|Violet|Ivory|Tan|Edge|Charcoal knit|Webbing)$/.test(name);
  const wood=/^(Walnut|Grain|Honey|wood)$/i.test(name);
  const glass=/^glass$/i.test(name);
  const skin=/^(Skin|Natural nail|Fawn)$/.test(name);
  if(metal) {
    m.metalness=glass?.38:.54;
    m.roughness=glass?.17:/Brushed|Silver|steel2|Bolt/.test(name)?.28:.41;
  } else if(textile) {m.roughness=.84;m.metalness=0;}
  const painted=skin||textile||/^(Dark|Cherry|Plum|Gold|Iris|Blond|Light|Auburn|Lip|Rubber|Alloy|Safety|Lens|Silver)$/.test(name);
  const previous=m.onBeforeCompile,cache=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>cache+'-finish-2-'+painted;
  m.onBeforeCompile=(shader,renderer)=>{
    previous.call(m,shader,renderer);
    shader.uniforms.surfaceDetail={value:surfaceTile()};
    shader.uniforms.surfaceWeight={value:new T.Vector4(skin?.07:metal?.22:.26,metal?.18:0,wood?.7:0,textile?.46:0)};
    shader.vertexShader='varying vec2 detailUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      detailUV = vec2(position.z+position.x*.67,position.y+position.x*.54-position.z*.045)*6.;
    `);
    shader.fragmentShader='varying vec2 detailUV; uniform sampler2D surfaceDetail; uniform vec4 surfaceWeight;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec4 grain = texture2D(surfaceDetail, detailUV) - .5;
        diffuseColor.rgb *= 1.+dot(grain,surfaceWeight);
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + grain.r*.09, .12, 1.);
      `)
      .replace('#include <opaque_fragment>',`
        // Broad sky reflection and a narrow highlight on curved edges.
        vec3 viewDir = normalize(vViewPosition);
        vec3 bounce = reflect(-viewDir,normal);
        float rim = pow(1.-clamp(dot(normal,viewDir),0.,1.),4.);
        float skylight = smoothstep(-.03,.32,bounce.y);
        float strip = exp(-abs(bounce.y-.36)*13.);
        outgoingLight += vec3(.64,.82,1.) * (metalnessFactor * (.008+.038*skylight+.062*strip)
          + rim*(.028+.17*metalnessFactor)) * (1.-.6*roughnessFactor);
        ${painted?`
          float key = dot(normal,normalize(vec3(-.46,.83,.45)));
          float lightBand = smoothstep(.09,.23,key);
          vec3 tint = mix(vec3(.78,.82,.99),vec3(1.10,1.04,.96),lightBand);
          outgoingLight = outgoingLight*tint + vec3(.09,.16,.23)*smoothstep(.38,.89,rim);
        `:''}
        #include <opaque_fragment>
      `);
  };
  return m;
}
