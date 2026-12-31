import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {combatLane} from '../src/modes/campaign/scenario-tactics.js';
import {createArena,distance} from '../src/maps/arena.js';

test('A surrounded bot sidesteps instead of backing through a pack or entering a live rail',()=>{
  const p={x:0,z:0,slot:1},front={x:0,z:-2};
  const arena=createArena({bounds:[20,20],walls:[],spawns:[]});
  const mobs=[front,{x:0,z:2.5},{x:1,z:2.5},{x:-1,z:2.5}];
  const s={arena,party:[p],me:p,mobs,pools:[],time:0};
  const lane=combatLane(s,p,front,mobs,true,q=>q.x>1);
  assert(lane.x<-2);
  for(const z of mobs)assert(distance(lane,z)>2);
  s.time+=.02;
  assert.equal(combatLane(s,p,front,mobs,true,q=>q.x>1),lane);
});
test('A medic backs away firing when the casualty is overrun and returns after the lane clears',()=>{
  const s=scenario('Scout',()=>{},()=>.4,null,stages[2]);
  s.wave=1;s.start();
  const p=s.bots[0];
  for(const q of s.bots){q.kit.wait=q.fireIn=999;q.grenade=0;}
  for(let i=0;i<300;i++)s.tick(.01);
  Object.assign(s.me,{hp:0,downAt:0,x:0,z:-6});
  Object.assign(p,{x:0,z:0,yaw:Math.PI,fireIn:0,focus:s.mobs[0]});
  for(const [i,z] of s.mobs.slice(0,2).entries()){
    Object.assign(z,{type:'walker',x:i,z:-2-i,hp:500,action:null,recover:10,target:p});
  }
  const before=p.guns[1].ammo;
  s.tick(.01);
  assert(p.z>0);
  assert.equal(p.guns[1].ammo,before-1);
  for(let i=0;i<360&&!s.me.hp;i++){
    for(const z of s.mobs)if(z.hp)s.hit(z,p,1e6);
    s.tick(.01);
  }
  assert(s.me.hp>0);assert.equal(p.saves,1);
});
