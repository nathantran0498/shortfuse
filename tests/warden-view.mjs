import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Box3,Scene} from '../vendor/three.module.min.js';
import {skillIcon} from '../src/ui/agent-symbols.js';
import {wardenDevice} from '../src/agents/warden/warden-devices.js';
import {fieldDevice} from '../src/agents/warden/warden-live.js';
import {wardenView} from '../src/agents/warden/warden-view.js';
import {metre} from '../src/effects/sand.js';

test('Warden assets use four distinct HUD glyphs and independent, disposable device instances',()=>{
  const unique=new Set();
  for(const k of 'QCEX'){
    const svg=skillIcon('Warden',k);
    assert.match(svg,/viewBox="0 0 48 48"/);
    assert.doesNotMatch(svg,/undefined|<image|<text/);
    unique.add(svg);
    const a=wardenDevice(k),b=wardenDevice(k);
    const box=new Box3().setFromObject(a.root,true);
    assert.ok(!box.isEmpty()&&box.min.y>-.002&&box.max.y<.35);
    let disposed=0;
    b.root.traverse(o=>o.geometry?.addEventListener('dispose',()=>disposed++));
    a.dispose();assert.equal(disposed,0);b.dispose();assert.ok(disposed>0);
    const scene=new Scene(),view=wardenView(k);scene.add(view.root);
    view.dispose();assert.equal(scene.children.length,0);
  }
  assert.equal(unique.size,4);
});

test('Mounted Q keeps its world scale on floors, walls and ceilings',()=>{
  for(const normal of [new Vector3(0,1,0),new Vector3(1,0,0),new Vector3(0,-1,0)]){
    const cast={kind:'interceptor',key:'Q',x:0,y:0,z:0,normal,age:0,activateAt:1};
    const field=fieldDevice(cast,()=>0),model=field.getObjectByName('Warden_Q');
    for(cast.age of [0,.75,2]){
      field.userData.animate(.016);
      const scale=model.getWorldScale(new Vector3());
      assert.ok(scale.distanceTo(new Vector3().setScalar(metre*.01))<1e-8);
    }
    field.userData.dispose();
  }
});

test('Q waits after arming until recast and respects interval, range and capacity',()=>{
  const q=wardenView('Q');
  assert.equal(q.update({age:.74}).ready,false);
  assert.equal(q.update({age:.75}).ready,true);
  assert.equal(q.update({age:35}).on,false);
  const hits=[.1,1,1.3,1.65,2.3,3,4].map(at=>({at,to:new Vector3(at===2.3?10.5:10,0,0)}));
  const frame=age=>q.update({age,activateAt:1,hits});
  assert.equal(frame(2.5).shots,2);
  assert.equal(frame(4).shots,3);
  assert.equal(frame(9).ended,true);
  assert.equal(frame(.92).shots,0);
  q.dispose();
});

test('C follows its mounting plane, reacts on contact, and can rewind without scale drift',()=>{
  const c=wardenView('C'),targets=[new Vector3(1,.2,1)];
  c.root.rotation.x=.23;
  const frame=age=>c.update({age,targets});
  assert.equal(frame(-.1).active,false);
  assert.ok(frame(0).active);
  assert.equal(frame(.32).radius,3);
  assert.equal(frame(2.25).active,false);
  for(let i=0;i<20;i++){frame(1);frame(-1);}
  const body=c.root.getObjectByName('Warden_C');
  assert.ok(Math.abs(body.getWorldScale(new Vector3()).x-metre*.01)<1e-6);
  c.dispose();
});

test('E conceals both poles, supports early destruction and applies the timed reveal',()=>{
  const e=wardenView('E');
  assert.throws(()=>e.update({age:1,span:10.1}),RangeError);
  assert.equal(e.update({age:1,enemyDistance:2.76}).hidden,true);
  assert.equal(e.update({age:1,span:10,enemyDistance:2.75}).hidden,false);
  const frame=(age,brokenAt)=>e.update({age,triggerAt:2,brokenAt});
  assert.equal(frame(2.64).revealed,false);
  assert.equal(frame(2.65).revealed,true);
  assert.equal(frame(2.66,2.5).revealed,false);
  assert.equal(frame(4.15).revealed,false);
  e.dispose();
});

test('X counts from impact, scans to 12.5 metres, and a destroyed bomb emits no wave',()=>{
  const x=wardenView('X');
  const frame=(age,brokenAt)=>x.update({age,brokenAt});
  assert.equal(frame(-1).charging,false);
  assert(!x.root.getObjectByName('DisarmWarning'));
  assert.equal(frame(0).remaining,6);
  const ring=x.root.getObjectByName('DisarmWarning');
  assert(ring.visible);
  frame(.5,.4);
  assert(!ring.visible);
  assert.equal(frame(5.99).scanning,false);
  assert(ring.visible);
  assert.equal(frame(6).scanning,true);
  assert(!ring.visible);
  assert.equal(frame(6.625).radius,6.25);
  assert.equal(frame(7.25).radius,12.5);
  assert.equal(frame(7.25,5.99).radius,0);
  assert.equal(frame(7.25,6.01).radius,12.5);
  x.dispose();
});
