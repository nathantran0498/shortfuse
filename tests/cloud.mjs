import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {SignJWT,generateKeyPair} from 'jose';
import {serve,identity} from '../worker/index.js';
import {nextPacket,acknowledge} from '../src/cloud/sync.js';
import {options} from '../tools/cloud-options.mjs';
import {newWallet} from '../src/weapons/skin-choice.js';
import {matchCoins,parseSave} from '../src/core/player-save.js';
import {season} from '../src/modes/pvp/ranked.js';

const origin='https://nathantran0498.github.io';
function backend(t,allowImport=true){
  const sql=new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../worker/migrations/0001_players.sql',import.meta.url),'utf8'));
  t.after(()=>sql.close());
  const DB={prepare:q=>({bind:(...args)=>({
    first:()=>sql.prepare(q).get(...args),
    run:()=>({meta:sql.prepare(q).run(...args)})
  })})};
  const env={DB,ALLOWED_ORIGINS:origin,FIREBASE_PROJECT_ID:'test',ALLOW_GUEST_IMPORT:String(allowImport)};
  return async(method='GET',data,token='one',source=origin)=>{
    const req=new Request('https://api.test/v1/save',{method,headers:{
      Origin:source,Authorization:token?'Bearer '+token:'','Content-Type':'application/json'
    },body:data?JSON.stringify(data):undefined});
    const res=await serve(req,env,async id=>({sub:id,email:'test@example.com',email_verified:id!=='unverified'}));
    if(source===origin)assert.equal(res.headers.get('Access-Control-Allow-Origin'),origin);
    return {status:res.status,...(res.status===204?{}:await res.json())};
  };
}
const guest={game:'Shortfuse',version:2,name:'Alice',wallet:{...newWallet(),coins:5000},
  settings:{volume:56,mouse:100,music:false},history:[]};
const packet=(revision,...commands)=>({revision,batch:crypto.randomUUID(),commands});
test('Cloud config exports only public values and rejects cleartext origins outside local development',()=>{
  assert.equal(options(''),null);
  const publicWeb={apiKey:'AIzaTest',appId:'1:765:web:deadbeef',projectId:'shortfuse-test',authDomain:'example.com'};
  const raw=workerURL=>JSON.stringify({...publicWeb,workerURL,unused:'not for the browser'});
  assert.deepEqual(options(raw('https://worker.example.org/')),{firebase:publicWeb,workerURL:'https://worker.example.org'});
  assert.throws(()=>options(raw('http://worker.example.org')));
  assert.throws(()=>options(raw('https://worker.example.org/path')));
});
test('Worker verifies signed Firebase ID tokens, audience, issuer and expiry',async()=>{
  const {publicKey,privateKey}=await generateKeyPair('RS256');
  const sign=(project,issuer,ttl)=>new SignJWT({auth_time:Math.floor(Date.now()/1000),email_verified:true})
    .setProtectedHeader({alg:'RS256',kid:'test'}).setIssuedAt().setSubject('abc')
    .setAudience(project).setIssuer('https://securetoken.google.com/'+issuer).setExpirationTime(ttl).sign(privateKey);
  assert.equal((await identity(await sign('p','p','1h'),'p',publicKey)).sub,'abc');
  await assert.rejects(identity(await sign('other','p','1h'),'p',publicKey));
  await assert.rejects(identity(await sign('p','other','1h'),'p',publicKey));
  await assert.rejects(identity(await sign('p','p',1),'p',publicKey));
});
test('Only the verified owner can see their profile and only the first login can import a save',async t=>{
  const api=backend(t);
  assert.equal((await api('OPTIONS')).status,204);
  assert.equal((await api('GET',null,'one','https://other.example')).status,403);
  assert.equal((await api('GET',null,'')).status,401);
  assert.equal((await api('GET',null,'unverified')).status,403);
  assert.equal((await api('POST',{guest,uid:'two'})).status,201);
  assert.equal((await api('GET',null,'two')).save,null);
  assert.equal((await api('POST',{guest})).status,409);
  assert.equal((await api()).save.wallet.coins,5000);
  assert.equal((await backend(t,false)('POST',{guest})).status,422);
  assert.equal((await api('POST',{name:'Bob',coins:999},'two')).save.wallet.coins,0);
});
test('Server prices purchases and replays lost responses once without accepting blind overwrites',async t=>{
  const api=backend(t);
  await api('POST',{guest});
  const buy=packet(1,{type:'buy',id:'goldsmith',active:true,price:0});
  const result=await api('PATCH',buy);
  assert.equal(result.save.wallet.coins,100);
  assert.deepEqual(result.save.wallet.owned,['goldsmith']);
  assert.equal((await api('PATCH',buy)).revision,2);
  assert.equal((await api('PATCH',packet(1,{type:'prefs',prefs:{'shortfuse.name':'X'}}))).status,409);
  for(const cmd of [{type:'buy',id:'goldsmith-ak',active:true},{type:'prefs',prefs:{'shortfuse.wallet':'{}'}},
    {type:'equip',id:'jadestone-p228',active:true},{type:'mission',id:'kills',amount:50,roll:.01}]){
    assert.equal((await api('PATCH',packet(2,{type:'equip',id:'goldsmith',active:false},cmd))).status,422);
  }
  assert.equal((await api()).save.wallet.equipped,'goldsmith');
  const [a,b]=await Promise.all(['A','B'].map(name=>api('PATCH',packet(2,{type:'prefs',prefs:{'shortfuse.name':name}}))));
  assert.deepEqual([a.status,b.status].sort(),[200,409]);
});
test('D1 charges exactly 3000 per agent, ignores injected ownership and retries a purchase only once',async t=>{
  const api=backend(t);
  const command=id=>({type:'unlockAgent',id,price:0});
  const initial=await api('POST',{guest:{...guest,career:{unlockedAgents:['Warden']},unlockedAgents:['Coda']}});
  assert.equal(initial.career.unlockedAgents,undefined);
  for(const id of ['Bastion','Scout','Miro','Suture','Myth','__proto__','fake',null]){
    assert.equal((await api('PATCH',packet(1,command(id)))).status,422);
  }
  const purchase=packet(1,command('Warden'));
  const paid=await api('PATCH',purchase);
  assert.equal(paid.status,200);
  assert.equal(paid.save.wallet.coins,2000);
  assert.deepEqual(paid.career.unlockedAgents,['Warden']);
  assert.deepEqual((await api('PATCH',purchase)).career,paid.career);
  assert.equal((await api('PATCH',packet(2,command('Bruma')))).status,422);
  assert.equal((await api()).save.wallet.coins,2000);
  const rich={...guest,wallet:{...guest.wallet,coins:6000}};
  await api('POST',{guest:rich},'two');
  assert.equal((await api('PATCH',packet(1,command('Vitra')),'two')).status,200);
  assert.equal((await api('PATCH',packet(2,command('Vitra')),'two')).status,422);
  assert.equal((await api('PATCH',packet(2,command('Coda')),'two')).save.wallet.coins,0);
  assert.deepEqual((await api('GET',null,'two')).career.unlockedAgents,['Vitra','Coda']);
  assert.deepEqual((await api()).career.unlockedAgents,['Warden']);
});
test('Campaign pays for all sixteen waves, stores a personal best and rejects repeating the final wave',async t=>{
  const api=backend(t);
  await api('POST',{name:'Alice'});
  const finish={type:'campaign',level:'hard',damage:5000,place:1};
  assert.equal((await api('PATCH',packet(1,finish))).status,422);
  const result=await api('PATCH',packet(1,...Array.from({length:15},(_,i)=>({type:'wave',level:'hard',wave:i+1})),finish));
  assert.equal(result.save.wallet.coins,75);
  assert.equal(result.career.xp,525);
  assert.deepEqual(result.save.outbreak.hard,{wave:16,wins:1});
  assert.equal((await api('PATCH',packet(2,finish))).status,422);
});
test('Rank and match coins are computed from the board, never from the submitted Elo, points or coins',async t=>{
  const api=backend(t);
  await api('POST',{name:'Alice'});
  const roster=Array.from({length:10},(_,i)=>({team:i<5?0:1,hero:'Scout',name:'Bot '+i,rating:1000,
    stats:{kills:9,deaths:1,assists:2},combat:{hits:70,damage:1090,heads:5,bonus:0,plants:0,defuses:0}}));
  const match={map:'lab',time:Date.now(),rounds:14,scores:[9,5],viewer:0,roster,
    ranked:{season:season(),games:22,elo:2999,points:2900,delta:30}};
  const cmd={type:'match',match,reward:900000};
  const result=await api('PATCH',packet(1,cmd));
  assert.equal(result.save.ranked.games,1);
  assert.equal(result.save.ranked.points,null);
  assert.notEqual(result.save.ranked.elo,2999);
  assert.equal(result.save.wallet.coins,matchCoins(match));
  assert.equal((await api('PATCH',packet(2,cmd))).status,422);
});
test('Pending commands keep a stable request ID across refreshes, even with changes during a sync',()=>{
  const data={revision:3,queue:[{type:'buy',id:'goldsmith',active:true}],values:{local:true}};
  const first=nextPacket(data);
  data.queue.push({type:'equip',id:'goldsmith',active:false});
  assert.deepEqual(nextPacket(JSON.parse(JSON.stringify(data))),first);
  const next=acknowledge(data,first,{revision:4,updatedAt:1});
  assert.equal(next.queue.length,1);
  assert.equal(next.values.local,true);
  const final=acknowledge(next,nextPacket(next),{revision:5,save:parseSave(JSON.stringify(guest))});
  assert.equal(final.queue.length,0);
  assert.equal(final.values['shortfuse.name'],'Alice');
});
test('Mission completion and settings are synced together and replaying the request never duplicates coins',async t=>{
  const api=backend(t);
  const missions=[{id:'kills',progress:49},{id:'wins',progress:7},{id:'bomb',progress:0}];
  await api('POST',{guest:{...guest,wallet:{...guest.wallet,missions}}});
  const batch=packet(1,{type:'mission',id:'kills',amount:1,roll:0.3},
    {type:'prefs',prefs:{'shortfuse.volume':'35','shortfuse.mouse':'165','shortfuse.music':'on',
      'shortfuse.controls':JSON.stringify({sight:{offset:8}})}});
  const {save}=await api('PATCH',batch);
  assert.equal(save.wallet.coins,5050);
  assert.equal(save.wallet.missions[1].progress,7);
  assert.equal(save.wallet.missions[0].progress,0);
  assert.equal(save.settings.volume,35);
  assert.equal(save.settings.music,true);
  assert.equal(save.settings.mouse,165);
  assert.equal(save.settings.controls.sight.offset,8);
  assert.deepEqual((await api('PATCH',batch)).save,save);
});

test('Defeat pays XP for whole stages only and cannot pay twice or advance the coin wallet',async t=>{
  const api=backend(t);
  await api('POST',{name:'Willow'});
  const loss={type:'campaignLoss',level:'hard',wave:9,place:2,damage:15050};
  const start={type:'campaignStart',level:'hard'};
  assert.equal((await api('PATCH',packet(1,loss))).status,422);
  const waves=Array.from({length:9},(_,i)=>({type:'wave',level:'hard',wave:i+1}));
  assert.equal((await api('PATCH',packet(1,start,...waves,{...loss,wave:12}))).status,422);
  const result=packet(1,start,...waves,loss);
  const first=await api('PATCH',result);
  assert.equal(first.career.xp,226);
  assert.equal(first.save.wallet.coins,0);
  assert.deepEqual(first.career.agents,{});
  assert.equal((await api('PATCH',result)).career.xp,226);
  assert.equal((await api('PATCH',packet(2,loss))).status,422);
  assert.equal((await api('PATCH',packet(2,start,{...loss,wave:0,damage:401}))).career.xp,229);
});

test('Worker refuses unearned cosmetics and XP, leaving the server snapshot untouched',async t=>{
  const api=backend(t);
  const result=await api('POST',{guest:{...guest,career:{xp:9000,look:{frame:'free'}}}});
  assert.equal(result.career.xp,0);
  assert.equal(result.career.look.frame,null);
  assert.equal((await api('PATCH',packet(1,{type:'cosmetic',kind:'frame',id:'free'}))).status,422);
  assert.equal((await api('PATCH',packet(1,{type:'prefs',prefs:{'shortfuse.career':'{}'}}))).status,422);
  assert.deepEqual((await api()).career,result.career);
});

test('Account keeps agent totals, rank and XP when a new season starts at midnight in Vietnam',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-14T16:59:59.000Z')});
  const api=backend(t);
  const ranked={season:'2026-Q4',points:1304,elo:1305,games:8};
  await api('POST',{guest:{...guest,ranked}});
  const roster=Array.from({length:10},(_,i)=>({team:i<5?0:1,hero:i?'Scout':'Bruma',name:'Participant '+i,rating:1320,
    stats:{kills:i?1:12,deaths:8,assists:3},combat:{hits:30,damage:1350,heads:5,bonus:5,plants:1,defuses:0}}));
  const board=()=>({type:'match',match:{map:'temple',time:Date.now(),rounds:15,scores:[9,6],viewer:0,roster,
    ranked:{...ranked,season:season(),games:9,points:1324,delta:20}}});
  const last=await api('PATCH',packet(1,board()));
  assert.equal(last.save.ranked.season,'1');
  assert.equal(last.save.ranked.games,9);
  t.mock.timers.tick(1000);
  const first=await api('PATCH',packet(2,board()));
  assert.equal(first.save.ranked.season,'2');
  assert.equal(first.save.ranked.games,1);
  assert.equal(first.save.ranked.points,null);
  assert.equal(first.career.seasons['1'].points,last.save.ranked.points);
  assert.equal(first.career.xp,400);
  assert.equal(first.career.agents.Bruma.games,2);
  assert.deepEqual(first.career.ranked.map(x=>x.season),['2','1']);
});

test('D1 grants one draw on clear, protects the roll and persists a lost response',async t=>{
  const api=backend(t);
  const level='nightmare';
  const start={type:'campaignStart',level};
  const fake={type:'openGift',level,ticket:1,slot:4,amount:999999,id:'fake',days:0};
  const initial=await api('POST',{guest:{...guest,career:{gifts:{nightmare:{issued:500,opened:0}}}}});
  assert.equal(initial.career.gifts,undefined);
  assert.equal((await api('PATCH',packet(1,fake))).status,422);
  const loss=await api('PATCH',packet(1,start,{type:'campaignLoss',level,wave:0,place:1,damage:500}));
  assert.equal(loss.career.gifts,undefined);
  const victory=packet(2,start,...Array.from({length:15},(_,i)=>({type:'wave',level,wave:i+1})),
    {type:'campaign',level,place:1,damage:9000});
  const clear=await api('PATCH',victory);
  assert.deepEqual(clear.career.gifts[level],{issued:1,opened:0});
  assert.deepEqual((await api('PATCH',victory)).career.gifts,clear.career.gifts);
  assert.equal((await api('PATCH',packet(3,{...fake,level:'normal'}))).status,422);
  assert.equal((await api('PATCH',packet(3,fake,fake))).status,422);
  const pick=packet(3,fake),result=await api('PATCH',pick);
  assert.equal(result.status,200);
  assert.equal(result.career.gifts.last.slot,4);
  assert.equal(result.career.gifts[level].opened,1);
  assert.notEqual(result.career.gifts.last.id,'fake');
  assert(result.save.wallet.coins-clear.save.wallet.coins<=500);
  const retry=await api('PATCH',pick);
  assert.equal(retry.revision,result.revision);
  assert.deepEqual(retry.career,result.career);
  assert.deepEqual(retry.save,result.save);
  assert.equal((await api('PATCH',packet(3,{...fake,slot:2}))).status,409);
  assert.equal((await api('PATCH',packet(4,{...fake,slot:2}))).status,422);
  assert.deepEqual((await api()).career.gifts,result.career.gifts);
});
