import test from 'node:test';
import assert from 'node:assert/strict';
import {createArena,distance} from '../src/maps/arena.js';
import {startDash,advanceDash} from '../src/agents/speare/speare.js';

function actors(team=0) {
  const actor=(x,z,team)=>({x,z,team,height:0,ground:0,hp:100,kit:{}});
  const a=actor(0,0,0),b=actor(0,-2,team);
  const layout={bounds:[9,9],walls:[],spawns:[[0,0]]};
  return {a,b,arena:createArena(layout,[a,b])};
}

test('Both squads block head-on motion and dashes while leaving sight and device movement clear',()=>{
  for(const team of [0,1]) {
    const {a,b,arena}=actors(team);
    arena.move(a,0,-5);
    assert(Math.abs(distance(a,b)-.66)<1e-7);
    assert.deepEqual([b.x,b.z],[0,-2]);
    arena.move(b,0,2);
    assert(Math.abs(distance(a,b)-.66)<1e-7);
    assert(arena.open(a,b));
    a.z=0;
    startDash(a,0);
    advanceDash(a,arena,.3);
    assert(!a.kit.dash && a.z>b.z && distance(a,b)>=.66-1e-7);
    const drone={x:0,z:0,hp:40};
    arena.move(drone,0,-2);
    assert.equal(drone.z,-2);
    b.hp=0;
    arena.move(a,0,-2);
    assert(a.z<b.z);
  }
});

test('Agents slide past shoulders and still collide after a temporary wall is rebuilt',()=>{
  const {a,b,arena}=actors();
  for(const walls of [[[3,0,1,6,2]],[]]) {
    arena.setWalls(walls);
    a.x=.28;a.z=0;
    for(let i=0;i<60;i++) {
      arena.move(a,0,-.1);
      assert(distance(a,b)>=.66-1e-7);
      assert(arena.clear(a.x,a.z));
    }
    assert(a.z<b.z && a.x>.65);
  }
});

test('Vertical clearance allows passing over another actor, resolving landings and crowded spawns',()=>{
  const {a,b,arena}=actors();
  a.height=2;
  arena.move(a,0,-2);
  assert(distance(a,b)<1e-6);
  a.height=0;
  arena.setGates([-1.5]);
  arena.separate(a);
  assert(distance(a,b)>=.66-1e-7 && a.z< -1.5 && arena.clear(a.x,a.z));
  a.x=b.x;a.z=b.z;
  arena.separate(a);
  assert(distance(a,b)>=.66-1e-7 && a.z< -1.5 && arena.clear(a.x,a.z));
});
