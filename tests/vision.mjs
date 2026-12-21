import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {thermalPass} from '../vision.js';

function setup() {
  const world=new T.Scene(),camera=new T.PerspectiveCamera();
  const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({side:T.DoubleSide}));
  const original=mesh.material;
  const p={team:1,hp:100,kit:{reveal:1},group:new T.Group(),model:{scene:mesh}};
  p.group.position.z=-8;
  p.group.add(mesh);
  world.add(p.group);
  const calls=[];
  const renderer={
    capabilities:{isWebGL2:true},
    clearDepth(){calls.push('clear depth');},
    render(){calls.push(mesh.material);}
  };
  const scan=thermalPass(renderer,world,camera,[p]);
  return {scan,p,mesh,original,camera,calls,renderer};
}

test('Reveals protect visible surfaces before drawing heat, including double-sided outfits',()=>{
  const {scan,mesh,original,camera,calls}=setup();
  scan(0,false,0);
  const [mask,clear,heat]=calls;
  assert.equal(mask.side,T.DoubleSide);
  assert(mask.depthTest && !mask.depthWrite && !mask.colorWrite);
  assert(mask.stencilWrite && mask.stencilZPass===T.ReplaceStencilOp);
  assert.equal(clear,'clear depth');
  assert(heat.stencilWrite && heat.stencilFunc===T.NotEqualStencilFunc);
  assert.equal(heat.stencilRef,mask.stencilRef);
  assert.equal(mesh.material,original);
  assert.equal(mesh.layers.mask,1);
  assert.equal(camera.layers.mask,1);
});

test('Offscreen reveals compare matching depth buffers at the current frame size',()=>{
  const {scan,renderer,calls}=setup();
  const depth=new T.DepthTexture(640,480);
  let target;
  renderer.setRenderTarget=t=>{target=t;};
  renderer.clear=()=>{};
  renderer.render=scene=>calls.push(target || scene.children[0].material.uniforms);
  scan(0,false,0,depth);
  const [buffer,uniforms]=calls;
  assert.equal(buffer.width,640);
  assert.equal(buffer.height,480);
  assert.equal(uniforms.sceneDepth.value,depth);
  assert.equal(uniforms.agentDepth.value,buffer.depthTexture);
  assert.equal(target,null);
});

test('No thermal draw for teammates, buy time, nearsight beyond range or expired reveals',()=>{
  const {scan,calls,p}=setup();
  scan(1,false,0);
  scan(0,true,0);
  scan(0,false,7);
  p.kit.reveal=0;
  scan(0,false,0);
  assert.deepEqual(calls,[]);
});
