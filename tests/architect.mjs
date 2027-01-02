import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../vendor/three.module.min.js';
import {frameEffects,state,sequences} from '../src/modes/campaign/echo-architect.js';
function anchor(n){
 const arm=Number(n[1])||0;
 return new Vector3(arm*1.7,n==='Lens'?3.3:1.8,1);
}
test('NEXUS uses 16 distinct sequences, warning before copied ultimate',()=>{
 assert.equal(new Set(sequences.map(d=>d.key)).size,16);
 const before=state('Replicate',1.4),after=state('Replicate',2.85);
 assert.deepEqual([before.scan,before.flash,after.scan,after.flash],[1,0,0,1]);
});
test('Override opens the core, emergency countdown lasts 30 s and both endings switch off power',()=>{
 assert.equal(state('Override',0).breach,0);
 assert.equal(state('Override',2).breach,1);
 assert.equal(state('Charge',0).remaining,30);
 assert.equal(state('Charge',30).remaining,0);
 assert.deepEqual([0,.95,1.92].map(t=>state('Shutdown',t).terminals),[0,1,2]);
 assert.equal(state('Shutdown',3).power,0);
 assert.equal(state('Collapse',4.6).power,0);
});
test('Sparks and fire stay at the damaged manipulator and reset on rewind',()=>{
 const earlier=frameEffects('Break',.34,anchor);
 for(const t of [1.2,2.3,3.97]){
  const {burn,smoke}=frameEffects('Break',t,anchor);
  assert.ok(burn&&smoke.length);
  for(let i=0;i<smoke.length;i+=6)assert.ok(Math.abs(smoke[i]-1.7)<.25);
 }
 assert.deepEqual(earlier,frameEffects('Break',.34,anchor));
 assert.equal(earlier.smoke.length,0);
});
test('VFX buffers stay finite and within their size limits at all animation phases',()=>{
 const points={Wasp:Array(360).fill([1,1,1]),Replica:Array(780).fill([2,2,2])};
 for(const {key,duration}of sequences){
  for(let i=0;i<=60;i++){
   const fx=frameEffects(key,i*duration/60,anchor,points);
   for(const [m,width]of [[fx.lines,9],[fx.faces,11],[fx.lights,6],[fx.smoke,6]]){
    assert.equal(m.length%width,0);
    assert.ok(m.every(Number.isFinite));
   }
   assert.ok(6*(fx.lines.length/9+fx.lights.length/6)+fx.faces.length*3/11<=36000);
   assert.ok(fx.smoke.length<=72*6);
  }
 }
});
