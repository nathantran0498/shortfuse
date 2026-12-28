import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createArena,distance} from '../src/maps/arena.js';
import {labLayout} from '../src/maps/lab-layout.js';
import {bankLayout} from '../src/maps/bank-layout.js';
import {templeLayout} from '../src/maps/temple-layout.js';
import {gates} from '../src/modes/pvp/rounds.js';
import {doorways,readPressure,deployDefense,stationDefense,placeAtDoor} from '../src/bots/defense.js';
import {coverWithSmoke} from '../src/bots/tactics.js';
import {createBrain,findTarget} from '../src/bots/bot-ai.js';

const file=readFileSync(new URL('../assets/models/Quay.glb',import.meta.url));
const quay=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12))).nodes.find(n=>n.name==='Quay').extras;
const layout=labLayout(),arena=createArena(layout);
const [a,b]=layout.sites;
function fixture(skill=1) {
  const bots=Array.from({length:5},(_,slot)=>({slot,team:0,mastery:skill,hp:100,brain:createBrain(),
    kit:{E:1},motion:{slot:1},hero:'Bruma',style:'patient'}));
  const c={bots,skill,reports:new Map(),style:'balanced',enemyCount:5};
  const assignments=new Map(bots.map((p,i)=>[p,{post:i,lane:i===4?'mid':layout.sites[i%2].name,site:layout.sites[i%2]}]));
  const order={sites:layout.sites,calls:[c],assignments};
  stationDefense(layout,order,arena,()=>.9);
  const tasks=bots.map(p=>assignments.get(p));
  bots.forEach((p,i)=>Object.assign(p,tasks[i].hold));
  const decide=(now=1,left=50)=>deployDefense(order,bots,bots,now,left);
  const see=(slot,door,time=1)=>c.reports.set(slot,{...c.doors[door].smoke,time});
  return {bots,tasks,decide,see,c,order};
}
test('Every ranked doorway has usable firing positions, a clear entrance and devices behind the buy gate',()=>{
  for(const map of [quay,bankLayout(),labLayout(),templeLayout()]) {
    const field=createArena(map);
    field.setGates(gates);
    assert.equal(doorways(map).length,5);
    for(const {posts,edge,smoke} of doorways(map)) {
      assert.ok(edge.z>gates[0] && field.clear(edge.x,edge.z));
      assert.ok(field.open(edge,smoke));
      for(const p of posts) {
        assert.ok(p.z>gates[0] && field.clear(p.x,p.z) && field.open(p,edge));
      }
      field.setGates(null);
      assert.ok(field.clear(smoke.x,smoke.z));
      field.setGates(gates);
    }
  }
});
test('Five listeners hearing one decoy do not rotate or smoke. Stale tracks and paranoia count for nothing',()=>{
  const {bots,tasks,c,decide}=fixture();
  for(const p of bots) {
    const step={...c.doors[0].edge,kind:'step',time:1,quality:1};
    p.brain.tracks.set('footdisc',step);
    p.brain.tracks.set(2,{...step,kind:'illusion'});
    p.brain.tracks.set(3,{...step,time:-9,kind:'shot'});
  }
  assert.equal(readPressure(c,bots,1)[0].contacts,1);
  decide();decide(2);
  assert.ok(tasks.every(t=>!t.reinforce && !t.screen && !t.forward));
  assert.equal(readPressure(c,bots,4)[0].contacts,0);
});
test('Experienced defenders send support earlier, turn on stronger B evidence and keep an A anchor',()=>{
  for(const skill of [0,1]) {
    const {tasks,decide,see,c}=fixture(skill);
    see(1,0);decide();decide(1.3);
    assert.equal(tasks.some(t=>t.helping===a),!!skill);
    see(1,1,2);see(2,1,2);see(3,1,2);decide(2);
    assert.equal(c.focus,b);
    assert.ok(tasks.some(t=>t.helping===b));
    assert.ok(tasks.some(t=>t.lane==='A' && !t.reinforce));
    assert.ok(!tasks.some(t=>t.helping===a));
    decide(12);
    assert.ok(tasks.every(t=>!t.reinforce));
  }
});
test('A supported push stops if a second contact appears or the clock runs down',()=>{
  for(const late of [true,false]) {
    const {bots,tasks,decide,see}=fixture();
    bots[0].style='aggressive';
    Object.assign(bots[0],{x:26.3,z:15});
    Object.assign(bots[2],{x:bots[0].x-1,z:bots[0].z});
    see(0,0);decide();
    assert.ok(tasks[0].forward);
    if(!late) see(1,0);
    decide(1.2,late?15:55);
    assert.ok(!tasks[0].forward);
  }
});
test('A smoke call uses the incoming side of the threatened door and leaves the friendly threshold clear',()=>{
  const {bots,c,order,decide,see,tasks}=fixture();
  see(0,0);see(1,0);decide();
  const calls=[];
  const skills={objects:[],cast(p,key,yaw,pitch,buying,q){calls.push(q);return true;}};
  assert.ok(coverWithSmoke(bots[0],order,{layout},skills,arena,null,1));
  assert.deepEqual(calls,[c.doors[0].smoke]);
  assert.ok(distance(calls[0],tasks[0].hold)>3);
  Object.assign(bots[2],calls[0]);decide(1.1);
  assert.ok(!tasks[0].screen);
});
test('Setup selects the closest legal landing from preview rather than the first surface',()=>{
  const {bots,tasks}=fixture();
  const p=bots[0],t=tasks[0],edge=t.setupPoint;
  const targets=[{...edge,z:8},{...edge,x:edge.x+3},edge];
  const checked=[];
  const skills={preview(actor,kind,yaw){
    checked.push(yaw);
    return {valid:true,at:targets.shift()};
  },cast(actor,key,yaw,pitch,buying){return buying && yaw===checked[2];}};
  p.hero='Scout';
  assert.ok(placeAtDoor(p,t,skills,0));
  assert.equal(checked.length,3);
});
test('Only a recent stationary hold aligned with an actual visible contact prepares a shot on either side',()=>{
  for(const team of [0,1]) {
    const p={...fixture().bots[0],team,x:0,z:0,hp:100,cooldown:0,group:{rotation:{y:0}},rating:1500};
    const q={team:1-team,slot:1,hp:100,x:0,z:-8};
    const lookup=(yaw,last,visible=true)=>{
      p.sees=()=>visible;
      p.brain=createBrain();
      p.brain.held={yaw,since:1,last};
      return findTarget(p,[p,q],arena,2,35,()=>.5);
    };
    assert.equal(lookup(0,1.99,false),undefined);
    assert.equal(lookup(0,1.99),q);
    assert.ok(p.brain.prepared);
    const time=p.brain.reaction;
    lookup(1.4,1.99);
    assert.ok(!p.brain.prepared && p.brain.reaction>time);
    lookup(0,1.2);
    assert.ok(!p.brain.prepared);
  }
});
test('A return to the same site leaves room for all three defenders on a stack',()=>{
  for(const map of [layout,quay,bankLayout(),templeLayout()]) {
    const field=createArena(map);
    for(const favorite of map.sites) {
      const {bots,order,c}=fixture();
      c.style='stack';c.history={favorite};
      stationDefense(map,order,field,()=>.85);
      const posts=bots.map(p=>order.assignments.get(p));
      assert.equal(posts.filter(t=>t.door.site===favorite).length,3);
      for(const t of posts) assert.ok(posts.every(u=>t===u || distance(t.hold,u.hold)>1.1));
    }
  }
});
test('Lab covers both independent entries on each site before contact even on a crossfire call',()=>{
  for(const roll of [0,.95]) {
    const {tasks,order,c,decide}=fixture();
    c.style='crossfire';
    stationDefense(layout,order,arena,()=>roll);
    decide();
    for(const t of tasks.slice(0,4)) {
      assert.equal(t.watch,t.door.edge);
      assert.equal(t.setupPoint,t.door.edge);
      assert.ok(!t.reinforce && !t.screen);
    }
    assert.equal(new Set(tasks.map(t=>t.watch)).size,5);
  }
});
test('Bank pairs use the inner shoulder on an eco and keep a deeper line with rifles',()=>{
  const map=bankLayout(),floor=createArena(map);
  for(const eco of [true,false]) {
    const {c,order}=fixture();
    c.style='crossfire';c.eco=eco;
    stationDefense(map,order,floor,()=>.9);
    for(const d of c.doors.slice(0,2)) {
      const alt=d.posts[1];
      assert.equal(floor.open(alt,d.edge),true);
      assert.equal(floor.clear(alt.x,alt.z),true);
      assert.equal(alt.z<d.edge.z,eco);
    }
  }
});
