import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createArena,distance} from '../src/maps/arena.js';
import {Objective} from '../src/modes/pvp/objective.js';
import {gait,footsteps} from '../src/core/movement.js';
import {synthesize} from '../src/audio/weapon-audio.js';

function model(name) {
  const data=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
  return JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
}
const layout=model('Quay').nodes.find(n=>n.name==='Quay').extras;
const arena=createArena(layout);
const o=new Objective(layout,arena);
assert(model('Case').materials.some(m=>m.name==='Lamp'));
for(const name of ['Crouch','CrouchWalk']) assert(model('WeaponDriver').animations.some(c=>c.name===name));
function path(from,to) {
  let length=0;
  for(let i=0;i<40;i++) {
    if(distance(from,to)<.01) return length;
    const next=arena.next(from,to);
    assert(next && arena.clear(next.x,next.z));
    length+=distance(from,next);
    from=next;
  }
  assert.fail('Unreachable destination');
}
// A direct ray through either Long used to expose attackers before they reached cover.
// Verify each bend is walkable, including both exits from the central crossover.
function checkRoute(points) {
  let previous=arena.spawn(1,0);
  for(const [x,z] of points) {
    const next={x,z};
    assert(arena.clear(x,z) && arena.open(previous,next,.33), 'Blocked route to '+x+','+z);
    previous=next;
  }
}
const mid=[[0,-31],[5,-31],[5,-22],[2.5,-14],[-3,-13],[-3,2]];
const branch={
  A:[[5,3],[15.5,3],[15.5,11.4],[16,16]],
  B:[[-11,1.5],[-11,17.9],[-18,18]]
};
const long={
  A:[[10,-30],[18,-28],[23,-23],[22,-12.5],[17.6,-12.5],[17.6,-4],[22.2,-4],[22,4],[23.8,5],[23.8,11.8],[21,12.5]],
  B:[[-14.8,-31],[-14.8,-25],[-14.8,-16],[-18,-12],[-22.25,-10],[-22.25,-3],[-20,4.9],[-17.6,5.6],[-17.6,11.6],[-20,14.5]]
};
for(const site of layout.sites) {
  const lengths=[0,1].map(team=>[0,1,2,3,4].map(slot=>path(arena.spawn(team,slot),site)));
  console.log(site.name,'blue/red (m)',lengths.map(t=>t.map(d=>+d.toFixed(2))));
  assert(Math.max(...lengths[0])<Math.min(...lengths[1]));
  const side=Math.sign(site.x);
  assert(Math.min(...lengths[1])>55);
  checkRoute([[0,-31],...long[site.name],[site.x,site.z]]);
  checkRoute([...mid,...branch[site.name],[site.x,site.z]]);
  for(const team of [0,1]) for(let slot=0;slot<5;slot++) {
    assert(!arena.open(arena.spawn(team,slot),site));
  }
  assert(!arena.open({x:19*side,z:-19},site));
}
// Keep the rear rotation open, but prevent cross-site peeks even above low crates.
const tallCover=createArena({...layout,walls:layout.walls.filter(w=>w[4]>=8.8)});
assert(arena.open({x:-13,z:27},{x:12,z:27},.33));
const approaches=layout.sites.map(site=>{
  const points=[];
  for(let x=11;x<=30;x++) for(let z=11;z<=23.5;z+=.5) {
    const point={x:Math.sign(site.x)*x,z};
    if(arena.clear(point.x,z) || arena.perchAt(point.x,z)) points.push(point);
  }
  return points;
});
for(const a of approaches[0]) for(const b of approaches[1]) {
  assert(!tallCover.open(a,b),'Exposed line across sites at '+a.z+' to '+b.z);
}
const red={team:1,hp:100,...o.position},blue={...red,team:0},other={...red};
assert(!o.carrier);
assert(!o.pickup([blue]));
red.lastPosition={...red,x:-2};
other.lastPosition={...red,x:1};
assert.equal(o.pickup([red,other]),other);
assert(!o.hold(other,4));
other.hp=0;
o.drop(other);
assert.equal(o.pickup([blue,other,red]),red);
for(const site of layout.sites) {
  Object.assign(red,site);
  o.hold(red,3.999);
  assert(!o.site);
  o.interrupt(red);
  assert.equal(o.progress,0);
  assert.equal(o.hold(red,4),'planted');
  assert.equal(o.site,site);
  assert(!o.carrier && !o.action(red));
  Object.assign(blue,o.position,{x:o.position.x+1.701});
  assert(!o.hold(blue,7));
  blue.x=site.x+1.7;
  o.hold(blue,3.49);
  o.interrupt(blue);
  assert.equal(o.progress,0);
  for(let i=0;i<175;i++) o.hold(blue,.02);
  o.hold(blue,1);
  const ally={...blue};
  assert(!o.hold(ally,7));
  o.drop(blue);
  assert.equal(o.progress,3.5);
  o.advance(39,[ally],0,false);
  assert.equal(o.winner,null);
  o.hold(ally,3.499);
  assert.equal(o.winner,null);
  assert.equal(o.hold(ally,.001),'defused');
  assert.equal(o.winner,0);
  o.reset();
  assert(!o.half && !o.worker && !o.site && !o.progress);
  Object.assign(red,o.position);
  o.pickup([red]);
}
Object.assign(red,layout.sites[1]);
o.hold(red,4);
o.advance(40,[blue],0,false);
assert.equal(o.winner,1);
o.reset();
o.advance(0,[red,blue],0,false);
assert.equal(o.winner,0);
o.reset();
o.advance(0,[red],30,false);
assert.equal(o.winner,1);
o.reset();
o.advance(0,[blue],30,false);
assert.equal(o.winner,0);

const mover={duck:0};
const walk=key=>gait(mover,new Set([key]),.2);
assert(walk('ShiftRight')<walk('KeyW'));
walk('ControlLeft');
assert.equal(mover.duck,1);
assert.equal(gait(mover,new Set(),.2,true),1.95);
assert.equal(mover.duck,1);
walk('KeyW');
assert.equal(mover.duck,0);
const played=[],audio={play:name=>played.push(name)};
footsteps(mover,2,false,audio);
footsteps(mover,0,true,audio);
footsteps(mover,1,true,audio);
assert(!played.length);
footsteps(mover,.7,true,audio);
assert.deepEqual(played,['step']);
for(const sound of ['step','boom','beep']) assert(synthesize(sound).some(x=>x>.01));

// Count positive zero crossings after the mechanical click has decayed.
function defuseFrequency(name) {
  const rate=44100, samples=synthesize(name,rate);
  let cycles=0;
  for(let i=.06*rate;i<.26*rate;i++) if(samples[i-1]<=0 && samples[i]>0) cycles++;
  return cycles/.2;
}
assert(Math.abs(defuseFrequency('defuseStart')-740)<6);
assert(Math.abs(defuseFrequency('defuseHalf')-740*2**(2/12))<6);
