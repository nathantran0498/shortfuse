// Validate walkable continuity against the collision footprints built with the actual geometry.
import {allowed,entrances,ground,phaseStart} from '../../../src/maps/transit-layout.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const blocks=JSON.parse(readFileSync(process.argv[2]));
const key=(x,z)=> (x+180)*800+z+100;
function visit(step,from,targets,up=false){
  const [sx,sz]=from.map(n=>Math.round(n*5));
  const seen=new Set([key(sx,sz)]),frontier=[[sx,sz]];
  assert.ok(allowed(sx/5,sz/5,step,up,blocks),'blocked spawn '+step);
  for(let i=0;i<frontier.length;i++){
    const [x,z]=frontier[i];
    for(const [a,b] of [[x-1,z],[x+1,z],[x,z+1],[x,z-1]]){
      if(!seen.has(key(a,b))&&allowed(a/5,b/5,step,up,blocks)&&
          Math.abs(ground(a/5,b/5,step,up)-ground(x/5,z/5,step,up))<.15){
        seen.add(key(a,b));frontier.push([a,b]);
      }
    }
  }
  for(const [x,z] of targets)assert.ok(seen.has(key(Math.round(x*5),Math.round(z*5))),'unreachable '+step+' / '+x+' / '+z);
  console.log(step,up?'roof':'deck',seen.size,targets.length);
}
for(const [i,[x,,z]] of entrances.entries())assert.ok(allowed(x,z,phaseStart[i],false,blocks),'entry '+i);
visit(0,[-12,103],[[-20,88],[-25.4,80],[-20,70],[-19,79.4]]);
visit(1,[-19,79.4],[[-8,81.2]]);
visit(2,[-8,81.2],[[-6.2,89.4]]);
visit(3,[-6.2,89.4],[[-1.4,90]]);
visit(4,[-1.4,90],[[0,93.6],[0,67.6],[1,71]]);
visit(4,[0,93.6],[[0,67.6]],true);
visit(5,[1,71],[[-1,60]]);
visit(6,[-1,60],[[0,37]]);
visit(7,[0,37],[[1,42]]);
visit(8,[1,42],[[-1,30]]);
visit(9,[-1,30],[[0,37]]);
visit(10,[0,37],[[0,-4.6],[0,16],[0,58]]);
