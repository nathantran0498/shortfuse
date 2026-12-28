import test from 'node:test';
import assert from 'node:assert/strict';
import {createArena,distance} from '../src/maps/arena.js';
import {createBrain,laneVelocity,moveBot} from '../src/bots/bot-ai.js';
import {missionFor,shouldWork} from '../src/bots/bot-turn.js';
import {Objective} from '../src/modes/pvp/objective.js';
import {coordinate,updateApproach,rethinkEntry} from '../src/bots/squad.js';

const bot=(slot,x,z)=>({team:1,slot,hp:100,x,z,ground:0,height:0,brain:createBrain(),kit:{},mastery:.9});
function setup() {
  const a={name:'A',x:15,z:18},b={name:'B',x:-15,z:18},p=bot(1,15,0);
  const layout={sites:[a,b],bomb:[15,0],walls:[],bounds:[35,35]};
  const arena=createArena(layout,[p]),bomb=new Objective(layout,arena);
  bomb.carrier=p;
  const approach=(site,mid)=>mid?[{x:6,z:3},{x:6,z:15}]:[{x:15,z:10}];
  const task={route:approach(a,false),site:a,index:0};
  const order={main:a,approach,squads:[{}, {review:0,commitUntil:14}],assignments:new Map([[p,task]])};
  return {a,b,p,bomb,order,task,arena};
}
test('Plant from the edge of the painted site, even with a stale order elsewhere',()=>{
  const {p,bomb,order,arena,b,a}=setup();
  p.x=12.1;p.z=15.1;p.brain.signal={goal:b,until:32};
  assert.equal(missionFor(p,order,bomb,null,[p],arena,20,65),a);
  assert.equal(shouldWork(p,bomb,b,20,65),true);
  assert.equal(bomb.hold(p,4),'planted');
});
test('A cleared approach overrides a stalled rotation and a recent casualty',()=>{
  const {p,bomb,order,a}=setup();
  p.z=8;p.brain.loss={...a,time:17};
  order.squads[1].since=15;
  updateApproach(order,[p],new Map([[0,{...a,lost:2}]]),bomb,18);
  coordinate(order,1,[p],[{x:15,z:6,lost:.1}],bomb.layout.sites,18,72,p);
  assert.equal(order.squads[1].plantSite,a);
  assert.equal(order.main,a);
});
test('A failed radio plan is rerouted through a safer connector before changing sites',()=>{
  const {p,bomb,order,task,a,arena}=setup();
  const marks=new Map([[0,{x:15,z:9,lost:.05}],[1,{x:16,z:10,lost:.3}]]);
  p.brain.signal={goal:task.route[0],until:14};
  updateApproach(order,[p],marks,bomb,6);
  assert.equal(rethinkEntry(order,[p],marks,bomb,6,84),undefined);
  assert.equal(rethinkEntry(order,[p],marks,bomb,9,81),'go-mid');
  assert.equal(order.main,a);assert.equal(p.brain.signal,null);
  assert.equal(missionFor(p,order,bomb,null,[p],arena,9,81).x,6);
  assert.equal(rethinkEntry(order,[p],marks,bomb,10,80),undefined);
});
for(const dt of [.02,.1]) test('Opposite directions at a narrow door, carrier passes first at dt '+dt,()=>{
  const p=bot(4,0,-1.1),q=bot(0,0,.1),roster=[p,q];
  const arena=createArena({bounds:[12,12],walls:[[-2.5,0,4,3,3],[2.5,0,4,3,3]]},roster);
  p.goal=p.waypoint={x:0,z:5};q.goal=q.waypoint={x:0,z:-5};
  for(let time=0;time<4;time+=dt) for(const actor of roster) {
    actor.waypoint=arena.next(actor,actor.goal);
    const {vx,vz,yielding}=laneVelocity(actor,roster,arena,actor.waypoint,4,{carrier:p},time);
    moveBot(actor,arena,vx,vz,dt,yielding?Infinity:distance(actor,actor.waypoint));
    assert.ok(distance(p,q)>=.6599 && arena.clear(actor.x,actor.z));
  }
  assert.ok(p.z>3 && q.z< -3,JSON.stringify([p.z,q.z]));
});

test('A revised entry supersedes the bot’s previous call and is announced only once',async()=>{
  const {field,drill}=await import('../tools/arena/coordination.mjs');
  const {reviseCall}=await import('../src/bots/squad.js');
  const d=drill(field('lab'),8);
  d.tick(8,8);
  assert.equal(d.calls.length,1);
  const alt=d.calls[0].key==='go-mid'?'go-a':'go-mid';
  reviseCall(d.order.calls[1],alt,9);
  d.tick(1,9);
  assert.equal(d.calls.at(-1).key,alt);
  d.tick(1,10);d.tick(1,11);
  assert.equal(d.calls.filter(c=>c.key===alt).length,1);
});
