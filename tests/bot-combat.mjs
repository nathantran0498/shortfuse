import test from 'node:test';
import assert from 'node:assert/strict';
import {createArena,distance} from '../src/maps/arena.js';
import {findCover,prepareWeapon,sheltered} from '../src/bots/bot-combat.js';
import {freshGun} from '../src/weapons/loadout.js';

const arena=(...walls)=>createArena({bounds:[15,15],walls,spawns:[]});
const enemy={x:0,z:-6,y:1.63,height:0,duck:0};
const corner=arena([2,-1.5,2,1,2.5]);
function bot() {
  const motion={slot:1,equip(slot){if(slot!==this.slot){this.slot=slot;this.active=null;}},
    play(name){this.active=name;},get reloading(){return this.active?.endsWith('Reload');}};
  return {x:0,z:0,height:0,team:0,brain:{},motion,guns:{1:freshGun('ak'),2:freshGun('usp')}};
}

test('Cover blocks the head and shoulders, including from elevated sightlines',()=>{
  const p=bot();
  assert(!sheltered(arena([0,-2,3,1,1]),p,enemy));
  assert(!sheltered(arena([0,-2,.1,.1,3]),p,enemy));
  assert(!sheltered(arena([0,-2,3,1,5,'bridge',2]),p,enemy));
  const wall=arena([0,-2,3,1,2]);
  assert(sheltered(wall,p,enemy));
  assert(!sheltered(wall,p,{...enemy,y:4}));
  assert(!wall.open(p,enemy),'walk paths still respect obstacles');
});

test('Retreat chooses reachable cover without stacking allies behind one corner',()=>{
  const p=bot();
  const a=findCover(p,enemy,corner,[]);
  assert(a && corner.open(p,a,.33) && sheltered(corner,a,enemy));
  const ally={...bot(),x:-3,hp:100,brain:{cover:a}};
  const b=findCover(p,enemy,corner,[ally]);
  assert(b && distance(a,b)>=.8);
  assert(!findCover(p,enemy,arena(),[]));
});

test('Fight with the sidearm, reload behind the corner and react to a new angle',()=>{
  const p=bot();
  p.guns[1].ammo=0;
  const seen={...enemy};
  const plan=prepareWeapon(p,seen,1,corner,[]);
  assert.equal(p.motion.slot,2);
  assert(plan.goal);
  seen.x=12;
  assert.equal(plan.watch.x,0);
  Object.assign(p,plan.goal);
  assert(prepareWeapon(p,null,1.3,corner,[],false,enemy).hold);
  assert.equal(p.motion.slot,1);
  assert.equal(p.motion.active,'AKReload');
  prepareWeapon(p,seen,1.5,corner,[]);
  assert.equal(p.motion.slot,2);
  assert(!p.motion.reloading);
  assert.equal(p.guns[1].ammo,0);
});

test('One-gun phases reload while withdrawing, urgent objectives override retreats',()=>{
  const p=bot();
  delete p.guns[2];
  p.guns[1].ammo=0;
  assert(prepareWeapon(p,enemy,1,arena(),[]).backpedal);
  assert.equal(p.motion.active,'AKReload');
  assert.equal(prepareWeapon(p,enemy,1.1,corner,[],true),undefined);
  assert.equal(p.motion.slot,1);
  const pistol=bot();
  delete pistol.guns[1];
  pistol.guns[2].ammo=0;
  prepareWeapon(pistol,enemy,1,corner,[]);
  assert.equal(pistol.motion.active,'Reload');
});

test('Reload low magazines in cover, keep a loaded rifle in the open and service a dry backup',()=>{
  const p=bot();
  p.guns[1].ammo=4;
  prepareWeapon(p,enemy,0,corner,[]);
  assert(!p.motion.reloading);
  prepareWeapon(p,null,.2,corner,[],false,enemy);
  assert(!p.motion.reloading);
  Object.assign(p,findCover(p,enemy,corner,[]));
  assert(prepareWeapon(p,null,.3,corner,[],false,enemy).hold);
  assert.equal(p.motion.active,'AKReload');
  p.motion.active=null;
  p.guns[1].ammo=25;
  p.guns[2].ammo=0;
  prepareWeapon(p,null,2.9,corner,[]);
  assert.equal(p.motion.active,'Reload');
  prepareWeapon(p,enemy,3,corner,[]);
  assert.equal(p.motion.slot,1);
});

test('Knife is a last resort even at contact distance',()=>{
  const p=bot(),close={...enemy,z:-.75};
  prepareWeapon(p,close,0,corner,[]);
  assert.equal(p.motion.slot,1);
  p.guns[1].ammo=p.guns[1].reserve=0;
  prepareWeapon(p,close,.1,corner,[]);
  assert.equal(p.motion.slot,2);
  p.guns[2].ammo=0;
  prepareWeapon(p,close,.2,corner,[]);
  assert.equal(p.motion.slot,2);
  p.guns[2].reserve=0;
  prepareWeapon(p,close,.3,corner,[]);
  assert.equal(p.motion.slot,3);
});
