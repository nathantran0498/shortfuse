import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {createGriffinEffects,griffinCues} from '../src/modes/campaign/echo-griffin.js';
const failures=['Pod_L','Engine_R','Pod_R','Engine_L','Hull'];
const order=[0,5,2,3,4,1].flatMap(i=>['L'+i,'R'+i]);
const rig={order,failures,events:{Collapse:[.64,2.12,3.78,5.24,7.94],Salvo:order.map((_,i)=>.82+.156*i),Engine_Lost:[.64],Search:[.36,3.64],Lock:[.32,2.34]}};
function make(){
  const scene=new T.Scene(),model=new T.Group();
  scene.add(model);
  for(const n of [...failures,'Lens','Gimbal','Port_L','Port_R','Fan_L','Fan_R']){
    const joint=new T.Group();joint.name=n;model.add(joint);
    const part=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
    part.name='Griffin_'+n;model.add(part);
  }
  const fx=createGriffinEffects(scene,model,rig);
  const fires=()=>failures.filter(n=>scene.getObjectByName('Burn_'+n).visible);
  const bars=()=>scene.children[1].children.filter(o=>o.visible&&o.geometry?.type==='CylinderGeometry');
  return {fx,scene,model,fires,bars};
}
test('Griffin alternates ports with six distinct origins per side before recoil',()=>{
 const {fx,model}=make();
 model.getObjectByName('Port_L').position.x=2;
 const list=fx.prepare('Salvo',()=>{});
 assert.deepEqual(griffinCues('Salvo',rig).map(c=>c.cell),order);
 assert.equal(new Set(list.map(c=>c.p.toArray().join(','))).size,12);
 model.getObjectByName('Port_L').position.x=3;
 assert.ok(list[0].p.x<2);
 fx.dispose();
});
test('Griffin rack damage blocks its next shot and each new loop, but keeps projectiles in flight',()=>{
 const {fx,bars}=make();fx.prepare('Salvo',()=>{});
 fx.sample('Salvo',.88,40);assert.equal(bars().length,3);
 fx.breakModule('Pod_L',40.01);
 fx.sample('Salvo',.92,40.04);assert.equal(bars().length,3);
 fx.sample('Salvo',.92,44);assert.equal(bars().length,0);
 fx.sample('Salvo',1,44.08);assert.equal(bars().length,3);
 fx.breakModule('Pod_R',44.1);
 fx.sample('Salvo',1.57,61);assert.equal(bars().length,0);
 fx.dispose();
});
test('Griffin damage follows each joint across clips until defeat and resets cleanly',()=>{
 const {fx,scene,model,fires}=make();
 const fan=model.getObjectByName('Griffin_Fan_R'),mat=fan.material;
 assert.ok(fx.breakModule('Engine_R',2));
 assert.ok(!fx.breakModule('Engine_R',2));
 assert.ok(!fx.breakModule('Rotor',2));
 fx.sample('Hover',0,2.14);
 const fire=scene.getObjectByName('Burn_Engine_R'),y=fire.position.y;
 assert.notEqual(fan.material,mat);
 model.getObjectByName('Engine_R').position.y=1;
 fx.prepare('Pursuit',()=>{});fx.sample('Pursuit',.83,87);
 assert.ok(Math.abs(fire.position.y-y-1)<.00001);
 assert.deepEqual(fires(),['Engine_R']);
 for(const key of ['Pod_L','Pod_R','Engine_L'])fx.breakModule(key,88);
 fx.sample('Pursuit',.84,140);assert.deepEqual(fires(),failures.slice(0,4));
 assert.ok(fx.defeat(140));assert.ok(!fx.defeat(140));
 fx.sample('Pursuit',.87,140.02);assert.deepEqual(fires(),['Hull']);
 fx.sample('Pursuit',1.1,142);assert.deepEqual(fires(),[]);
 fx.resetDamage();assert.equal(fan.material,mat);
 fx.dispose();assert.equal(scene.children.length,1);
});
test('Griffin collapse can be scrubbed backward, and search beam turns off',()=>{
 const {fx,fires,bars}=make();fx.prepare('Collapse',()=>{});
 for(const [at,n] of [[9.59,0],[6.2,4],[2.5,2],[.66,1],[0,0]]){
   fx.sample('Collapse',at);assert.deepEqual(fires(),failures.slice(0,n));
 }
 fx.prepare('Search',()=>{});fx.sample('Search',1);assert.equal(bars().length,1);
 fx.sample('Search',3.72);assert.equal(bars().length,0);
 fx.dispose();
});
test('All four hardpoints each eject 17 Sentinel fragments once and keep burning until defeat',()=>{
 const {fx,scene,fires}=make();
 const count=()=>scene.children[1].children.filter(o=>o.name.startsWith('Splinters_')).reduce((n,o)=>n+o.count,0);
 for(let i=0;i<4;i++){
   const part=failures[i],t=4*i;
   assert.ok(fx.breakModule(part,t));
   fx.sample('Hover',0,t+.04);
   assert.equal(count(),17);
   assert.ok(!fx.breakModule(part,t+.21));
   fx.sample('Hover',0,t+3);
   assert.equal(count(),0);
   assert.deepEqual(fires(),failures.slice(0,i+1));
 }
 fx.defeat(18);fx.sample('Hover',0,18.04);
 assert.equal(count(),34);assert.deepEqual(fires(),['Hull']);
 fx.sample('Hover',0,22);assert.equal(count(),0);assert.deepEqual(fires(),[]);
 fx.dispose();
});
