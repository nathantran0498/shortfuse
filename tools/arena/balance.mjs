// Usage: node tools/arena/balance.mjs --pairs 10 --seed 731 --workers 4 --out /tmp/shortfuse.json
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {parseArgs} from 'node:util';
import {writeFileSync} from 'node:fs';
import {report} from './report.mjs';
import {simulate,maps} from './match.mjs';
import {ranks} from '../../src/modes/pvp/ranked.js';

function runner() {
  for(const task of workerData) {
    const games=[task.ratings,[...task.ratings].reverse()].map((ratings,i)=>
      simulate({...task,ratings,seed:task.seed+i}));
    parentPort.postMessage({id:task.id,games});
  }
}

async function main() {
  const {values}=parseArgs({options:{pairs:{type:'string',default:'10'},workers:{type:'string',default:'4'},
    seed:{type:'string',default:'731'},out:{type:'string'},dt:{type:'string',default:'.1'}}});
  const pairs=Number(values.pairs),seed=Number(values.seed),dt=Number(values.dt);
  const count=Math.min(availableParallelism(),Number(values.workers));
  if(![pairs,count,seed].every(n=>Number.isSafeInteger(n)&&n>0) || !(dt>=.02&&dt<=.1))
    throw RangeError('Use positive integer pairs, workers and seed. Tick must be 0.02–0.1 s.');
  const tasks=[];
  const rating=i=>Math.min(i*300+150,2700);
  for(let k=0;k<pairs;k++) for(let i=0;i<ranks.length;i++) for(const j of [i,i+1]) {
    if(j>=ranks.length) continue;
    const id=tasks.length;
    tasks.push({id,map:maps[(k+i+(j-i)*2)%maps.length],seed:seed+2*id,dt,ratings:[rating(i),rating(j)]});
  }
  const results=[];
  let done=0;
  await Promise.all(Array.from({length:Math.min(count,tasks.length)},(_,i)=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:tasks.filter(t=>t.id%count===i)});
    worker.on('message',result=>{
      results[result.id]=result;
      if(++done%10===0) console.error(done*2+'/'+tasks.length*2);
    });
    worker.once('error',reject);
    worker.once('exit',code=>code?reject(Error('Worker exit '+code)):resolve());
  })));
  const summary=report(results);
  console.table(summary.sides);console.table(summary.groups);console.table(summary.matchups);console.table(summary.layouts);console.table(summary.stats);
  if(values.out) writeFileSync(values.out,JSON.stringify({seed,pairs,dt,...summary,results},null,2)+'\n');
}
if(isMainThread) await main();
else runner();
