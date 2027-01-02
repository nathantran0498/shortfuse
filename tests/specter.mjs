import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpecter,specterPhase} from '../src/modes/campaign/echo-specter.js';
test('Specter cycles, fades, and accelerates only inside the window',()=>{
  for(let i=0;i<8;i++){
    const t=8*i;
    assert.equal(specterPhase(t+1.999).cloaked,false);
    assert.equal(specterPhase(t+2).cloaked,true);
    assert.equal(specterPhase(t+2.5).conceal,1);
    assert.equal(specterPhase(t+5).conceal,0);
    assert.equal(specterPhase(t+5).attackInterval,.6);
    assert.equal(specterPhase(t+4).attackInterval,.48);
    assert.equal(specterPhase(t+5).runSpeed,3.4);
    assert.ok(Math.abs(specterPhase(t+4).runSpeed-4.59)<1e-7);
  }
});
test('Alternating blade contacts are independent of frame rate across cloak exit',()=>{
  for(const fps of [1,24,60,144]){
    const a=createSpecter(),hits=[];
    assert.equal(a.step(3.35).clip,'Sprint');
    for(let i=0;i<3*fps;i++)hits.push(...a.step(1/fps,{distance:.8}).hits);
    assert.equal(hits.map(x=>x.hand).join(''),'RLRLRL');
    const expected=[3.5708,4.0508,4.5308,5.0135,5.6135,6.2135];
    assert.ok(hits.every((h,i)=>Math.abs(h.time-expected[i])<.00001));
  }
});
test('Range, walls and death stop the chain',()=>{
  const a=createSpecter();
  assert.equal(a.step(.3,{distance:.7}).hits[0].hand,'R');
  assert.equal(a.step(.8,{distance:.7,clear:false}).hits.length,0);
  assert.equal(a.step(.8,{distance:4}).hits.length,0);
  assert.equal(a.step(.35,{distance:.7}).hits[0].hand,'L');
  assert.equal(a.step(.5,{alive:false}).conceal,0);
  assert.equal(a.step(5,{distance:.7}).clip,'Fall');
  assert.equal(createSpecter().step(0,{distance:.7}).hand,'R');
});
import {createShadowknifeTrail} from '../src/modes/campaign/echo-slash.js';
import {Scene} from '../vendor/three.module.min.js';

test('Slash strip follows the active blade during both normal and cloaked attacks',()=>{
  const root=new Scene();
  const trail=createShadowknifeTrail(root);
  const events=[{hand:'R',t:.3,path:[[[0,0,0],[1,1,0]],[[1,0,0],[2,1,0]]]},
    {hand:'L',t:.9,path:[[[0,0,0],[-1,1,0]],[[-1,0,0],[-2,1,0]]]}];
  const pos=trail.mesh.geometry.attributes.position;
  for(const stealth of [false,true]){
    assert.equal(trail.sample(events,.32,1.2,stealth),'R');
    assert.ok(trail.mesh.visible);
    const tip=pos.getX(pos.count-1);
    assert.ok(tip>1.25 && tip<1.35);
    assert.equal(trail.sample(events,.92,1.2,stealth),'L');
    assert.ok(pos.getX(pos.count-1)<-1.75);
    trail.sample(events,.56,1.2,stealth);
    assert.equal(trail.mesh.visible,false);
    trail.sample(events,.32,1.2,stealth);
    assert.equal(pos.getX(pos.count-1),tip);
    trail.sample([],0,1);
    assert.equal(trail.mesh.visible,false);
  }
  trail.dispose();
  assert.equal(root.children.length,0);
});
