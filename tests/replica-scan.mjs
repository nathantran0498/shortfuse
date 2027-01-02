import {test} from 'node:test';
import assert from 'node:assert/strict';
import {agents,heroes,keys,useSkill} from '../src/agents/agents.js';
import {replicaRoster,replicaSquad,scanLevel,createScanLaser} from '../src/modes/campaign/echo-scan.js';
import * as T from '../vendor/three.module.min.js';

test('Replicas use the live roster and get independent kits, even when facing duplicate heroes',()=>{
  assert.deepEqual(replicaRoster(),heroes);
  for (const hero of heroes) {
    const source={hero,kit:{Q:0,placed:{trap:3}},cash:773,profile:{xp:5432}};
    const [a,b]=replicaSquad([source,source]);
    assert.equal(a.hero,hero);
    for(const key of keys)assert.equal(a.kit[key],agents[hero][key].max);
    useSkill(a,'Q');
    assert.equal(b.kit.Q,agents[hero].Q.max);
    assert.deepEqual(b.kit.placed,{});
    assert.equal(a.cash,undefined);assert.equal(a.profile,undefined);
    assert.equal(source.kit.placed.trap,3);
  }
  assert.throws(()=>replicaSquad([{hero:'constructor'}]));
});
test('Registering an extra standard hero needs no Replica whitelist',()=>{
  agents.Next={...agents.Miro,X:{...agents.Miro.X,max:11}};
  try{
    assert.ok(replicaRoster().includes('Next'));
    const roster=['Scout','Next','Suture','Warden'];
    const team=replicaSquad(roster.map(hero=>({hero})));
    assert.deepEqual(team.map(r=>r.hero),roster);
    assert.equal(team[1].kit.X,11);
  }finally{delete agents.Next}
});
test('Laser scans head to sole in order and leaves no visible beam after seeking or cancelling',()=>{
  for(const [bottom,top] of [[0,1.8],[.49,2.41],[-.55,.82]]){
    const samples=Array.from({length:61},(_,i)=>scanLevel(i/60,0,1,bottom,top));
    assert.ok(samples[0].y>top&&samples.at(-1).y<bottom);
    assert.ok(samples.slice(1).every((s,i)=>s.y<samples[i].y));
  }
  const scene=new T.Scene(),head=new T.Group(),target={band:{value:0}};
  head.position.set(-1.1,1.65,.24);scene.add(head);
  const box=new T.Box3(new T.Vector3(.8,0,-.7),new T.Vector3(1.4,1.9,0));
  const laser=createScanLaser(scene),sample=t=>laser.update(head,target,t,[.44,3.13],box);
  assert.equal(sample(0).strength,0);
  const first=sample(1.6);
  const pos=laser.group.children[0].geometry.attributes.position;
  assert.ok(Math.abs(pos.getY(1)-target.band.value)<1e-6);
  assert.ok(Math.abs(pos.getY(0)-1.715)<1e-6);
  sample(3.6);assert.equal(laser.group.visible,false);
  assert.deepEqual(sample(1.6),first);
  laser.hide(target);assert.ok(target.band.value<0);
  laser.dispose();assert.deepEqual(scene.children,[head]);
});

import {createArena} from '../src/maps/arena.js';
import {createSkills,kindOf} from '../src/agents/skills.js';
for (const hero of heroes) test(hero+' · Replica casts each native ability with an independent charge',()=>{
  for (const key of keys){
    const [p]=replicaSquad([{hero}]);
    Object.assign(p,{team:1,x:0,z:20,height:0,ground:0,hp:200,duck:0,rise:0,group:new T.Group()});
    const kind=kindOf(p,key);
    const wall=['atomizer','camera','rift','gate'].includes(kind);
    const layout={bounds:[40,40],spawns:[],walls:wall?[[-2,18,.2,14,4],[2,18,.2,14,4]]:[]};
    const roster=[p],arena=createArena(layout,roster),casts=[];
    const walls=arena.boxes.map(b=>new T.Box3(new T.Vector3(b.left,0,b.near),new T.Vector3(b.right,b.height,b.far)));
    const skills=createSkills({roster,layout,arena,walls,sound(){},fx(){},alert(){},damage(){},onCast:(actor,k)=>casts.push([actor,k])});
    const target=kind==='tether'?p:{x:0,z:14};
    assert.ok(skills.cast(p,key,wall?-Math.PI/2:0,wall?-.15:-.45,false,target),hero+' '+key+' '+kind);
    assert.equal(p.kit[key],key==='X'?0:agents[hero][key].max-1);
    assert.deepEqual(casts,[[p,key]]);
    for(let i=0;i<24;i++)skills.tick(1/60,false);
    assert.ok(Number.isFinite(p.x+p.z+p.hp),hero+' '+key);
    skills.clear();assert.equal(skills.objects.size,0);
  }
});
