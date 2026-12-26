import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from '../vendor/three.module.min.js';
import {createArena,distance} from '../arena.js';
import {startKit,pace} from '../agents.js';
import {createSkills,metre} from '../skills.js';
import {interceptPoint} from '../warden.js';
import {prepareDefense} from '../tactics.js';
import {teamCast,keepWeapon} from '../bot-utility.js';
import {sequence} from '../teamplay.js';
import {ranks} from '../ranked.js';
import {fieldDevice} from '../warden-live.js';

const lane=[[-2,18,.2,14,4],[2,18,.2,14,4]];
function match(walls=[],mastery=.7) {
  const layout={bounds:[40,40],walls,spawns:[]};
  const roster=['Warden','Miro','Miro'].map((hero,i)=>{
    const p={hero,team:i===1?1:0,hp:100,x:0,z:[20,14,21][i],slot:i,duck:0,ground:0,height:0,rise:0,mastery,brain:{},group:{rotation:{y:0}}};
    startKit(p,true,true);
    Object.assign(p.kit,{Q:1,C:1,X:8,wait:0});
    return p;
  });
  const [w,b,m]=roster,events=[],arena=createArena(layout,roster);
  const boxes=arena.boxes.map(r=>new Box3(new Vector3(r.left,0,r.near),new Vector3(r.right,r.height,r.far)));
  const s=createSkills({roster,layout,arena,walls:boxes,sound:id=>events.push(id),damage(){},fx(){},alert(){}});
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
    assert.equal(w.kit.cooldown,45);
    assert.equal(g.partner.hp,40);assert.equal(g.hp,40);
    step(1,true);render(g);
    assert(!s.detectable(g,b.team,b));
    b.z=19;step(.01);b.z=21;step(.01);
    assert.equal(pace(b),.5);assert(g.trigger);
    step(.64);
    assert(!b.kit.reveal);
    if(destroy) s.hitObject(destroy==='main'?g:g.partner,40,b.team);
    step(.01);
    assert.equal(b.kit.reveal,destroy?0:1.5);
    assert(!s.objects.has(g) && !s.objects.has(g.partner));
  }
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
