import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {nestTask} from '../src/modes/campaign/hivemind-hud.js';
import {threatened} from '../src/modes/campaign/scenario-hunters.js';

function fixture(wave){
  const s=scenario('Vitra',()=>{},()=>.46,null,stages[3],'normal',true);
  s.wave=s.cleared=wave;s.start();
  for(const p of s.bots)p.fireIn=p.kit.wait=1000;
  for(let i=0;i<(wave===1?360:104);i++)s.tick(1/60);
  const d=s.nest,p=s.me;
  const b=wave===1?s.mobs.find(z=>z.type==='butcher'):d.boss;
  Object.assign(b,{phase:1,action:null,callAt:0,target:p,rethink:999,recover:0,special:0});
  const show=()=>{d.updateGuide();return d.guide;};
  return {s,d,p,b,show};
}
const stand=(p,q)=>Object.assign(p,{x:q.x,z:q.z});
const arrive=(p,x,z)=>stand(p,{x,z});

test('Butcher guide places feet beyond the intact cable, predicts the fan, then keeps the committed swing fixed',()=>{
  const {p,b,s,d,show}=fixture(1);
  arrive(b,-3,-3.6);arrive(p,-13,-1);
  const place=show(),q=place.goal;
  assert.equal(place.state,'place');assert(place.stand.x<q.x&&q.x<b.x);
  assert.equal(d.markers()[0].icon,'footprint');
  const diagram=nestTask(s).gauges;
  assert(diagram.indexOf('Dây nuôi')<diagram.indexOf('Bạn'));
  stand(p,place.stand);arrive(b,-5.7,-3.6);
  const ready=show();assert.equal(ready.state,'ready');assert(Number.isFinite(ready.sweep));
  s.tick(1/60);
  const locked=d.guide;
  assert(locked.locked&&locked.goal===q&&q.targeted&&locked.dodge);
  assert(s.arena.open(p,locked.dodge,.33));assert(s.arena.clear(locked.dodge.x,locked.dodge.z));
  stand(p,locked.dodge);
  const clear=show();assert.equal(clear.state,'clear');assert.deepEqual(clear.end,locked.end);
  assert.equal(d.markers().length,0);
  const hp=p.hp;for(let i=0;i<52;i++)s.tick(1/60);
  assert.equal(p.hp,hp);assert(q.cut&&!q.targeted);
  s.hit(b,p,100000);assert(!show());assert.equal(d.markers()[0].icon,'cleaver');
  assert(!nestTask(s).gauges);
});

test('The Hive guide uses the real charge endpoint and swaps the footprint for a safe exit at lock',()=>{
  for(const side of [-1,1]){
    const {s,d,b,p,show}=fixture(3);
    const tower=d.towers[side>0?1:0];
    arrive(b,tower.x,5.9);arrive(p,side*12,-1);
    const g=show();assert.equal(g.state,'place');assert.equal(g.goal.sign,tower.sign);
    assert(g.stand.z<b.z&&tower.z<g.stand.z);
    assert(!b.action&&tower.timer===0);
    const diagram=nestTask(s).gauges.split('baitRow')[1];
    assert(diagram.indexOf('Bạn')<diagram.indexOf('Trụ '+tower.sign));
    stand(p,g.stand);const ready=show();assert.equal(ready.state,'ready');
    s.tick(1/60);
    assert.equal(b.action.name,'Charge');assert.equal(b.action.tower,tower);
    assert.equal(b.action.length,ready.end.length);
    const locked=d.guide;
    assert.equal(locked.state,'dodge');assert(locked.dodge&&!threatened(b.action,locked.dodge));
    stand(p,locked.dodge);assert.equal(show().state,'clear');
    for(let i=0;i<45;i++)s.tick(1/60);
    assert(tower.timer>0&&b.coreOpen&&!d.guide);
    assert(!nestTask(s).gauges.includes('baitRow'));
  }
});

test('Target changes, cover, spent towers and competing mechanics remove misleading positions',()=>{
  const {s,d,b,p,show}=fixture(3);
  arrive(b,-8.6,5.9);arrive(p,-12,-1);
  assert(show().stand);
  b.target=s.bots[0];assert.equal(show().state,'ally');
  assert(!d.markers().some(q=>q.icon==='footprint'));assert(nestTask(s).hint.includes(b.target.hero));
  b.target=p;
  d.towers[0].timer=10;assert(!show().stand);
  d.towers[1].timer=4;assert.equal(show().state,'cooling');
  d.towers[0].timer=0;
  arrive(b,0,-22);assert.equal(show().state,'blocked');
  arrive(b,-8.6,5.9);
  d.storm={bands:[-8.6],axis:'x'};assert(!show());d.storm=null;
  b.callAt=1;assert(!show());b.callAt=0;
  b.action={name:'Quake'};assert(!show());b.action=null;
  p.remote={};assert(!show());p.remote=null;
  p.hp=0;assert(!show());
});

test('A missed lure still warns the player and steers away from a blocked sidestep',()=>{
  const {s,d,b,p,show}=fixture(3);
  arrive(b,-2,-8);arrive(p,-2,2);
  b.action={name:'Charge',yaw:0,sx:b.x,sz:b.z,x:p.x,z:p.z,length:10,target:p};
  s.pools.push({x:0,z:2,r:.85});
  const g=show();assert.equal(g.state,'dodge');assert(!g.goal);
  assert(g.dodge.x<p.x&&!threatened(b.action,g.dodge));
  b.action.fired=true;assert(!show());assert(!d.markers().length);
});
