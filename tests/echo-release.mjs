import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {campaignRoute,echoURL,echoStages} from '../src/modes/campaign/scenario-route.js';
import {campaign,draft,advance,restore,attach,boundary} from '../src/modes/campaign/echo-campaign.js';
import {battle} from '../src/modes/campaign/breach-combat.js';
import {stamp,validCheckpoint} from '../src/core/checkpoint.js';
import {applyCommands,createPlayer} from '../worker/progress.js';
import {campaignXP} from '../src/core/career.js';

const team=['Scout','Warden','Myth','Bruma'];
const id=()=>crypto.randomUUID();
const level='hard';
const start=runId=>({type:'campaignStart',campaign:'echo',level,runId,at:Date.now()});
const wave=(runId,wave)=>({type:'wave',level,runId,wave,at:Date.now()});
test('ECHO has independent artwork and difficulty links, always starting at BREACH',()=>{
  assert.equal(campaignRoute('?campaign=echo').screen,'difficulty');
  assert.deepEqual(echoStages.map(s=>s.name),['BREACH','TRANSIT','MIRAGE','NEXUS']);
  for(const key of ['normal','hard','nightmare','campaign']){
    const image=readFileSync('assets/textures/echo/'+key+'.webp');
    assert.equal(image.toString('ascii',8,12),'WEBP');
    if(key==='campaign')continue;
    const route=campaignRoute(new URL(echoURL({id:key})+'&stage=4','https://example.org/').search);
    assert.equal(route.screen,'draft');assert.equal(route.entry.name,'BREACH');
    assert.equal(route.difficulty.id,key);
  }
});
test('ECHO packs contain all enemy GLBs, with no duplicate player models',()=>{
  const folder='assets/models/echo/';
  const list='Alpha Architect Beta Bulwark Engineer Griffin Juggernaut Marksman Replica Sentinel Sentry Specter Trooper Wasp'.split(' ');
  assert.deepEqual(readdirSync(folder).sort(),list.map(n=>n+'.bin'));
  for(const name of list){
    const file=gunzipSync(readFileSync(folder+name+'.bin'));
    assert.equal(file.toString('ascii',0,4),'glTF');
    assert.equal(file.readUInt32LE(8),file.length);
  }
});
test('ECHO saves a resumable party, replays wave receipts only once and never issues a Hive gift',()=>{
  const state=createPlayer({name:'Scout'}),runId=id();
  const original=structuredClone(state.save.outbreak),gifts=structuredClone(state.career.gifts);
  let run=campaign(team,1);run=advance(run,run,draft(run),0);
  run.resume=boundary(attach(battle(),run),1);
  const c=stamp({id:runId,mode:'echo',level,stage:1,wave:0,bestWave:0,
    party:team.map(hero=>({name:hero,hero})),echo:run});
  assert.ok(validCheckpoint(c));
  assert.ok(!validCheckpoint({...c,level:'normal'}));
  assert.ok(!validCheckpoint({...c,wave:3}));
  applyCommands(state,[start(runId),{type:'checkpoint',checkpoint:c}]);
  assert.equal(state.run.mode,'echo');
  assert.deepEqual(restore(JSON.stringify({time:c.savedAt,run:state.run.checkpoint.echo})).party,run.party);
  for(let n=1;n<=15;n++)applyCommands(state,[wave(runId,n)]);
  const end={type:'campaign',runId,level,damage:10000,place:1,time:Date.now()};
  applyCommands(state,[end]);applyCommands(state,[end]);
  assert.equal(state.run,null);assert.equal(state.save.wallet.coins,125);
  assert.equal(state.career.xp,campaignXP(10000,1,4));
  assert.deepEqual(state.save.outbreak,original);assert.deepEqual(state.career.gifts,gifts);
});
test('ECHO losses only credit completed stages, with no shared OUTBREAK progress',()=>{
  const s=createPlayer({name:'Scout'}),runId=id(),original=structuredClone(s.save.outbreak);
  applyCommands(s,[start(runId),...Array.from({length:7},(_,i)=>wave(runId,i+1)),
    {type:'campaignLoss',level,runId,wave:7,place:1,damage:10000,time:Date.now()}]);
  assert.equal(s.save.wallet.coins,106);assert.equal(s.career.xp,campaignXP(10000,1,1));
  assert.deepEqual(s.save.outbreak,original);
});
