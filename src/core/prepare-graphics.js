import {Vector4} from '../../vendor/three.module.min.js';

// Direct rendering and the smoke depth pass have different output color
// spaces. Compile both while loading, before the simulation clock starts.
export async function prepareGraphics(renderer,world,camera,view,viewCamera,smoke) {
  await Promise.all([renderer.compileAsync(world,camera),renderer.compileAsync(view,viewCamera)]);
  if(smoke) await smoke.prepare(world,camera);

  // Some drivers defer pipeline setup and vertex/texture uploads until
  // the first draw. Exercise those paths under the loading screen.
  const rect=renderer.getScissor(new Vector4()),enabled=renderer.getScissorTest();
  try {
    renderer.setScissor(0,0,1,1);
    renderer.setScissorTest(true);
    renderer.render(world,camera);
    renderer.render(view,viewCamera);
  } finally {
    renderer.setScissor(rect);
    renderer.setScissorTest(enabled);
  }
}
