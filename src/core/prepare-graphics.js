import {Vector4} from '../../vendor/three.module.min.js';

// Direct rendering and the smoke depth pass have different output color
// spaces. Compile both while loading, before the simulation clock starts.
export async function prepareGraphics(renderer,world,camera,view,viewCamera,smoke) {
  await Promise.all([renderer.compileAsync(world,camera),renderer.compileAsync(view,viewCamera)]);
  if(smoke) await smoke.prepare(world,camera);

  // Some drivers defer pipeline setup and vertex/texture uploads until
  // the first draw. Exercise those paths under the loading screen.
  onePixel(renderer,()=>{
    renderer.render(world,camera);
    renderer.render(view,viewCamera);
  });
}

function onePixel(renderer,draw) {
  const rect=renderer.getScissor(new Vector4()),enabled=renderer.getScissorTest();
  try {
    renderer.setScissor(0,0,1,1);
    renderer.setScissorTest(true);
    draw();
  } finally {
    renderer.setScissor(rect);
    renderer.setScissorTest(enabled);
  }
}

// Compile alone misses materials swapped in at draw time. Run after the
// opening loadout is fitted, while the loading screen still covers the game.
export function prepareContacts(renderer,world,camera,actors,smoke,thermal,outlines) {
  if(!actors.length)return;
  const culled=[],hidden=[];
  onePixel(renderer,()=>{
    try {
      // Buy barriers hide the opposing team even when culling is disabled.
      for(const p of actors){
        if(p.group && !p.group.visible){
          hidden.push(p.group);
          p.group.visible=true;
        }
        p.model.scene.traverseVisible(mesh=>{
          if(mesh.isMesh && mesh.frustumCulled){
            culled.push(mesh);
            mesh.frustumCulled=false;
          }
        });
      }
      renderer.render(world,camera);
      let depth=smoke?.preview(world,camera,false);
      try {
        if(outlines){
          for(const p of actors)outlines.add(p.model.scene);
          if(smoke)depth=smoke.preview(world,camera,true);
          else renderer.render(world,camera);
        }
      } finally {
        outlines?.restore();
      }
      thermal.prepare(actors,depth,!!outlines);
    } finally {
      for(const mesh of culled)mesh.frustumCulled=true;
      for(const group of hidden)group.visible=false;
      renderer.clear();
    }
  });
}
