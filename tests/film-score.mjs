import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filmScore} from '../src/audio/film-score.js';
import {stages} from '../src/modes/campaign/scenario-stages.js';

test('All four campaign films have independent local music files',()=>{
  const files=stages.map(s=>s.exitScore).filter(Boolean);
  assert.equal(new Set(files).size,4);
  for(const file of files)assert(readFileSync(new URL('../assets/sounds/'+file,import.meta.url)).length>5000);
});

function rig(t){
  const nodes=[],levels=[],requests=[];
  const ctx={
    currentTime:8,
    createGain(){
      const gain={setTargetAtTime(value){this.value=value;}};
      levels.push(gain);
      return {gain,connect:to=>to,disconnect(){}};
    },
    createBufferSource(){
      const node={
        connect:to=>to,disconnect(){},start(...args){this.args=args;},stop(at){this.stopAt=at;}
      };
      nodes.push(node);return node;
    },
    decodeAudioData:async()=>({duration:13})
  };
  t.mock.method(globalThis,'fetch',async(url,{signal})=>{
    requests.push({url,signal});
    return {ok:true,arrayBuffer:async()=>new ArrayBuffer(0)};
  });
  return {nodes,levels,requests,ctx,loaded:()=>new Promise(r=>setImmediate(r))};
}

test('The score follows the picture on late load, pause, long stalls, mute and release',async t=>{
  const {nodes,levels,requests,ctx,loaded}=rig(t);
  const score=filmScore(ctx,{},'exit.mp3',1);
  score.sync(0);assert.equal(nodes.length,0);
  await loaded();
  score.sync(2);
  assert.deepEqual(nodes[0].args,[8,2]);
  const volume=levels[0].value;
  score.mix(.5);assert.equal(levels[0].value,volume/2);
  score.mix(0);assert.equal(levels[0].value,0);
  score.mix(1);score.sync(2);assert.equal(nodes.length,1);
  ctx.currentTime+=.03;score.sync(2.03);assert.equal(nodes.length,1);
  ctx.currentTime+=2;score.sync(2.23);
  assert.deepEqual(nodes[1].args,[ctx.currentTime,2.23]);assert(nodes[0].stopAt);
  score.dispose();assert(nodes[1].stopAt);
  assert.equal(requests.length,1);assert(requests[0].signal.aborted);
  score.sync(3);assert.equal(nodes.length,2);
});

test('Muted playback skips downloading and late decoding cannot leak into the next shop',async t=>{
  const {nodes,requests,ctx,loaded}=rig(t);
  const score=filmScore(ctx,{},'departure.mp3',0);
  score.sync(0);assert.equal(requests.length,0);
  score.mix(.3);assert.equal(requests.length,1);
  score.dispose();await loaded();
  score.sync(5);assert.equal(nodes.length,0);
});
