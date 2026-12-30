import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from '../vendor/three.module.min.js';
import {hall,stops,trainSeconds} from '../src/modes/campaign/station-layout.js';

const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
const hooks=registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
const {finishes}=await import('../src/modes/campaign/station-materials.js');
const {buildCourier}=await import('../src/modes/campaign/station-drone.js');
const {railway}=await import('../src/modes/campaign/station-train.js');
hooks.deregister();

// Exercise the real meshes in Node. Only rasterisation of the labels needs a browser.
function setup(t){
  const context=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{
    get(target,key){return target[key]??(()=>{});}
  });
  globalThis.document={createElement:()=>({getContext:()=>context})};
  t.after(()=>{delete globalThis.document;});
  const m=finishes();
  for(const mat of [m.paint,m.alloy,m.carbon]){
    assert.equal(mat.roughnessMap,mat.bumpMap);
    assert.equal(mat.metalnessMap,mat.bumpMap);
    assert(mat.roughnessMap.isDataTexture);
    assert.equal(mat.envMap,m.glass.envMap);
  }
  return {scene:new T.Scene(),m};
}

const bounds=o=>new T.Box3().setFromObject(o,true);
test('STATION courier has four counter-rotating fans, clears its rotors and rests on the socket',t=>{
  const {scene,m}=setup(t);
  const {body,update}=buildCourier(scene,m);
  const fans=body.children.filter(o=>o.name==='Rotor');
  assert.equal(fans.length,4);
  const state={escorting:true,running:true};
  update(0,state);update(.016,state);
  assert.deepEqual(fans.map(o=>Math.sign(o.rotation.y)),[1,-1,-1,1]);
  for(const fan of fans)for(const part of fan.children){
    const pos=part.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)assert(Math.hypot(pos.getX(i),pos.getZ(i))<.247);
  }
  const size=bounds(body).getSize(new T.Vector3());
  assert(size.x<1.75&&size.z<1.65);
  const landed={done:true};
  for(let i=1;i<=120;i++)update(i/60,landed);
  assert(Math.abs(bounds(body).min.y-.16)<.002);
  const angle=fans[0].rotation.y;
  update(3,landed);
  assert.equal(angle,fans[0].rotation.y);
});

test('STATION reuses train geometry, stays within the parking bays and opens both leaves only after arrival',t=>{
  const {scene,m}=setup(t);
  const tick=railway(scene,m,hall,{box(){},light:()=>Object.assign(new T.Group(),{material:{}})});
  const parked=scene.children.filter(o=>o.name.includes('DOCK'));
  assert.equal(parked.length,4);
  for(const [i,[x,z,w,d,h]] of hall.filter(o=>o[5]==='train').entries()){
    const car=parked[i],b=bounds(car);
    assert(b.min.x>=x-w/2-.02&&b.max.x<=x+w/2+.02);
    assert(b.min.z>=z-d/2&&b.max.z<=z+d/2&&b.max.y<=h);
    assert.equal(car.getObjectByName('Windscreen').geometry,parked[0].getObjectByName('Windscreen').geometry);
  }
  const car=scene.children.find(o=>o.name.includes('GREENHOUSE'));
  const state={wave:3,active:true,elapsed:trainSeconds-7};
  tick(0,state);assert(!car.visible);
  state.elapsed=trainSeconds-3;
  tick(4,state);
  const left=car.getObjectByName('Door L'),right=car.getObjectByName('Door R');
  assert(car.visible&&car.position.z<stops.train.z);
  assert.equal(left.position.z,-right.position.z);
  assert(bounds(left).max.z>-.005);
  state.elapsed=trainSeconds;state.arrived=true;
  tick(7,state);tick(8,state);
  assert.equal(car.position.z,stops.train.z);
  assert(bounds(left).max.z<-.99&&bounds(right).min.z>.99);
  assert(Math.abs(bounds(car).min.y-.225)<.002);
  const steps=scene.getObjectByName('STATION • Boarding steps');
  assert(!steps.visible);
  state.boarding={};tick(9,state);
  assert(steps.visible);
  const b=bounds(steps);
  assert(b.min.x<=stops.train.x&&b.max.x>=8);
  assert(Math.abs(b.max.y-.902)<.02);
  assert(b.min.z>bounds(left).max.z&&b.max.z<bounds(right).min.z);
});

test('STATION has a continuous aisle, openable doorway, fitted seats and see-through windows at both ends',t=>{
  const {scene,m}=setup(t);
  const tick=railway(scene,m,hall,{box(){},light:()=>Object.assign(new T.Group(),{material:{}})});
  const car=scene.children.find(o=>o.name.includes('GREENHOUSE'));
  const state={wave:3,active:true,elapsed:trainSeconds,arrived:true};
  tick(0,state);
  car.updateMatrixWorld(true);
  function cast(x,y,z,dx,dy,dz,length){
    const p=car.localToWorld(new T.Vector3(x,y,z));
    const ray=new T.Raycaster(p,new T.Vector3(dx,dy,dz),0,length);
    return ray.intersectObject(car,true);
  }
  function panes(hits,n,name='Solar glass'){
    assert.equal(hits.length,n,hits.map(h=>h.object.material.name+' '+h.point.toArray().join(',')).join(' | '));
    for(const {object:{material}} of hits){
      assert.equal(material.name,name);
      assert(material.transparent&&material.opacity<.5&&material.opacity>0);
      assert(!material.depthWrite);
      assert.equal(material.side,T.DoubleSide);
    }
  }
  for(const k of [-1,1])for(const z of [1.89,3.42,4.95])panes(cast(-2,2.268,k*z,1,0,0,4),2);
  // A ray through a closed leaf and the opposite pane must hit no opaque wall.
  panes(cast(-2.2,2.086,.528,1,0,0,4.5),2);
  assert(cast(-2.2,1.12,.528,1,0,0,1).length);
  tick(1,state);car.updateMatrixWorld(true);
  assert.equal(cast(-2.2,1.12,.528,1,0,0,2.4).length,0);
  panes(cast(-2.2,2.086,.528,1,0,0,4.5),1);
  for(const k of [-1,1]){
    panes(cast(.33,2.268,k*5.06,0,0,k,2),1,'Windscreen');
    panes(cast(.33,2.268,k*7.3,0,0,-k,2),1,'Windscreen');
    assert.equal(cast(0,1.512,k*5.08,0,0,k,1.3)[0].object.material.name,'Driver display');
    for(const x of [-.34,.15,.34])assert.equal(cast(x,1.63,0,0,0,k,4.49).length,0);
    const seats=[1.438,1.998,2.558,3.118,3.678];
    for(const z of [...seats,...seats.map(a=>-a),...(k===1?[-.56,0,.56]:[])]){
      const seat=cast(k*1.184,1.85,z,0,-1,0,1)[0];
      assert.equal(seat.object.material.name,'Woven seat inserts');
      assert(Math.abs(seat.point.y-car.position.y-1.142)<.03);
    }
  }
  for(const z of [-5.55,-3.38,-1.01,.14,1.01,3.38,5.55]){
    const floor=cast(.193,1,z,0,-1,0,.4)[0];
    assert.equal(floor.object.material.name,'Aisle rubber');
  }
});
