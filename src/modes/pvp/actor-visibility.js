import {Frustum,Matrix4,Sphere,Vector3} from '../../../vendor/three.module.min.js';

// Animated meshes have no reliable rest-pose bounds. Use a generous sphere
// around the feet for the entire agent, including the gun, dash and fall.
// Only hide during drawing. Simulation and bullet traces need every rig.
export function actorVisibility(){
  const clip=new Matrix4(),frustum=new Frustum(),bounds=new Sphere(new Vector3(),4);
  const hidden=[];
  function prepare(camera,roster,following){
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const p of roster){
      if(!p.group?.visible)continue;
      bounds.center.copy(p.group.position);
      bounds.center.y+=1;
      if((p!==following||p.remote)&&frustum.intersectsSphere(bounds))continue;
      hidden.push(p.group);
      p.group.visible=false;
    }
  }
  function restore(){
    for(const group of hidden)group.visible=true;
    hidden.length=0;
  }
  return {prepare,restore};
}
