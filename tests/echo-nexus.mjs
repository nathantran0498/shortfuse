import test from 'node:test';
import assert from 'node:assert/strict';
import {free,mapState,mobile,inside,slab,walls,stepBlocks} from '../src/maps/nexus-layout.js';
function flood(x,z,st,step=.4){
 const extras=mobile(st),id=(u,v)=>v*1000+u,queue=[[0,0]],reached=new Set();
 for(let i=0;i<queue.length;i++){
   const [u,v]=queue[i],key=id(u,v);
   if(reached.has(key)||!free(x+u*step,z+v*step,extras))continue;
   reached.add(key);
   for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]])queue.push([u+a,v+b]);
 }
 return (a,b)=>reached.has(id(Math.round((a-x)/step),Math.round((b-z)/step)));
}
test('NEXUS / one continuous route from MIRAGE to the exit, both banks and all four print bays',()=>{
 const can=flood(0,19,mapState());
 for(const destination of [[0,-153],[9,-31],[-9,-31],[3,-4],[-3,-4],[1.8,-57],[2,-105],...[-7.95,-2.65,2.65,7.95].map(x=>[x,-89])]){
   assert.ok(can(...destination),destination.join(' '));
 }
});
test('NEXUS / neither room leaks around a locked gate and the print divider can retract',()=>{
 const st=mapState();st.printLock=st.shield=1;
 let can=flood(0,-70,st);assert.ok(!can(0,-62)&&!can(0,-89));
 st.shield=0;can=flood(0,-70,st);assert.ok(can(0,-89)&&!can(0,-99));
});
test('NEXUS / both terminals and rescue lanes remain reachable through all cover positions',()=>{
 for(const u of [0,.25,.5,.75,1]){
  const st=mapState();st.lock=1;st.slides.fill(u);
  const can=flood(0,-117,st);
  assert.ok(!can(0,-111)&&!can(0,-151));
  for(const s of [-1,1])assert.ok(can(12.4*s,-131)&&can(0,-146));
 }
});
test('NEXUS / moving wall stops before touching a teammate',()=>{
 const st=mapState();st.lock=1;
 const [x,z]=slab(walls[0],1);
 for(let i=0;i<180;i++)stepBlocks(st,.03,[{x,z}]);
 assert.ok(st.slides[0]<1&&!inside(x,z,slab(walls[0],st.slides[0])));
 assert.equal(st.slides[1],1);
});
