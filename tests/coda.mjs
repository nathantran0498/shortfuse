import test from 'node:test';
import assert from 'node:assert/strict';
import {startKit,purchaseSkill} from '../agents.js';
import {Box3,Vector3} from '../vendor/three.module.min.js';
import {createSkills,metre} from '../skills.js';
import {createArena} from '../arena.js';
import {heldCoda,codaView} from '../coda-devices.js';

function match(onDetect) {
  const layout={bounds:[40,40],walls:[],spawns:[]},arena=createArena(layout);
  const roster=['Coda','Scout','Miro','Bastion'].map((hero,i)=>{
    const p={hero,slot:i,team:i===0||i===3?0:1,x:0,z:-i*6,height:0,duck:0,hp:100,cash:800};
    startKit(p,true,true);return p;
  });
  const [p,b,c,ally]=roster;
  purchaseSkill(p,'Q');purchaseSkill(p,'Q');purchaseSkill(p,'C');p.kit.X=8;
  const walls=[],sounds=[];
  const s=createSkills({roster,arena,layout,walls,onDetect,sound:(k,o)=>sounds.push([k,o]),fx(){},alert(){}});
  const tick=t=>{while(t>1e-8){s.tick(Math.min(t,.01),false);t-=.01;}};
  function cast(k,pitch=0,short=false) {
    assert(s.cast(p,k,0,pitch,false,null,short));
    const o=[...s.objects].at(-1);
    const hand=heldCoda(o.kind),shown=codaView(o);
    shown.userData.animate(.01,p);
    for(const view of [hand,shown]) {
      view.updateMatrixWorld(true);
      view.traverse(m=>assert(m.matrixWorld.elements.every(Number.isFinite)));
      view.userData.dispose();
    }
    return o;
  }
  return {p,b,c,ally,s,walls,sounds,cast,tick};
}
test('Coda Q, C and X are unavailable during setup. The decoy can stop early without consuming another charge',()=>{
  const {s,p,sounds,cast,tick,walls}=match();
  for(const key of 'QCX') assert(!s.cast(p,key,0,-.3,true));
  assert.equal(p.cash,100);
  const disc=cast('Q');tick(.5);
  assert.equal(sounds.filter(([k,o])=>k==='step'&&o===disc).length,3);
  assert(s.cast(p,'Q',0,0));assert.equal(p.kit.Q,1);assert(!s.objects.size);
  walls.push(new Box3(new Vector3(-2,0,-4),new Vector3(2,2,-3)));
  const second=cast('Q');tick(1);
  assert(!s.objects.size && second.z>=-3);
});
test('Dò Âm arms after attachment, only hears live opponents, freezes pings, expires and recharges',()=>{
  const {s,p,b,ally,cast,tick}=match();
  const o=cast('E',-.5);
  tick(o.path.impact+1.24);
  s.listen('shot',b);assert(!s.pings.size);
  tick(.01);assert(o.active);
  s.listen('step',ally);s.listen('step',{...b});s.listen('jump',b);assert(!s.pings.size);
  s.listen('suppressed',b);b.x=1;s.listen('land',b);
  assert.equal(s.pings.size,1);assert.equal([...s.pings][0].x,0);
  tick(1);assert(!s.pings.size);
  b.height=14;s.listen('step',b);assert(!s.pings.size);
  b.height=0;s.listen('step',b);assert.equal(s.pings.size,1);
  tick(7);assert(!s.objects.size);assert.equal(p.kit.cooldown,45);
  tick(45);assert.equal(p.kit.E,1);
  const next=cast('E',-.5);tick(.2);s.hitObject(next,20);assert.equal(p.kit.cooldown,45);
});
test('Ngắt Mạch respects cover, enemy ownership, armed fuses and range, and disconnects cameras',()=>{
  const {s,b,ally,cast,tick,walls}=match();
  const o=cast('C',0,true),at=o.path.path.at(-1).position;
  function device(kind,x,owner=b) {
    const point=at.clone();point.x+=x;
    const e={kind,owner,...point,age:1,box:new Box3().setFromCenterAndSize(point,new Vector3(.2,.2,.2))};
    s.objects.add(e);return e;
  }
  tick(o.path.fuseAt-.005);
  const cam=b.remote=device('camera',2),friend=device('camera',3,ally),far=device('camera',12.01*metre);
  const hidden=device('camera',-4),fused=device('alarm',1),edge=device('camera',12*metre);
  fused.trigger=3;
  walls.push(new Box3(new Vector3(-3,0,-25),new Vector3(-2,4,0)));
  tick(.01);
  assert.equal(b.remote,null);assert.equal(cam.disabled,4);assert.equal(edge.disabled,4);
  for(const e of [friend,far,hidden,fused]) assert(!e.disabled);
  s.objects.delete(fused);tick(4.01);assert.equal(cam.disabled,0);
});
test('Dư Chấn records only the initial cone, penetrates cover and allows dodging the marked floor',()=>{
  const {p,b,c,s,ally,cast,tick,walls}=match();
  walls.push(new Box3(new Vector3(-2,0,-4),new Vector3(2,2,-3)));
  c.height=3;
  const o=cast('X');assert.equal(p.kit.X,0);assert.equal(o.marks.length,1);
  b.x=8;c.height=0;c.z=ally.z=-6;
  tick(1.49);assert(!c.kit.stun);tick(.01);
  assert.equal(c.kit.stun,2.25);assert.equal(c.hp,100);assert(!b.kit.stun && !ally.kit.stun);
  assert(!s.objects.size);
});

test('A real bot landing emits a positional sound to the opposing sensor',async()=>{
  const {advanceJump}=await import('../movement.js');
  const {b,s,tick,cast}=match();
  cast('E',-.5);tick(1.6);
  b.height=.05;b.rise=-.9;
  advanceJump(b,.1,{play:(kind,slot,source)=>s.listen(kind,source)},b);
  assert.equal(s.pings.size,1);
  assert.equal([...s.pings][0].slot,b.slot);
});

test('Coda reports only the first live enemy ping per sensor, across targets and signal interruptions',()=>{
  const calls=[];
  const {p,b,c,ally,s,cast,tick}=match((owner,key)=>calls.push([owner,key]));
  const sensor=cast('E',-.5);
  s.listen('shot',b);tick(1.6);
  s.listen('step',ally);s.listen('jump',b);assert.equal(calls.length,0);
  s.listen('step',b);s.listen('shot',c);assert.deepEqual(calls,[[p,'e-first-detect']]);
  sensor.disabled=.4;tick(1.1);s.listen('shot',b);assert.equal(calls.length,1);
  tick(54);cast('E',-.5);tick(1.6);s.listen('land',b);
  assert.deepEqual(calls,[[p,'e-first-detect'],[p,'e-first-detect']]);
});

test('Coda can pre-arm or recall E on either side, never across the gate or at the expense of live time',()=>{
  for(const team of [0,1]) {
    const {p,b,s,tick}=match();
    const yaw=team?Math.PI:0;
    p.team=team;p.z=team?-28:16;
    b.team=1-team;b.z=p.z;
    assert(!s.cast(p,'E',yaw,-.15,true));
    assert.equal(p.kit.E,1);
    assert(s.cast(p,'E',yaw,-.5,true));
    const first=s.owned(p,'sensor');
    const view={position:new Vector3(0,1.63,p.z),getWorldDirection:()=>new Vector3(0,0,team?1:-1)};
    assert(!s.recallable(p,view));
    s.tick(.3,true);
    assert.equal(s.recallable(p,view),first);
    s.remove(first,true);assert.equal(p.kit.E,1);assert.equal(p.kit.placed.E,0);
    assert(s.cast(p,'E',yaw,-.5,true));
    const o=s.owned(p,'sensor');
    s.tick(o.path.ready-.01,true);assert(!o.active);
    s.tick(29,true);assert(o.active);s.listen('step',b);assert.equal(s.pings.size,0);
    tick(.1);assert.equal(p.kit.placed.E,0);s.listen('step',b);assert.equal(s.pings.size,1);
    tick(7.89);assert(o.active);tick(.01);assert(!s.objects.size);assert.equal(p.kit.cooldown,45);
  }
});
