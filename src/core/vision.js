import * as T from '../../vendor/three.module.min.js';
import {adaptSkinning} from './game-assets.js';

// Mark visible samples in stencil before drawing heat. A depth test on heat
// alone would let a hidden arm paint over the agent's own visible torso.
export function thermalPass(renderer,world,camera,roster) {
  const layer=30,materials=new Map(),clock={value:0};
  // Both thermal paths run immediately after the main world draw.
  // Reuse its transforms and keep the scratch arrays between frames.
  const active=[],originals=[],masks=[],passes=[];
  let composite;
  // Smoke and nearsight render at one sample per pixel. Compare the nearest
  // agent surface at that same resolution, before canvas MSAA can mix samples.
  function offscreenPass() {
    const heat=new T.WebGLRenderTarget(1,1,{
      depthTexture:new T.DepthTexture(1,1),minFilter:T.NearestFilter,magFilter:T.NearestFilter
    });
    const screen=new T.Camera(),scene=new T.Scene();
    const uniforms={heatMap:{value:heat.texture},agentDepth:{value:heat.depthTexture},sceneDepth:{value:null}};
    const overlay=new T.ShaderMaterial({
      uniforms,depthTest:false,depthWrite:false,
      vertexShader:`varying vec2 st;
        void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`varying vec2 st;
        uniform highp sampler2D agentDepth,sceneDepth;
        uniform sampler2D heatMap;
        void main(){
          float agent=texture2D(agentDepth,st).r;
          if(agent>=1. || agent<=texture2D(sceneDepth,st).r) discard;
          gl_FragColor=texture2D(heatMap,st);
        }`
    });
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),overlay);
    quad.frustumCulled=false;
    scene.add(quad);
    return (depth,preview)=>{
      uniforms.sceneDepth.value=depth;
      heat.setSize(depth.image.width,depth.image.height);
      if(preview){
        heat.scissor.set(0,0,1,1);
        heat.scissorTest=true;
      }
      renderer.setRenderTarget(heat);
      try {
        renderer.clear();
        renderer.render(world,camera);
      } finally {
        if(preview){
          heat.scissorTest=false;
          heat.scissor.copy(heat.viewport);
        }
        renderer.setRenderTarget(null);
      }
      renderer.render(scene,screen);
    };
  }
  function material(mesh,pass,side) {
    const legacy=mesh.isSkinnedMesh && !renderer.capabilities.isWebGL2;
    const key=pass+'-'+side+'-'+(legacy?mesh.skeleton.boneTexture.image.width:0);
    if(materials.has(key)) return materials.get(key);
    const base=pass!=='visible' ? new T.MeshNormalMaterial({
      stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc
    }) : new T.MeshBasicMaterial({
      colorWrite:false,depthWrite:false,stencilWrite:true,stencilRef:1,stencilZPass:T.ReplaceStencilOp
    });
    base.side=side;
    const proxy={material:base,isSkinnedMesh:mesh.isSkinnedMesh,skeleton:mesh.skeleton};
    if(legacy) adaptSkinning(proxy);
    const mat=proxy.material,skin=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=>'thermal-'+key;
    if(pass==='heat') mat.onBeforeCompile=shader=>{
      skin(shader);
      shader.uniforms.scanTime=clock;
      shader.fragmentShader='uniform float scanTime;\n'+shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float face=abs(normal.z);
        float stripe=.5+.5*cos(gl_FragCoord.y*1.85);
        float scan=pow(.5+.5*cos(.048*gl_FragCoord.y-5.*scanTime),12.);
        vec3 tint=mix(vec3(.86,.055,.19),vec3(1.,.49,.06),smoothstep(.06,.86,face));
        tint=mix(tint,vec3(1.,.97,.58),.88*smoothstep(.73,1.,face));
        tint+=vec3(.24,.21,.12)*scan;
        gl_FragColor=vec4(tint*(.85+.15*stripe),1.);
        return;`);
    };
    if(pass==='ally') mat.onBeforeCompile=shader=>{
      skin(shader);
      shader.fragmentShader=shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float rim=pow(1.-clamp(abs(normal.z),0.,1.),2.);
        vec3 blue=mix(vec3(.07,.47,.96),vec3(.38,.93,1.),rim);
        gl_FragColor=vec4(blue*(.9+.1*normal.y),1.);
        return;`);
    };
    materials.set(key,mat);
    return mat;
  }
  function include(model,pass) {
    model.traverseVisible(mesh=>{
      if(!mesh.isMesh || !mesh.material.depthWrite || mesh.material.transparent) return;
      active.push(mesh);originals.push(mesh.material);
      masks.push(mesh.layers.mask);passes.push(pass);
    });
  }
  function scan(eye,buying,limit,sceneDepth,separated,groundCase) {
    const paranoia=eye.hp && (eye.kit?.paranoia || eye.remote?.kit?.paranoia);
    const within=position=>!limit || camera.position.distanceToSquared(position)<=limit*limit;
    // Only the uncarried case joins the attacking team's occlusion mask.
    // Keep its ground ring and all held or planted models in the normal pass.
    if(groundCase && eye.team===1 && !paranoia && within(groundCase.position) && !separated?.(camera.position,groundCase.position))
      include(groundCase,'ally');
    for(const p of roster) {
      if(p===eye || !p.hp || p.group?.visible===false || separated?.(camera.position,p)) continue;
      const ally=p.team===eye.team;
      // Do not give away team identity under paranoia or reveal unmarked enemies.
      if(ally ? paranoia : buying || !(p.kit?.reveal>0)) continue;
      if(within((p.group??p.model.scene).position))include(p.model.scene,ally?'ally':'heat');
    }
    draw(sceneDepth,false);
  }
  function draw(sceneDepth,preview) {
    if(!active.length) return;
    const mask=camera.layers.mask,background=world.background,auto=world.matrixWorldAutoUpdate;
    try {
      clock.value=performance.now()/1000;
      camera.layers.set(layer);
      world.background=null;
      world.matrixWorldAutoUpdate=false;
      for(const mesh of active) mesh.layers.enable(layer);
      if(!sceneDepth) {
        for(let i=0;i<active.length;i++) active[i].material=material(active[i],'visible',originals[i].side);
        renderer.render(world,camera);
      }
      for(let i=0;i<active.length;i++) active[i].material=material(active[i],passes[i],originals[i].side);
      if(sceneDepth) {
        composite??=offscreenPass();
        return composite(sceneDepth,preview);
      }
      renderer.clearDepth();
      renderer.render(world,camera);
    } finally {
      camera.layers.mask=mask;
      world.background=background;
      world.matrixWorldAutoUpdate=auto;
      for(let i=0;i<active.length;i++) {
        active[i].material=originals[i];active[i].layers.mask=masks[i];
      }
      active.length=originals.length=masks.length=passes.length=0;
    }
  }
  // Both the stencil and matching-depth paths are reachable in one match.
  // Select the shaders directly, without granting a reveal to any actor.
  scan.prepare=(actors,depth,allies)=>{
    for(const pass of allies?['ally','heat']:['heat']){
      for(const p of actors)include(p.model.scene,pass);
      draw(null,true);
      if(depth){
        for(const p of actors)include(p.model.scene,pass);
        draw(depth,true);
      }
    }
  };
  return scan;
}

export function cameraOverlay(hud) {
  const feed=document.createElement('div');
  feed.id='remoteFeed';feed.hidden=true;
  feed.innerHTML=`<canvas width="320" height="180"></canvas><div class="finder">
    <b></b><span></span><i></i><div class="pan"><em></em></div></div>`;
  hud.prepend(feed);
  const ctx=feed.querySelector('canvas').getContext('2d');
  const pixels=ctx.createImageData(320,180),words=new Uint32Array(pixels.data.buffer);
  const name=feed.querySelector('b'),status=feed.querySelector('span'),marker=feed.querySelector('em');
  let last=-1;
  return o=>{
    feed.toggleAttribute('hidden',!o);
    if(!o) return;
    const drone=o.kind==='drone';
    feed.dataset.device=o.kind;
    name.textContent=drone?'SCOUT   /   DRONE':'MIRO   /   CAM 01';
    const deg=Math.round((o.yaw-o.base)*180/Math.PI);
    status.textContent=drone?Math.max(0,8-o.age).toFixed(1)+' s':(deg>0?'−':deg<0?'+':'')+Math.abs(deg)+'°';
    if(!drone) marker.style.left=(50-deg*100/90)+'%';
    const frame=Math.floor(performance.now()/70);
    if(frame===last) return;
    last=frame;
    for(let i=0;i<words.length;i++) words[i]=0xff000000|Math.floor(Math.random()*256)*0x010101;
    ctx.putImageData(pixels,0,0);
  };
}

// Capture the fully composited 3D frame once, after smoke, outlines and hands.
// The HUD stays legible and normal frames never allocate or copy a texture.
export function concussionPass(renderer) {
  const scene=new T.Scene(),screen=new T.Camera();
  const size=new T.Vector2(),origin=new T.Vector2();
  const image={value:null},split={value:new T.Vector2()},strength={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{image,split,strength},depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 st;
      uniform sampler2D image;
      uniform vec2 split;
      uniform float strength;
      void main(){
        vec3 base=texture2D(image,st).rgb;
        vec3 ghosts=texture2D(image,st+split).rgb+texture2D(image,st-split).rgb;
        float gray=dot(.46*base+.27*ghosts,vec3(.2126,.7152,.0722));
        vec2 edge=st-.5;
        gray*=1.-.65*dot(edge,edge);
        gl_FragColor=vec4(mix(base,vec3(gray),strength),1.);
      }
    `
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;
  scene.add(quad);
  return remaining=>{
    if(!remaining) return;
    renderer.getDrawingBufferSize(size);
    const old=image.value;
    if(!old || old.image.width!==size.x || old.image.height!==size.y) {
      old?.dispose();
      image.value=new T.FramebufferTexture(size.x,size.y);
      image.value.minFilter=image.value.magFilter=T.LinearFilter;
    }
    renderer.copyFramebufferToTexture(origin,image.value);
    strength.value=T.MathUtils.smoothstep(remaining,0,.36);
    const spread=(.035+.008*Math.sin(remaining*8))*strength.value;
    split.value.set(spread*size.y/size.x,spread*.21*Math.sin(remaining*5));
    renderer.render(scene,screen);
  };
}
