import test from 'node:test';
import assert from 'node:assert/strict';
import {walkable,move,cart,approaches,floor,cols,lanes,halls} from '../src/maps/mirage-layout.js';
test('MIRAGE • continuous pedestrian route to all controls from the train',()=>{
  const visited=new Set(),queue=[[-10,40]],targets=new Set(approaches),balconies=new Set([-11,11]);
  for(let j=0;j<queue.length;j++){
    const [u,v]=queue[j],x=u/2,z=v/2;
    for(const pt of targets)if(Math.hypot(pt.x-x,pt.z-z)<2.15)targets.delete(pt);
    if(z===-120)balconies.delete(x);
    for(const [a,b] of [[u+1,v],[u-1,v],[u,v+1],[u,v-1]]){
      const tag=a+':'+b;
      if(visited.has(tag))continue;
      visited.add(tag);
      if(walkable(a/2,b/2,{door:1,t:0,branch:1}))queue.push([a,b]);
    }
  }
  assert.deepEqual([...targets],[]);assert.deepEqual([...balconies],[]);
  for(const [name,,[x,z]] of halls)assert(walkable(x,z),name);
});
test('MIRAGE • clearance, interlocks, platforms and guardrails',()=>{
  assert(!walkable(0,-24));assert(!walkable(4,-76));assert(!walkable(-6.14,11));
  assert(!walkable(0,-88,{door:0}));assert(walkable(0,-88,{door:1}));
  for(const [x,z,k] of cols){assert(!walkable(x,z));assert.equal(walkable(x,z,{lowered:[true,true]}),!!k)}
  lanes.forEach((x,i)=>{
    assert(!walkable(x,-81,{closed:lanes.map((_,j)=>j===i)}));assert(walkable(x,-81));
  });
  for(const x of [-11,11]){
    for(let j=0;j<160;j++){
      const z=-106-j/10;
      assert(Math.abs(floor(x,z)-Math.min(3.6,j*.03))<.0001);
    }
    const pos={x,z:-118};move(pos,-x,0,{});assert(Math.abs(pos.x)>9.2);
  }
  const pos={x:0,z:-13};move(pos,0,-28,{});assert(pos.z> -20);
});
test('MIRAGE • both tracks return to the same dock',()=>{
  for(const branch of [-1,1]){
    for(let n=0;n<100;n++){
      const [x,z]=cart(n/100,branch);assert(walkable(x,z),x+', '+z);
      const [a,b]=cart((n+1)/100,branch);assert(Math.hypot(x-a,z-b)<.45);
    }
    const [x,z]=cart(1,branch);assert(Math.hypot(x-1.8,z-3.6)<.001);
  }
});
test('MIRAGE • each lab unlocks only its own walkway',()=>{
  const path=[[-14,-29.3],[14,-29.3],[-5.3,-38]];
  for(let id=0;id<3;id++){
    const state={armour:path.map((_,i)=>Number(i===id))};
    path.forEach(([x,z],i)=>assert.equal(walkable(x,z,state),i===id));
  }
});
