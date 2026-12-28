// Hold the secondary button to look through the M700. Zoom changes the
// world camera only, so all shots still use the centre of the optical sight.
export const normalFov=68,scopeFov=19;
export function createScope(camera,canvas) {
  const reticle=document.createElement('div');
  reticle.className='scope';
  reticle.hidden=true;
  canvas.after(reticle);
  let held=false;
  const normal=camera.fov;
  canvas.addEventListener('mousedown',e=>{if(e.button===2) held=true;});
  window.addEventListener('mouseup',e=>{if(e.button===2) held=false;});
  window.addEventListener('blur',()=>{held=false;});
  function update(active,cycling=false) {
    if(!active) held=false;
    display(held && !cycling);
  }
  function display(scoped) {
    if(scoped===!reticle.hidden) return;
    reticle.hidden=!scoped;
    camera.fov=scoped?scopeFov:normal;
    camera.updateProjectionMatrix();
  }
  return {update,display,get active(){return !reticle.hidden;}};
}
