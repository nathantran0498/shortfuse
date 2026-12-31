import test from 'node:test';
import assert from 'node:assert/strict';
import {field,drill,trial} from '../tools/arena/coordination.mjs';
import {missionFor} from '../src/bots/bot-turn.js';
import {prepareBuy,releaseBuy,guardPost} from '../src/modes/pvp/buy-phase.js';
import {planRound} from '../src/bots/tactics.js';
import {signalFor} from '../src/bots/radio-strategy.js';
import {coordinate} from '../src/bots/squad.js';
import {distance} from '../src/maps/arena.js';
import {gates} from '../src/modes/pvp/rounds.js';

const lab=field('lab');
const keys=d=>d.calls.map(c=>c.key);
const choose=(d,site)=>d.say(site.name==='A'?3:4);
const opposite=d=>lab.layout.sites.find(s=>s!==d.order.main);
function mission(d,p,now) {
  return missionFor(p,d.order,d.bomb,d.player,lab.roster,lab.arena,now,90-now);
}

test('In ordinary Defuse a requested pivot changes real routes, clears old waypoints and keeps a dropped case retrievable',()=>{
  const d=drill(lab,4),{bots,bomb}=d;
  d.order=planRound(lab.layout,lab.roster,lab.arena,'push',1);
  const t=d.order.assignments.get(bots[0]),old=t.route;
  for(const p of bots) {p.waypoint=old[0];p.plan=1;}
  d.say(3);d.radio.tick(2,d.order,bomb,6,false);
  assert.deepEqual(keys(d),['go-a','yes']);
  assert.equal(d.order.main.name,'A');
  assert.notEqual(t.route,old);
  assert(bots.every(p=>!p.waypoint && !p.plan && d.order.assignments.get(p).site===d.order.main));
  lab.arena.setGates(null);
  const goals=bots.map(p=>mission(d,p,6));
  assert.equal(goals.filter(q=>q===bomb.position).length,1);
  assert(goals.every(q=>q===bomb.position || q.x>0));
  bomb.carrier=bots[0];
  coordinate(d.order,1,bots,[{...d.order.main,lost:0}],lab.layout.sites,7,83,bomb.carrier);
  assert.equal(d.order.main.name,'A');
});

test('One No and an actionable counter from the same bot, then V7 accepts that counter',()=>{
  const d=drill(lab,9),main=d.order.main,other=opposite(d);
  d.spot(main,3);
  choose(d,main);d.tick(1,10);d.tick(1.2,11.2);
  assert.deepEqual(keys(d),['go-'+main.name.toLowerCase(),'no','go-'+other.name.toLowerCase()]);
  assert.equal(d.calls[1].p,d.calls[2].p);
  assert.equal(d.order.main,main);
  d.say(7);d.tick(.3,11.5);d.tick(4,15.5);
  assert.equal(d.order.main,other);
  assert.equal(d.calls.length,4);
});

test('A dead responder, new command or reset cancels the follow-up. A plant takes precedence',()=>{
  for(const event of ['death','supersede','reset','plant']) {
    const d=drill(lab,9),[a,b]=lab.layout.sites;
    d.spot(a,3);d.say(3);d.tick(1,20);
    assert.equal(keys(d).at(-1),'no');
    const actor=d.calls[1].p;
    if(event==='death') {actor.hp=0;d.radio.onDeath(actor);}
    if(event==='supersede') d.say(1);
    if(event==='reset') d.radio.reset();
    if(event==='plant') d.bomb.site=a;
    d.tick(2,22);
    assert(!keys(d).includes('go-b'));
    if(event==='plant') {
      d.say(4);d.tick(1,23);d.tick(1.3,24.3);
      assert.deepEqual(keys(d).slice(-3),['go-b','no','go-a']);
      assert(d.bots.every(p=>!signalFor(p,d.bomb,25)));
    }
  }
});

test('A real site call from a bot can be accepted, declined or backed by another bot',()=>{
  for(const response of [7,8,null]) {
    const d=drill(lab,9),main=d.order.main,other=opposite(d);
    d.spot(main,2);d.tick(7,24);
    assert.equal(keys(d)[0],'go-'+other.name.toLowerCase());
    if(response) d.say(response);
    d.tick(2,26);
    assert.equal(d.order.main,response===8?main:other);
    assert.equal(d.calls.length,2);
  }
});

test('Go Mid takes connectors, Holding waits after the gate, Rushing releases the hold, and Lurk reserves the flank for the caller',()=>{
  const d=drill(lab,7),{order,bots,bomb}=d;
  d.say(5);d.tick(2);
  assert(bots.every(p=>order.assignments.get(p).lane==='mid'));
  prepareBuy(order,lab.roster,lab.arena,d.random);
  d.say(1);d.tick(2);
  lab.arena.setGates(null);
  for(const p of bots) {
    Object.assign(p,p.brain.buy.goal);
    releaseBuy(p,order.assignments.get(p));
    assert(distance(p,mission(d,p,.5))<.01);
  }
  d.say(2);d.tick(2,2);
  assert(bots.every(p=>p.brain.signal.mode==='rush' && distance(p,mission(d,p,2))>.1));
  const [flanker]=bots;
  order.assignments.get(flanker).flank=true;
  d.radio.reset();
  d.say(6);d.tick(2,24);
  assert(bots.every(p=>!order.assignments.get(p).flank));
  bomb.carrier=d.player;
  d.say(6);d.tick(2,27);
  assert.equal(keys(d).at(-1),'no');
});

test('Defense uses friendly reports only. It keeps a weak-site anchor and discards temp orders after plant',()=>{
  const d=drill(lab,9,0),[a,b]=lab.layout.sites;
  d.order.calls[1].reports.set(1,{...b,time:5});
  d.order.calls[1].reports.set(2,{...b,time:5});
  d.order.calls[0].reports.set(0,{...b,time:0});
  d.order.calls[0].reports.set(1,{...b,time:0});
  d.say(3);d.tick(1,10);
  assert.equal(keys(d).at(-1),'yes');
  const helper=d.bots.find(p=>p.brain.signal?.lane==='A');
  assert(helper);
  assert(d.bots.some(p=>d.order.assignments.get(p).lane==='B' && !p.brain.signal));
  assert(distance(mission(d,helper,10),a)<14);
  d.bomb.site=b;d.bomb.position=b;
  assert(distance(mission(d,helper,11),b)<8);
  assert(!helper.brain.signal);
});

test('The path to another entry stays entirely inside spawn until the gates go down',()=>{
  const {arena}=field('temple');
  arena.setGates(gates);
  let p={x:-16.87,z:-23.36};
  const goal={x:8.82,z:-23.75};
  assert(!arena.next(p,{x:0,z:0}));
  for(let i=0;i<30 && distance(p,goal)>.01;i++) {
    p=arena.next(p,goal);
    assert(p && p.z<gates[1]-.33);
  }
  assert(distance(p,goal)<.01);
});

test('Across maps attackers regroup, retrieve the case, stay behind barriers and have guns ready before live',()=>{
  for(const map of ['quay','bank','temple','lab','quarters']) {
    const f=field(map);
    const low=trial(f,0,445),high=trial(f,9,448);
    for(const t of [low,high]) {
      assert.equal(t.ready,4);assert.equal(t.staged,4);
      assert.equal(t.case,1);assert.equal(t.switched,1);assert.equal(t.breaches,0);
      assert(t.anchor && t.helpers);
    }
    assert(low.reply>high.reply);
    assert(high.counters>low.counters);
    assert(high.linked>low.linked);
    assert(high.proposed && !low.proposed);
  }
});

test('Defenders settle at their angles after setup and check back in time for the opening',()=>{
  const {order,bots,random}=drill(lab,9,0);
  for(const p of bots) {
    const t=order.assignments.get(p);
    Object.assign(p,t.hold);
    t.setup=2;
  }
  for(let i=0;i<900;i++) for(const p of bots) {
    const t=order.assignments.get(p);
    assert(guardPost(p,t,lab.arena,lab.roster,30-i/30,1/30,random));
    assert(p.z>gates[0]+.33);
  }
  for(const p of bots) {
    const {watch}=order.assignments.get(p);
    const yaw=p.group.rotation.y;
    assert.equal(p.duck,0);
    assert(((p.x-watch.x)*Math.sin(yaw)+(p.z-watch.z)*Math.cos(yaw))/distance(p,watch)>.98);
  }
});

test('A real plant, a low clock and a look from one enemy do not cause an impractical rotation',()=>{
  const d=drill(lab,9),[a,b]=lab.layout.sites;
  d.bomb.carrier=d.bots[0];
  Object.assign(d.bomb.carrier,b);
  d.say(3);d.tick(1,82);d.tick(1.3,83.3);
  assert.deepEqual(keys(d),['go-a','no','go-b']);
  d.radio.reset();
  d.bomb.worker=d.bomb.carrier;
  d.say(3);d.tick(2,45);
  assert.equal(keys(d).at(-1),'no');
  d.radio.reset();
  d.bomb.worker=null;d.bomb.carrier=null;
  d.spot(a,1);
  d.order.calls[1].reports.set(0,{...a,time:12});
  d.say(3);d.tick(1,12);
  assert.equal(keys(d).at(-1),'yes');
});
