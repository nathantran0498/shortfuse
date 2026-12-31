import test from 'node:test';
import assert from 'node:assert/strict';
import {field,drill} from '../tools/arena/coordination.mjs';
import {directTeam,reportAttack} from '../src/bots/playbook.js';
import {navigate} from '../src/bots/bot-movement.js';
import {missionFor} from '../src/bots/bot-turn.js';
import {distance} from '../src/maps/arena.js';
import {cameraSeesPoint} from '../src/bots/spotting.js';
import {Box3,Vector3,PerspectiveCamera} from '../vendor/three.module.min.js';

function setup(map,rank=8) {
  const f=field(map),d=drill(f,rank,0);
  const {order,bomb,bots,player,marks}=d;
  f.arena.setGates(null);
  const allies=[player,...bots],task=p=>order.assignments.get(p);
  for(const p of allies) Object.assign(p,task(p).hold);
  bomb.carrier=f.roster.find(p=>p.team);
  const tick=(now,see=()=>false)=>directTeam(order,0,allies,marks,bomb,now,90-now,see);
  const mission=(p,now)=>missionFor(p,order,bomb,player,f.roster,f.arena,now,90-now);
  return {...d,...f,task,allies,tick,mission,c:order.calls[0]};
}

for(const map of ['quay','bank','temple','lab','quarters']) for(const rank of [0,9]) {
  test(map+' rank '+rank+': damage at either site dispatches help before the plant, even with a stale Hold',()=>{
    for(const side of [0,1]) {
      const {player,bots,task,tick,mission,layout,order,bomb}=setup(map,rank);
      const site=layout.sites[side];
      Object.assign(player,site);
      tick(6);
      for(const p of bots) p.brain.signal={goal:{x:p.x,z:p.z},until:25,hold:true};
      reportAttack(order,player,6.01);
      tick(6.01);
      const helpers=bots.filter(p=>task(p).helping===site && task(p).lane!==site.name);
      assert.ok(helpers.length,'needed an external rotation');
      for(const p of helpers) {
        const dest=mission(p,6.01);
        assert.equal(dest,task(p).reinforce);
        assert.ok(distance(dest,site)<13);
      }
      assert.equal(bomb.site,null);
    }
  });
}

test('Long rotations survive lost contact while progressing, then stand down if the site stays quiet',()=>{
  const {tick,order,player,bots,task,layout}=setup('lab');
  const site=layout.sites[0];
  Object.assign(player,site);
  reportAttack(order,player,5);tick(5);
  const p=bots.find(p=>task(p).lane==='B' && task(p).helping===site);
  assert.ok(p);
  const t=task(p),post=t.reinforce;
  for(let i=1;i<=11;i++) {
    p.x+=(post.x-p.x)*.08;p.z+=(post.z-p.z)*.08;
    tick(5+i);
    assert.equal(t.reinforce,post);
  }
  tick(21);assert.equal(t.reinforce,null);
});

test('Split contacts at both doors count together and active pressure keeps the same helpers',()=>{
  const {c,bots,task,marks,tick,layout}=setup('lab');
  const site=layout.sites[0];
  for(const i of [0,2]) marks.set(i,{...c.doors[i].edge,lost:0});
  tick(4);
  const helpers=bots.filter(p=>task(p).helping===site && task(p).lane!==site.name);
  assert.ok(helpers.length>=2);
  for(let now=5;now<23;now++) {
    tick(now);
    for(const p of helpers) assert.equal(task(p).helping,site);
  }
});

test('Only an observed drop is shared. Guards cover distinct angles and do not track an unseen pickup',()=>{
  const {bomb,player,c,task,bots,tick,mission,arena}=setup('lab');
  const carrier=bomb.carrier;
  Object.assign(carrier,c.doors[0].edge);
  bomb.drop(carrier);
  assert.equal(bomb.dropped,true);
  tick(4);assert.ok(!c.caseMark);
  tick(4.01,p=>p===player);
  const mark=c.caseMark;
  assert.equal(mark.x,carrier.x);
  assert.notEqual(mark,bomb.position);
  const guards=bots.filter(p=>task(p).guardDrop);
  assert.equal(guards.length,3);
  const destinations=guards.map(p=>mission(p,4.01));
  for(const dest of destinations) {
    assert.ok(arena.clear(dest.x,dest.z) && distance(dest,mark)>=1.9);
    assert.ok(destinations.every(q=>q===dest || distance(q,dest)>=3));
  }
  const other={team:1,hp:100,x:carrier.x,z:carrier.z};
  assert.equal(bomb.pickup([other]),other);
  other.x=-22;
  tick(9);
  assert.equal(c.caseMark,mark);
  assert.deepEqual(guards.map(p=>mission(p,9)),destinations);
  tick(9.1,(p,q)=>p===player && q===mark);
  assert.equal(c.caseMark,null);
  assert.ok(bots.every(p=>!task(p).guardDrop));
});

test('Bomb intel expires and resets on a new round. Plant overrides guards immediately',()=>{
  for(const planted of [true,false]) {
    const {bomb,c,tick,bots,task,layout}=setup('bank');
    Object.assign(bomb.carrier,c.doors[1].edge);
    bomb.drop(bomb.carrier);
    tick(2,()=>true);
    assert.ok(c.caseMark);
    if(planted) {bomb.site=layout.sites[0];bomb.position={...bomb.site};}
    tick(planted?3:15);
    assert.ok(!c.caseMark && bots.every(p=>!task(p).guardDrop));
    bomb.reset();assert.equal(bomb.dropped,false);
  }
});

test('A floor-level case can be hidden by low cover, smoke or the edge of the lens',()=>{
  const lens=new PerspectiveCamera(68,16/9,.02,120);
  lens.position.set(0,1.6,0);lens.updateMatrixWorld();
  const point={x:0,y:.19,z:-7};
  const box=new Box3(new Vector3(-2,0,-6),new Vector3(2,.9,-5));
  assert.ok(cameraSeesPoint(lens,false,[],point));
  assert.ok(!cameraSeesPoint(lens,false,[box],point));
  assert.ok(!cameraSeesPoint(lens,false,[],point,()=>true));
  assert.ok(!cameraSeesPoint(lens,false,[],{...point,z:7}));
});

test('Defenders reach the support posts on all ten site routes before returning, even after a single distress call',()=>{
  for(const map of ['quay','bank','temple','lab','quarters']) for(const side of [0,1]) {
    const {arena,layout,player,order,bots,roster,bomb,task,mission,tick}=setup(map);
    const site=layout.sites[side];
    Object.assign(player,site);
    reportAttack(order,player,6);tick(6);
    const incoming=new Map(bots.filter(p=>task(p).lane!==site.name && task(p).reinforce)
      .map(p=>[p,task(p).reinforce]));
    assert.ok(incoming.size>0);
    for(let i=0;i<300 && incoming.size;i++) {
      const now=6+i/20;
      tick(now);
      for(const p of bots) {
        const dest=mission(p,now);
        if(incoming.has(p)) assert.equal(dest,incoming.get(p),map+' '+site.name+' turned back early');
        navigate(p,dest,.05,'normal',null,arena,arena,roster,order,bomb,now,90-now);
        if(incoming.has(p) && distance(p,dest)<2) incoming.delete(p);
      }
    }
    assert.equal(incoming.size,0,map+' '+site.name+' arrival');
  }
});
