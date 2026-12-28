import test from 'node:test';
import assert from 'node:assert/strict';
import {effectFraction} from '../src/effects/status-effects.js';
import {startKit,purchaseSkill} from '../src/agents/agents.js';
import {Box3,Vector3} from '../vendor/three.module.min.js';
import {createSkills,metre} from '../src/agents/skills.js';
import {createArena} from '../src/maps/arena.js';
import {heldCoda,codaView} from '../src/agents/coda/coda-devices.js';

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
test('Dò Âm arms after attachment, only hears live opponents, keeps listening and recharges only after destruction',()=>{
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
  tick(7);assert(s.objects.has(o) && o.active);
  s.hitObject(o,39,1-o.owner.team);
  s.tick(120,false);
  assert.equal(o.hp,1);assert.equal(p.kit.cooldown,0);assert.equal(p.kit.E,0);
  s.listen('shot',b);assert.equal(s.pings.size,1);
  s.hitObject(o,1,1-o.owner.team);assert(!s.objects.size);assert.equal(p.kit.cooldown,45);
  tick(1);s.listen('step',b);assert(!s.pings.size);
  tick(44);assert.equal(p.kit.E,1);
  const next=cast('E',-.5);tick(.2);s.hitObject(next,40,1-next.owner.team);assert.equal(p.kit.cooldown,45);
});
test('Decoy rolls 18 m on open ground, without extending hearing range',()=>{
  const {cast,tick,s,b}=match();
  const disc=cast('Q');
  tick(2.7);assert(s.objects.has(disc));
  tick(.1);assert(!s.objects.has(disc));assert(Math.abs(disc.z+18*metre)<1e-7);
  const sensor=cast('E',-.5);tick(1.6);
  b.z=sensor.z-12.1*metre;s.listen('step',b);assert(!s.pings.size);
});
test('Ngắt Mạch travels in 3D, respects cover, allies, triggered fuses and cuts camera control',()=>{
  const {s,b,ally,cast,tick,walls}=match();
  const o=cast('C',0,true),at=o.path.path.at(-1).position;
  function device(kind,x,owner=b,y=0) {
    const point=at.clone();point.x+=x*metre;point.y+=y*metre;
    const e={kind,owner,...point,age:2,box:new Box3().setFromCenterAndSize(point,new Vector3(.2,.2,.2))};
    s.objects.add(e);return e;
  }
  tick(o.path.fuseAt-.005);
  const cam=b.remote=device('camera',2),friend=device('camera',3,ally),far=device('camera',7.501);
  const hidden=device('camera',-4),fused=device('alarm',1),edge=device('trap',7.5);
  const high=device('camera',6,b,4.51),inside=device('camera',6,b,4.49);
  fused.trigger=4;
  walls.push(new Box3(new Vector3(-3,0,-25),new Vector3(-2,4,0)));
  tick(.155);assert.equal(b.remote,cam);assert(!cam.disabled);
  tick(.01);assert.equal(b.remote,null);assert(Math.abs(cam.disabled-4)<1e-7);
  tick(.43);assert(!edge.disabled);assert(!s.detectable(edge,0,at));
  const late=device('camera',1);
  tick(.01);assert(Math.abs(edge.disabled-4)<1e-7);assert(inside.disabled);
  for(const e of [friend,far,hidden,fused,high,late]) assert(!e.disabled);
  s.objects.delete(fused);
  tick(3.57);assert.equal(cam.disabled,0);assert(edge.disabled && s.detectable(edge,0,at));
  tick(.43);assert.equal(edge.disabled,0);assert(s.detectable(edge,0,at));
  tick(1.24);assert(s.detectable(edge,0,at));
  tick(.01);assert(!s.detectable(edge,0,at));assert(!s.blasts.size);
});
test('Disabled sensor re-opens on its mount, resumes listening indefinitely and cancels locks',()=>{
  const {s,cast,tick,b,p}=match();
  const sensor=cast('E',-.5);tick(sensor.path.ready+2);
  sensor.owner=b;
  const pulse=cast('C',-.5,true);
  const pump={kind:'atomizer',owner:b,age:2,box:sensor.box,locks:new Map([[p,{}]]),base:0,...sensor.path.mount};
  s.objects.add(pump);
  const dist=sensor.box.getCenter(new Vector3()).distanceTo(pulse.path.path.at(-1).position);
  const contact=pulse.path.fuseAt+.6*dist/(7.5*metre);
  tick(contact+.002);
  assert(sensor.disabled && !sensor.active && !pump.locks.size);
  tick(3.999);assert(!sensor.disabled && !sensor.active && pump.age<.01);
  assert(sensor.state.position.distanceTo(sensor.path.mount)<1e-6);
  tick(1.24);assert(!sensor.active);
  tick(.01);assert(sensor.active);
  tick(12);assert(s.objects.has(sensor) && sensor.active);
  s.listen('shot',p);assert.equal(s.pings.size,1);
});
test('Dư Chấn records only the initial cone, penetrates cover and allows dodging the marked floor',()=>{
  const {p,b,c,s,ally,cast,tick,walls}=match();
  walls.push(new Box3(new Vector3(-2,0,-4),new Vector3(2,2,-3)));
  c.height=3;
  const o=cast('X');assert.equal(p.kit.X,0);assert.equal(o.marks.length,1);
  b.x=8;c.height=0;c.z=ally.z=-6;
  tick(1.49);assert(!c.kit.stun);tick(.01);
  assert.equal(c.kit.stun,2.25);assert.equal(c.hp,100);assert(!b.kit.stun);assert.equal(ally.kit.stun,2.25);assert(!p.kit.stun);
  assert(!s.objects.size);
});

test('A real bot landing emits a positional sound to the opposing sensor',async()=>{
  const {advanceJump}=await import('../src/core/movement.js');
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
  tick(54);s.listen('land',b);assert.equal(calls.length,1);
  s.hitObject(sensor,40,1-sensor.owner.team);tick(45);cast('E',-.5);tick(1.6);s.listen('land',b);
  assert.deepEqual(calls,[[p,'e-first-detect'],[p,'e-first-detect']]);
});

test('Coda can pre-arm or recall E on either side, without listening through the barrier',()=>{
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
    tick(9);assert(o.active && s.objects.has(o));assert.equal(p.kit.cooldown,0);
    s.endRound();assert(!s.objects.size && !s.pings.size);
  }
});
test('Dư Chấn previews no targets, then fixes the origin, direction and floor marks until detonation',()=>{
  const {s,p,b,tick,cast}=match();
  const preview=s.preview(p,'aftershock',0,0);
  assert(preview.valid && !('marks' in preview));
  b.x=15;
  assert.deepEqual(s.preview(p,'aftershock',0,0),preview);
  assert(!s.preview(p,'aftershock',0,0,true).valid);
  b.x=0;
  const o=cast('X');
  assert.equal(p.kit.channel,1.5);
  assert.equal(effectFraction(p,'channel'),1);
  assert.equal(o.radius,2.5*metre);
  b.x=9;p.yaw=1.6;
  tick(1.49);
  assert(!s.cast(p,'Q',0,0));
  assert(p.kit.channel>0 && !b.kit.stun);
  assert.equal(o.marks[0].x,0);
  assert.equal(o.yaw,0);
  tick(.01);
  assert.equal(p.kit.channel,0);
  assert(!s.objects.has(o) && !b.kit.stun);
  assert(s.cast(p,'Q',0,0));
});
test('Death, kit replacement and round end cancel the pulse and free Coda',()=>{
  for(const stop of ['death','replace','end']) {
    const {s,p,b,cast,tick,sounds}=match(),o=cast('X'),old=p.kit;
    tick(.6);
    if(stop==='death') p.hp=0;
    if(stop==='replace') startKit(p,true,true);
    if(stop==='end') s.endRound();
    tick(1);
    assert(!s.objects.has(o) && !b.kit.stun,stop);
    assert.equal(old.channel,0);
    assert(!sounds.some(([key])=>key==='boom'));
  }
});
test('Coda releases C and E in front of the lens and rejoins the simulation by first impact',()=>{
  for(const key of ['C','E']) {
    const {cast,tick}=match(),o=cast(key,-.3);
    const device=codaView(o);
    device.userData.animate();
    assert(device.position.z<-.3);
    assert.equal(Math.abs(o.z),0);
    const contact=key==='C'?o.path.hits[0].time:o.path.impact;
    tick(contact);
    device.userData.animate();
    assert(device.position.distanceTo(o)<1e-6);
    device.userData.dispose();
  }
});

test('Dư Chấn does not mark teammates or stun them after leaving the marked zone',()=>{
  const {ally,b,c,cast,tick}=match();
  b.z=ally.z=-5;c.z=6;
  const marks=cast('X').marks;
  assert.equal(marks.length,1);
  tick(1.44);ally.x=10;tick(.06);
  assert(!ally.kit.stun && b.kit.stun);
});
