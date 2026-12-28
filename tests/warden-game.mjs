import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,BoxGeometry,Mesh,Vector3} from '../vendor/three.module.min.js';
import {createArena,distance} from '../src/maps/arena.js';
import {startKit,pace,tickKit} from '../src/agents/agents.js';
import {hasPlacement} from '../src/effects/placement-view.js';
import {equipPractice} from '../src/modes/range/range-rules.js';
import {TeamDeathmatch} from '../src/modes/pvp/tdm.js';
import {createSkills,metre} from '../src/agents/skills.js';
import {interceptPoint} from '../src/agents/warden/warden.js';
import {wardenSetup} from '../src/bots/warden-bot.js';
import {prepareDefense} from '../src/bots/tactics.js';
import {teamCast,keepWeapon} from '../src/bots/bot-utility.js';
import {sequence} from '../src/bots/teamplay.js';
import {ranks} from '../src/modes/pvp/ranked.js';
import {fieldDevice} from '../src/agents/warden/warden-live.js';

const lane=[[-2,18,.2,14,4],[2,18,.2,14,4]];
function match(walls=[],mastery=.7,{architecture,...options}={}) {
  const layout={bounds:[40,40],walls,spawns:[],...options};
  const roster=['Warden','Miro','Miro'].map((hero,i)=>{
    const p={hero,team:i===1?1:0,hp:100,x:0,z:[20,14,21][i],slot:i,duck:0,ground:0,height:0,rise:0,mastery,brain:{},group:{rotation:{y:0}}};
    startKit(p,true,true);
    Object.assign(p.kit,{Q:1,C:1,X:8,wait:0});
    return p;
  });
  const [w,b,m]=roster,events=[],arena=createArena(layout,roster);
  const boxes=arena.boxes.map(r=>new Box3(new Vector3(r.left,0,r.near),new Vector3(r.right,r.height,r.far)));
  const s=createSkills({roster,layout,arena,architecture,walls:boxes,sound:id=>events.push(id),damage(){},fx(){},alert(){}});
  const step=(n,buy=false)=>{
    while(n>1e-8) {const dt=Math.min(.01,n);s.tick(dt,buy);n-=dt;}
  };
  const throwAt=(key,d=6)=>{
    assert(s.cast(w,key,0,-Math.atan2(1.45,d)));
    const o=s.owned(w,key==='X'?'disarm':'magnet');
    for(let i=0;i<200 && o.flying;i++) step(.01);
    assert(!o.flying);return o;
  };
  const site={x:0,z:14,name:'A'};
  const assignments=new Map(roster.map(p=>[p,{site,watch:site,hold:{x:p.x,z:p.z},setup:0}]));
  const order={main:site,calls:[{bots:[w,m],skill:mastery},{}],assignments};
  const act=(p,now,target=null,clue=null,kit=s,objective={})=>
    teamCast(p,order,objective,kit,arena,target,clue,now,.01,roster);
  return {s,w,b,m,step,events,roster,arena,order,act,site,throwAt};
}
function render(o) {
  const g=fieldDevice(o);
  g.userData.animate();
  g.updateMatrixWorld(true);
  g.traverse(child=>assert(child.matrixWorld.elements.every(Number.isFinite)));
  g.userData.dispose();
}

test('Q arms in buy, needs a live recast, fires three times at least 650 ms apart and expires',()=>{
  const {s,w,b,m,step}=match();
  assert(s.cast(w,'Q',0,-.72,true));
  const q=s.owned(w,'interceptor');
  assert.equal(q.hp,40);
  step(.74,true);
  assert(!s.cast(w,'Q',0,0));
  step(.01,true);
  assert(!s.cast(w,'Q',0,0,true));
  assert(s.cast(w,'Q',0,0));
  assert(!s.cast(w,'Q',0,0));
  b.hero='Scout';
  assert(s.cast(b,'C',Math.PI,0));
  const hostile=b.remote;
  assert(hostile && hostile.kind==='drone');
  step(.01);
  assert(!s.objects.has(hostile) && !b.remote);
  b.hero='Miro';
  assert(s.cast(m,'C',0,0));
  const friendly=s.owned(m,'grenade');
  for(let n=1;n<=3;n++) {
    step(n===1?.61:.62);
    b.kit.C=1;
    assert(s.cast(b,'C',Math.PI,0));
    step(.01);assert.equal(q.hits.length,n);
    step(.02);assert.equal(q.hits.length,Math.min(n+1,3));
  }
  assert(s.objects.has(friendly));
  assert(q.hits.every((hit,i)=>!i || hit.at-q.hits[i-1].at>=.65-1e-8));
  render(q);
  step(6.1);
  assert(!s.objects.has(q));
  for(const kind of ['warp','laser','reflect','perfume','smoke','sandwall','sandstorm','cyclone'])
    assert.equal(interceptPoint({kind}),undefined);
});

test('C binds only enemies present at floor impact and releases on time',()=>{
  const {s,w,b,m,step,throwAt,arena}=match();
  assert(!hasPlacement('magnet'));
  for(const kind of ['interceptor','gate','disarm']) assert(hasPlacement(kind));
  m.z=b.z;m.x=-1;
  assert(!s.cast(w,'C',0,0,true));
  const o=throwAt('C');
  assert.equal(o.radius,3*metre);
  assert(o.bound.has(b) && !o.bound.has(m));
  render(o);
  arena.move(b,7,0);
  assert(distance(o,b)<=o.radius+1e-7);
  b.x=10;step(.01);
  assert(distance(o,b)<=o.radius+1e-7);
  step(2.24);
  assert(!s.objects.has(o) && !b.kit.bindings.size);
  arena.move(b,1,0);
  assert(distance(o,b)>o.radius);
});

test('E needs two walls, hides, trips on the first crossing, and either 40 HP end cancels detection',()=>{
  for(const destroy of [null,'main','partner']) {
    const {s,w,b,step}=match(lane);
    assert(!s.cast(w,'E',0,-.3,true));
    assert(s.cast(w,'E',Math.PI/2,-.3,true));
    const g=s.owned(w,'gate');
    assert.equal(w.kit.cooldown,0);
    assert.equal(g.partner.hp,40);assert.equal(g.hp,40);
    step(1,true);render(g);
    assert(!s.detectable(g,b.team,b));
    b.z=19;step(.01);b.z=21;step(.01);
    assert.equal(pace(b),.5);assert(g.trigger);
    step(.64);
    assert(!b.kit.reveal);
    assert.equal(w.kit.cooldown,0);
    if(destroy) s.hitObject(destroy==='main'?g:g.partner,40,b.team);
    step(.01);
    assert.equal(b.kit.reveal,destroy?0:1.5);
    assert(!s.objects.has(g) && !s.objects.has(g.partner));
    assert.equal(w.kit.cooldown,destroy?44.99:45);
    assert.equal(w.kit.E,0);
  }
});

test('E stays spent until the gate breaks, then refills once on the mode clock',()=>{
  for(const seconds of [45,20,1]) {
    const {s,w,b,step}=match(lane);
    if(seconds===1) equipPractice(w,'Warden');
    if(seconds===20) {
      w.guns={};
      new TeamDeathmatch().spawn(w);
    }
    assert(s.cast(w,'E',Math.PI/2,-.3));
    const g=s.owned(w,'gate');
    s.hitObject(g,39,b.team);
    s.hitObject(g.partner,40,w.team);
    step(46);
    assert.equal(w.kit.E,0);
    assert.equal(w.kit.cooldown,0);
    assert.deepEqual(w.kit.refills?.E??[],[]);
    assert(!s.cast(w,'E',Math.PI/2,-.3));
    s.hitObject(g.partner,40,b.team);
    assert(!s.objects.has(g));
    if(w.kit.refills) assert.deepEqual(w.kit.refills.E,[seconds]);
    else assert.equal(w.kit.cooldown,seconds);
    tickKit(w,seconds-.01);assert.equal(w.kit.E,0);
    tickKit(w,.01);assert.equal(w.kit.E,1);
    assert(s.cast(w,'E',Math.PI/2,-.3));
  }
});

test('E refunds either endpoint during buy without starting a cooldown or leaking a timer into the next round',()=>{
  const {s,w}=match(lane);
  for(const side of ['main','partner']) {
    assert(s.cast(w,'E',Math.PI/2,-.3,true));
    const g=s.owned(w,'gate');
    s.remove(side==='main'?g:g.partner,true);
    assert.equal(w.kit.E,1);
    assert.equal(w.kit.cooldown,0);
    assert.equal(w.kit.placed.E,0);
    assert.equal(s.objects.size,0);
  }
  assert(s.cast(w,'E',Math.PI/2,-.3,true));
  s.endRound();
  assert.equal(w.kit.cooldown,0);
});

test('X has exactly 100 HP. A final hostile point of damage at 5.99 seconds cancels everything',()=>{
  const {s,w,b,step,events,throwAt}=match();
  assert(!s.cast(w,'X',0,0,true));
  const x=throwAt('X');
  assert.equal(x.hp,100);assert.equal(x.radius,12.5*metre);
  s.hitObject(x,200,w.team);
  assert.equal(x.hp,100);
  s.hitObject(x,99,b.team);
  step(5.99);render(x);
  assert.equal(x.hp,1);assert(b.kit.disarmWarning>0);
  s.hitObject(x,1,b.team);
  assert.equal(b.kit.disarmWarning,0);
  step(4);
  assert(!s.objects.has(x) && !events.includes('wd-pulse') && !b.kit.disarmed && !b.kit.reveal);
});

test('X sticks to a wall, warns through it, scans enemies only, switches to secondary and unlocks after 8s',()=>{
  const {s,b,m,step,throwAt}=match([[0,17,8,.1,4]]);
  b.guns={2:{}};b.motion={slot:1,equip(slot){this.slot=slot;}};
  const o=throwAt('X',12);
  assert(o.z>17 && o.y>.6);
  step(5.99);assert(b.kit.disarmWarning && !m.kit.disarmWarning);
  step(.02);assert(!b.kit.disarmed && !o.box);
  step(.4);assert(b.kit.disarmed>7.8 && b.kit.reveal>1.8 && !m.kit.disarmed);
  assert.equal(b.motion.slot,2);render(o);
  step(8);assert(!s.objects.has(o) && !b.kit.disarmed);
});

test('All ten ranks place Q/E, trigger Q under fire, and use real C/X charges from cover',()=>{
  const reactions=[];
  for(const [i,rank] of ranks.entries()) {
    const {s,w,b,order,act,step,site}=match(lane,i/9);
    const task=order.assignments.get(w);
    prepareDefense(w,task,s,.01);prepareDefense(w,task,s,2);
    const q=s.owned(w,'interceptor');
    assert(q && s.owned(w,'gate'),rank);
    step(.9,true);
    for(let t=0;t<60 && q.activateAt==null;t++) {
      act(w,t*.01,b,null,keepWeapon(s));step(.01);
    }
    assert(q.activateAt!=null && w.kit.C && w.kit.X,rank);
    reactions.push(q.activateAt);
    act(w,1,null,site);assert(s.owned(w,'disarm'),rank);
    step(2);
    act(w,3,null,site);assert(s.owned(w,'magnet'),rank);
    s.endRound();assert.equal(s.objects.size,0);
  }
  assert(reactions.every((t,i)=>!i || t<reactions[i-1]));
});

test('Higher ranks coordinate a bind before Miro damage, react to human fields, and press with the sweep',()=>{
  for(const level of [.1,.9]) {
    const {s,w,m,act,step,site,order,throwAt}=match([],level);
    const c=order.calls[0];
    sequence(c,order,site,null,1);
    if(level>.5) assert.deepEqual(c.combo.slots.map(a=>a.actor.hero),['Warden','Miro']);
    else assert(!c.combo);
    c.combo=null;
    throwAt('C');
    act(m,1);
    assert.equal(!!s.owned(m,'grenade'),level>.5);
    throwAt('X');step(5.9);
    act(m,7);
    assert.equal(c.pressUntil>7,level>.5);
    w.hp=0;s.onDeath(w);s.clear();
    assert(!s.objects.size);
  }
});

test('Interception respects cover, the active timeout and death outages of both linked endpoints',()=>{
  const {s,w,b,step}=match([...lane,[0,16,6,.2,4]]);
  assert(s.cast(w,'Q',0,-.72,true));
  assert(s.cast(w,'E',Math.PI/2,-.35,true));
  const q=s.owned(w,'interceptor'),gate=s.owned(w,'gate');
  step(1,true);
  assert(s.cast(w,'Q',0,0));
  assert(s.cast(b,'C',Math.PI,0));
  step(.04);
  assert(!q.hits.length);
  q.disabled=10;
  step(8);
  assert(!s.objects.has(q));
  w.hp=0;s.onDeath(w);
  for(const o of [gate,gate.partner]) {
    assert.equal(o.disabled,Infinity);
    assert(s.detectable(o,b.team,b));
  }
  b.z=20;step(1);assert(!b.kit.gateSlow && !b.kit.reveal);
  s.onRespawn(w);
  assert(!s.objects.has(gate) && !s.objects.has(gate.partner));
});

test('Vitra absorbs the first magnetic debuff, and cleanup leaves no stale fields on the next life',()=>{
  const {b,throwAt,s,step}=match();
  b.hero='Vitra';b.kit.reflect=8;
  const field=throwAt('C');
  assert(!b.kit.reflect && !field.bound.has(b));
  b.kit.reflect=8;
  throwAt('X');
  step(6.3);
  assert(!b.kit.disarmed && b.kit.reveal>0);
  s.clear();
  assert(!s.objects.size && !b.kit.bindings && !b.kit.disarmWarning);
});

test('Q mounts flush on a floor, wall or ceiling with the hitbox and emitter on the exposed side',()=>{
  for(const [walls,pitch,normal] of [
    [[],-Math.PI/2,new Vector3(0,1,0)],
    [[[0,16,5,.2,4]],0,new Vector3(0,0,1)],
    [[],Math.PI/2,new Vector3(0,-1,0)]
  ]) {
    const {s,w,b,step}=match(walls,.7,{overhead:()=>4});
    const hint=s.preview(w,'interceptor',0,pitch,true);
    assert(hint.valid && hint.at.normal.distanceTo(normal)<1e-6);
    assert(s.cast(w,'Q',0,pitch,true));
    const q=s.owned(w,'interceptor');
    assert(q.box.getCenter(new Vector3()).distanceTo(new Vector3().copy(hint.at).addScaledVector(normal,.14))<1e-6);
    step(.8);
    assert(s.cast(w,'Q',0,0));
    b.z=18;
    assert(s.cast(b,'C',Math.PI,0));
    step(.02);
    assert.equal(q.hits.length,1);
    const g=fieldDevice(q);
    g.userData.animate(.01,b);
    assert(new Vector3(0,1,0).applyQuaternion(g.quaternion).distanceTo(normal)<1e-6);
    g.userData.dispose();
  }
});

test('Q follows slanted mesh normals and rejects unsupported edges and surfaces beyond 7 m',()=>{
  const architecture=new Mesh(new BoxGeometry(4,4,.2));
  architecture.position.set(0,1.6,16);
  architecture.rotation.x=.33;
  architecture.updateMatrixWorld();
  const {s,w}=match([],.7,{architecture});
  const hint=s.preview(w,'interceptor',0,0);
  assert(hint.valid && hint.at.normal.distanceTo(new Vector3(0,0,1).applyQuaternion(architecture.quaternion))<1e-6);
  for(const [d,width,valid] of [[7*metre,4,true],[7*metre+.01,4,false],[2,.18,false]]) {
    const {s,w}=match([[0,20-d-.1,width,.2,4]]);
    assert.equal(s.preview(w,'interceptor',0,0).valid,valid);
    assert.equal(!!s.cast(w,'Q',0,0),valid);
    if(!valid) assert.equal(w.kit.Q,1);
  }
});

test('E can reach a wall at 12 m and span up to 10 m across the lane',()=>{
  for(const [d,span,valid] of [[12*metre,10*metre,true],[8,7*metre,true],[12*metre+.01,4,false],[8,10*metre+.01,false]]) {
    const {s,w}=match([[-2,11,.2,18,4],[span-1.8,11,.2,18,4]]);
    const yaw=Math.asin(1.9/d);
    assert.equal(s.preview(w,'gate',yaw,0).valid,valid);
    assert.equal(!!s.cast(w,'E',yaw,0),valid);
    if(valid) {
      const g=s.owned(w,'gate');
      assert(Math.abs(g.span-span/metre)<1e-6);
      render(g);
    }
  }
});

test('Warden can line up a gate on two narrow pillars 10 m apart and catch a crossing at the far end',()=>{
  const half=5*metre;
  const {w,b,s,step,site}=match([[-half-.1,14,.2,.5,4],[half+.1,14,.2,.5,4]],1);
  assert(wardenSetup(w,s,site,'E'));
  const g=s.owned(w,'gate');
  assert(Math.abs(g.span-10)<1e-6);
  b.x=half-.4;b.z=13;
  step(.5);
  b.z=15;step(.01);
  assert.equal(g.target,b);
  assert(b.kit.gateSlow);
});

test('X warning follows the ground at the 12.5 m scan boundary even on a wall',()=>{
  const {w,b,throwAt}=match([[0,17,8,.1,4]]);
  const o=throwAt('X',12),ground=(x,z)=>.08*x+.02*z;
  const g=fieldDevice(o,ground);
  g.userData.animate(.01,b);
  g.updateMatrixWorld(true);
  const ring=g.getObjectByName('DisarmWarning'),u=ring.material.uniforms;
  assert(ring.visible && u.danger.value===1 && u.urgency.value===0);
  for(let i=1;i<ring.geometry.attributes.position.count;i+=3) {
    const p=new Vector3().fromBufferAttribute(ring.geometry.attributes.position,i).applyMatrix4(ring.matrixWorld);
    p.y-=.024*metre;
    assert(Math.abs(p.y-ground(p.x,p.z))<.001);
    assert(Math.abs(p.distanceTo(o)-12.5*metre)<.002);
  }
  o.age=5;g.userData.animate(.01,w);
  assert(u.urgency.value===1 && u.danger.value===0);
  o.age=6;g.userData.animate(.01,w);
  assert(!ring.visible);
  g.userData.dispose();
});

test('Ranked sentries use an overhead choke when it covers the lane, and intercept real incoming grenades',()=>{
  let previous=Infinity;
  for(const [i,rank] of ranks.entries()) {
    const {w,b,s,site,act,step,order}=match(lane,i/9,{canopies:[[0,16,4,6,4.15,4]]});
    const task=order.assignments.get(w);
    task.door={edge:site,smoke:{x:0,z:11}};
    prepareDefense(w,task,s,.01);
    const q=s.owned(w,'interceptor');
    assert(q && s.canIntercept(q,new Vector3(0,1.35,14)),rank);
    if(i>=6) assert(q.normal.y<-.8,rank);
    if(!i) assert(q.normal.y>=0,rank);
    step(.9,true);
    let ticks=0;
    while(q.activateAt==null && ticks<60) act(w,++ticks*.01,b,null,keepWeapon(s));
    assert(ticks<previous,rank);
    previous=ticks;
    assert(s.cast(b,'C',Math.PI,0));
    step(.02);
    assert.equal(q.hits.length,1,rank);
    assert(!s.owned(b,'grenade'));
  }
});

test('Warden passes over unreachable or occluded ceilings and keeps a useful alternate mount',()=>{
  for(const roof of [[],[[0,16,4,6,12.3,12]],[[0,16,4,6,4.15,4]]]) {
    const {s,w,site}=match(lane,1,{canopies:roof,occludes:start=>start.y>3.5});
    assert(wardenSetup(w,s,site,'Q',true));
    const q=s.owned(w,'interceptor');
    assert(q.normal.y>=0 && s.canIntercept(q,new Vector3(0,1.6,14)));
  }
});
