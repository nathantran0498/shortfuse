import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {thermalPass} from '../src/core/vision.js';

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
  scan({team:0},false,0);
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
  scan({team:0},false,0,depth);
  const [buffer,uniforms]=calls;
  assert.equal(buffer.width,640);
  assert.equal(buffer.height,480);
  assert.equal(uniforms.sceneDepth.value,depth);
  assert.equal(uniforms.agentDepth.value,buffer.depthTexture);
  assert.equal(target,null);
});

test('No thermal draw for self, buy time, nearsight beyond range or expired reveals',()=>{
  const {scan,calls,p}=setup();
  scan(p,false,0);
  scan({team:0},true,0);
  scan({team:0},false,7);
  p.kit.reveal=0;
  scan({team:0},false,0);
  assert.deepEqual(calls,[]);
});

test('Allies behind cover get a blue pass even during setup, with the same visibility mask as heat',()=>{
  const {scan,calls,p,mesh,original}=setup();
  p.kit.reveal=0;
  const eye={team:1,hp:100,kit:{}};
  scan(eye,true,0);
  const [mask,clear,blue]=calls;
  assert.equal(clear,'clear depth');
  assert(mask.depthTest && !mask.colorWrite && !mask.depthWrite);
  assert.equal(blue.stencilFunc,T.NotEqualStencilFunc);
  assert.equal(mask.stencilRef,blue.stencilRef);
  const shader={fragmentShader:T.ShaderLib.normal.fragmentShader};
  blue.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/vec3 blue/);
  assert.equal(mesh.material,original);
  calls.length=0;
  scan(eye,false,7);
  eye.kit.paranoia=1;scan(eye,false,0);
  eye.kit.paranoia=0;p.group.visible=false;scan(eye,false,0);
  p.group.visible=true;p.hp=0;scan(eye,false,0);
  assert.deepEqual(calls,[]);
});

test('Spectator excludes the watched ally and the dead player without a bot group',()=>{
  const {scan,calls,p}=setup();
  scan(p,false,0);
  delete p.group;
  p.hp=0;
  scan({team:1},false,7);
  assert.deepEqual(calls,[]);
});

test('Only attackers see an uncarried case through cover, using the ally depth pass',()=>{
  const {scan,p,mesh,calls,original}=setup();
  p.hp=0;
  const eye={team:1,hp:100,kit:{}};
  const device=p.group;
  scan(eye,true,0,null,null,device);
  assert.equal(calls.length,3);
  assert.equal(calls[0].colorWrite,false);
  const shader={fragmentShader:T.ShaderLib.normal.fragmentShader};
  calls[2].onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/vec3 blue/);
  assert.equal(mesh.material,original);
  assert.equal(mesh.layers.mask,1);
  calls.length=0;
  scan({team:0,hp:100},false,0,null,null,device);
  scan(eye,false,0,null,null,null);
  scan(eye,false,6,null,null,device);
  scan(eye,false,0,null,()=>true,device);
  eye.kit.paranoia=1;
  scan(eye,false,0,null,null,device);
  assert.deepEqual(calls,[]);
});

test('Thermal draws reuse the main pass matrices and restore render state after an error',()=>{
  const {scan,p,renderer,mesh,original,camera}=setup();
  const world=p.group.parent;
  let updates=0;
  world.updateMatrixWorld=()=>{updates++;};
  renderer.render=scene=>{
    if(scene.matrixWorldAutoUpdate)scene.updateMatrixWorld();
    throw Error('draw interrupted');
  };
  assert.throws(()=>scan({team:0},false,0),/draw interrupted/);
  assert.equal(updates,0);
  assert.equal(world.matrixWorldAutoUpdate,true);
  assert.equal(camera.layers.mask,1);
  assert.equal(mesh.material,original);
  assert.equal(mesh.layers.mask,1);
  world.matrixWorldAutoUpdate=false;
  renderer.render=()=>{};
  scan({team:0},false,0);
  assert.equal(world.matrixWorldAutoUpdate,false);
  assert.equal(mesh.material,original);
});
