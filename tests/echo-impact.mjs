import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../vendor/three.module.min.js';
import {createImpactPreview} from '../tools/echo/impact-preview.js';

test('ECHO preview matches agent bursts, rewinds, and picks the visible armour', t=>{
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,10);
  camera.position.z=3;
  camera.updateMatrixWorld();
  const handlers={}, canvas={
    addEventListener(name,fn){handlers[name]=fn;},
    getBoundingClientRect(){return {left:0,top:0,width:200,height:200};}
  };
  const scene=new T.Scene(),actor=new T.Group();
  const plate=new T.Mesh(new T.BoxGeometry(.4,.4,.2));
  const weapon=plate.clone();
  weapon.name='Prop_STV_380';weapon.position.z=.4;
  actor.add(plate,weapon);scene.add(actor);
  let active=true, frame;
  const old={request:globalThis.requestAnimationFrame,cancel:globalThis.cancelAnimationFrame};
  globalThis.requestAnimationFrame=fn=>{frame=fn;return 1;};
  globalThis.cancelAnimationFrame=()=>{frame=null;};
  t.after(()=>{
    if(old.request)globalThis.requestAnimationFrame=old.request;
    else delete globalThis.requestAnimationFrame;
    if(old.cancel)globalThis.cancelAnimationFrame=old.cancel;
    else delete globalThis.cancelAnimationFrame;
  });
  const fx=createImpactPreview(scene,camera,canvas,actor,()=>{},()=>active);
  const [auto,live]=scene.children.filter(o=>o.isInstancedMesh);
  assert.deepEqual(fx.parts,[plate]);
  const click=(start=100,end=start)=>{
    handlers.pointerdown({clientX:start,clientY:100,button:0,isPrimary:true});
    handlers.pointerup({clientX:end,clientY:100});
  };
  for(const [name,zone,count] of [['Hood','head',17],['Trooper_Helmet','head',17],
    ['Trooper_Body','body',7],['LegR','legs',5],['BootL','legs',5]]){
    plate.name=name;
    fx.prepare(zone,new T.Vector3());
    fx.sample(-.01);
    assert.equal(auto.count,0);
    fx.sample(.05);
    assert.equal(auto.count,count);
    const snapshot=auto.instanceMatrix.array.slice(0,count*16);
    assert.ok(snapshot[14]>.1 && snapshot[14]<.4);
    for(let i=0;i<45;i++)fx.sample(.0009*i);
    fx.sample(.33);
    assert.equal(auto.count,0);
    fx.sample(.05);
    assert.deepEqual(auto.instanceMatrix.array.slice(0,count*16),snapshot);
    click();
    assert.equal(live.count,count);
    frame(performance.now()+400);
    assert.equal(live.count,0);
    fx.clear();
    assert.equal(auto.count,0);
  }
  click(100,109);click(10);
  active=false;click();
  assert.equal(live.count,0);
});
