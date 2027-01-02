import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {SignJWT,generateKeyPair} from 'jose';
import {serve,identity} from '../worker/index.js';
import {nextPacket,acknowledge,reconcilePull} from '../src/cloud/sync.js';
import {options} from '../tools/cloud-options.mjs';
import {newWallet,gildedSpring,walletKey} from '../src/weapons/skin-choice.js';
import {matchCoins,parseSave} from '../src/core/player-save.js';
import {season} from '../src/modes/pvp/ranked.js';

const origin='https://nathantran0498.github.io';
function backend(t,allowImport=true){
  const sql=new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../worker/migrations/0001_players.sql',import.meta.url),'utf8'));
  sql.exec(readFileSync(new URL('../worker/migrations/0002_sessions.sql',import.meta.url),'utf8'));
  sql.exec(readFileSync(new URL('../worker/migrations/0003_gift_timer.sql',import.meta.url),'utf8'));
  t.after(()=>sql.close());
  const DB={prepare:q=>({bind:(...args)=>({
    first:()=>sql.prepare(q).get(...args),
    run:()=>({meta:sql.prepare(q).run(...args)})
  })})};
  const env={DB,ALLOWED_ORIGINS:origin,FIREBASE_PROJECT_ID:'test',ALLOW_GUEST_IMPORT:String(allowImport)};
  const tab=crypto.randomUUID();
  async function call(method='GET',data,token='one',source=origin,id=tab,path='/v1/save'){
    if(id===tab && path==='/v1/save')await call('POST',null,token,source,id,'/v1/session');
    const req=new Request('https://api.test'+path,{method,headers:{
      ...(id?{'X-Shortfuse-Session':id}:{}),
      Origin:source,Authorization:token?'Bearer '+token:'','Content-Type':'application/json'
    },body:data?JSON.stringify(data):undefined});
    const res=await serve(req,env,async id=>({sub:id,email:'test@example.com',email_verified:id!=='unverified'}));
    if(source===origin)assert.equal(res.headers.get('Access-Control-Allow-Origin'),origin);
    return {status:res.status,...(res.status===204?{}:await res.json())};
  }
  return Object.assign(call,{DB});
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
test('A server wallet adjustment refreshes once at the same revision without replacing pending actions',()=>{
  const save=parseSave(JSON.stringify(guest));
  const remote={revision:3,updatedAt:1,save};
  const local=reconcilePull({queue:[],revision:2,values:{}},remote);
  assert.equal(reconcilePull(local,remote),local);
  save.wallet.coins+=500;
  remote.updatedAt++;
  const updated=reconcilePull(local,remote);
  assert.equal(JSON.parse(updated.values[walletKey]).coins,save.wallet.coins);
  assert.equal(reconcilePull(updated,remote),updated);
  local.queue.push({type:'buy',id:'goldsmith',active:true});
  assert.equal(reconcilePull(local,remote),local);
  assert.throws(()=>reconcilePull(updated,{...remote,revision:2}),/conflict/);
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

test('Ending a failed run credits damage plus scaled placement and XP once without a chest',async t=>{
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
  assert.equal(first.save.wallet.coins,159);
  assert.equal(first.career.gifts,undefined);
  assert.deepEqual(first.save.outbreak.hard,{wave:9,wins:0});
  assert.deepEqual(first.career.agents,{});
  const duplicate=await api('PATCH',result);
  assert.equal(duplicate.career.xp,226);
  assert.equal(duplicate.save.wallet.coins,159);
  assert.equal((await api('PATCH',packet(2,loss))).status,422);
  const noStage=await api('PATCH',packet(2,start,{...loss,wave:0,damage:401}));
  assert.equal(noStage.career.xp,229);
  assert.equal(noStage.save.wallet.coins,163);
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

test('Only one tab may own a UID, and a stale logout cannot evict a new session',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const api=backend(t),a=crypto.randomUUID(),b=crypto.randomUUID();
  const lease=(id,method='POST',uid='one')=>api(method,null,uid,origin,id,'/v1/session');
  const save=(id,method='GET')=>api(method,method==='GET'?null:{guest},'one',origin,id);
  assert.equal((await save('')).status,428);
  assert.equal((await save(a)).status,423);
  const race=await Promise.all([lease(a),lease(b)]);
  assert.deepEqual(race.map(s=>s.status),[200,423]);
  assert.equal((await lease(b,'POST','two')).status,200);
  assert.equal((await save(a,'POST')).status,201);
  assert.equal((await save(b)).status,423);
  await lease(b,'DELETE');
  assert.equal((await lease(b)).error,'online');
  t.mock.timers.tick(60000);
  assert.equal((await lease(a)).status,200);
  t.mock.timers.tick(60000);
  assert.equal((await lease(b)).status,423);
  t.mock.timers.tick(30000);
  assert.equal((await lease(b)).status,200);
  await lease(a,'DELETE');
  assert.equal((await save(a,'PATCH')).status,423);
  assert.equal((await save(b)).save.name,'Alice');
  await lease(b,'DELETE');
  assert.equal((await lease(a)).status,200);
});

import {cleanup} from '../worker/sessions.js';
import {scenario} from '../src/modes/campaign/scenario-rules.js';
import {campaignSnapshot} from '../src/modes/campaign/scenario-checkpoint.js';
import {lifetime,stamp} from '../src/core/checkpoint.js';
import {matchSnapshot} from '../src/modes/pvp/match-checkpoint.js';
import {DefuseMatch} from '../src/modes/pvp/rounds.js';
import {TeamDeathmatch} from '../src/modes/pvp/tdm.js';
import {newAccount} from '../src/weapons/loadout.js';

function outbreakRun(){
  const s=scenario('Scout');
  s.runId=crypto.randomUUID();
  s.party.forEach((p,i)=>p.name='Agent '+i);
  s.offerCards();s.pickOpeningCard(0);
  const runId=s.runId,level='normal';
  const start={type:'campaignStart',runId,level,at:Date.now()};
  const wave=n=>({type:'wave',runId,level,wave:n});
  const finish={type:'campaign',runId,level,damage:45000,place:1};
  const checkpoint={type:'checkpoint',checkpoint:stamp(campaignSnapshot(s))};
  return {s,runId,start,wave,finish,checkpoint};
}
test('Named OUTBREAK runs ignore another start, stale actions and replays · one reward',async t=>{
  const api=backend(t),a=outbreakRun(),b=outbreakRun();
  await api('POST',{name:'Alice'});
  const result=await api('PATCH',packet(1,a.start,a.checkpoint));
  assert.equal(result.checkpoint.id,a.runId);
  const race=await api('PATCH',packet(2,b.start,b.checkpoint,b.wave(1),b.finish));
  assert.equal(race.status,200);
  assert.equal(race.checkpoint.id,a.runId);
  assert.equal((await api('PATCH',packet(3,a.wave(2)))).status,422);
  const finish=packet(3,...Array.from({length:15},(_,i)=>a.wave(i+1)),a.finish);
  const paid=await api('PATCH',finish);
  assert.equal(paid.checkpoint,null);
  assert.equal(paid.career.xp,725);
  assert.equal(paid.save.wallet.coins,475);
  assert.equal((await api('PATCH',finish)).save.outbreak.normal.wins,1);
  assert.equal((await api('PATCH',packet(4,a.finish))).save.wallet.coins,475);
});
for(const scheduled of [false,true])test('After exactly three hours an unfinished run is gone, without XP or payout · '+(scheduled?'cron':'read'),async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const api=backend(t),a=outbreakRun();
  await api('POST',{name:'Alice'});
  await api('PATCH',packet(1,a.start,...Array.from({length:15},(_,i)=>a.wave(i+1)),a.finish));
  const b=outbreakRun();
  await api('PATCH',packet(2,b.start,b.checkpoint));
  t.mock.timers.tick(lifetime-1);
  assert.equal((await api()).checkpoint.id,b.runId);
  t.mock.timers.tick(1);
  if(scheduled)await cleanup(api.DB);
  const result=await api();
  assert.equal(result.checkpoint,null);
  assert.equal(result.revision,3);
  const after=await api('PATCH',packet(3,b.checkpoint,b.wave(1),b.finish,{type:'prefs',prefs:{'shortfuse.name':'Bob'}}));
  assert.equal(after.save.name,'Bob');assert.equal(after.checkpoint,null);
  assert.equal(after.career.xp,725);
  verifyAutomatic(result); // The previous victory still has its own three-hour draw.
  assert.equal(after.save.wallet.coins,result.save.wallet.coins);
  assert.deepEqual(after.career.gifts,result.career.gifts);
  assert.deepEqual(after.save.outbreak.normal,{wave:16,wins:1});
});
test('TDM checkpoint and result close atomically. Abandon never changes match history',async t=>{
  const api=backend(t),game=new TeamDeathmatch();
  await api('POST',{name:'Alice'});
  const party=Array.from({length:6},(_,i)=>({...newAccount(),startTeam:i%2,hero:'Scout',name:'Bot '+i}));
  const id=crypto.randomUUID(),start={type:'matchStart',runId:id,mode:'tdm',map:'port',at:Date.now()};
  const c=stamp(matchSnapshot(id,'port',game,party,[]));
  assert.equal((await api('PATCH',packet(1,start,{type:'checkpoint',checkpoint:c}))).checkpoint.id,id);
  const match={time:Date.now(),map:'port',rounds:3,scores:[60,54],viewer:0,roster:c.party};
  const end={type:'match',runId:id,match};
  const result=await api('PATCH',packet(2,end));
  assert.equal(result.checkpoint,null);assert.equal(result.save.history.length,1);
  const newId=crypto.randomUUID();
  const res=await api('PATCH',packet(3,end,{...start,runId:newId},{type:'checkpoint',checkpoint:{...c,id:newId}}));
  assert.equal(res.checkpoint.id,newId);
  const dropped=await api('PATCH',packet(4,{type:'abandon',runId:newId}));
  assert.equal(dropped.checkpoint,null);assert.equal(dropped.save.history.length,1);
  assert.equal(dropped.save.wallet.coins,result.save.wallet.coins);
});

import {giftWindow} from '../src/core/outbreak-gifts.js';
function completeRun(a){
  return [a.start,...Array.from({length:15},(_,i)=>({...a.wave(i+1),at:Date.now()})),{...a.finish,time:Date.now()}];
}
function verifyAutomatic(result,coins=475){
  const gifts=result.career.gifts,prize=gifts.last;
  assert.equal(prize.automatic,true);
  assert.ok(prize.slot>=1&&prize.slot<=5);
  assert.equal(gifts.pending,undefined);
  assert.equal(gifts.normal.opened,1);
  assert.equal(result.save.wallet.coins,coins+(prize.amount??0));
  if(prize.kind==='skin')assert.equal(gifts.skins[prize.id],prize.until);
  else if(prize.kind!=='coins')assert.equal(result.career.look.expires[prize.kind],prize.until);
}
for(const scheduled of [false,true])test('A timed draw credits the account once at three hours · '+(scheduled?'cron':'read'),async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const api=backend(t),a=outbreakRun(),win=packet(1,...completeRun(a));
  await api('POST',{name:'Alice'});
  const won=await api('PATCH',win);
  assert.equal(won.career.gifts.pending[0].due,Date.now()+giftWindow);
  assert.equal(won.save.wallet.coins,475);
  assert.equal(won.career.xp,725);
  t.mock.timers.tick(giftWindow-1);
  await cleanup(api.DB);
  assert.equal((await api()).career.gifts.normal.opened,0);
  t.mock.timers.tick(1);
  if(scheduled){
    await Promise.all([cleanup(api.DB),cleanup(api.DB)]);
    const row=await api.DB.prepare('SELECT snapshot FROM players WHERE uid=?').bind('one').first();
    verifyAutomatic(JSON.parse(row.snapshot));
  }
  const prize=await api();
  verifyAutomatic(prize);
  assert.equal(prize.revision,2);
  assert.deepEqual((await api('PATCH',win)).career,prize.career);
  const late=await api('PATCH',packet(2,{type:'openGift',level:'normal',slot:4,ticket:1},
    {type:'prefs',prefs:{'shortfuse.name':'Anna'}}));
  assert.equal(late.status,200);
  assert.equal(late.save.name,'Anna');
  assert.deepEqual(late.career,prize.career);
  assert.deepEqual(late.save.wallet,prize.save.wallet);
  assert.equal((await api('PATCH',packet(3,...win.commands))).save.outbreak.normal.wins,1);
});
test('A manual draw just before expiry cancels only its own timer',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const api=backend(t),a=outbreakRun();
  await api('POST',{name:'Alice'});
  await api('PATCH',packet(1,...completeRun(a)));
  t.mock.timers.tick(60000);
  await api('PATCH',packet(2,...completeRun(outbreakRun())));
  t.mock.timers.tick(giftWindow-60001);
  const opened=await api('PATCH',packet(3,{type:'openGift',level:'normal',slot:2,ticket:1}));
  assert.equal(opened.career.gifts.pending.length,1);
  assert.equal(opened.career.gifts.last.slot,2);
  t.mock.timers.tick(1);
  await cleanup(api.DB);
  assert.deepEqual((await api()).career.gifts,opened.career.gifts);
  t.mock.timers.tick(60000);
  const next=await api();
  assert.equal(next.career.gifts.normal.opened,2);
  assert.equal(next.career.gifts.last.automatic,true);
  assert.equal(next.career.gifts.last.ticket,2);
  assert.equal(next.career.gifts.pending,undefined);
});
test('A completed run survives cleanup, even when the final wave marker arrives in a separate batch',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const api=backend(t),a=outbreakRun(),events=completeRun(a);
  await api('POST',{name:'Alice'});
  await api('PATCH',packet(1,...events.slice(0,-2)));
  t.mock.timers.tick(60000);
  const time=Date.now();
  t.mock.timers.tick(lifetime-59000);
  await cleanup(api.DB);
  const partial=await api('PATCH',packet(2,events.at(-2)));
  assert.equal(partial.checkpoint,null);
  assert.equal(partial.career.xp,0);
  const won=await api('PATCH',packet(3,{...a.finish,time}));
  assert.equal(won.career.xp,725);
  assert.equal(won.save.wallet.coins,475);
  assert.equal(won.career.outbreakResult,a.runId);
  assert.equal(won.career.gifts.pending[0].due,time+giftWindow);
  assert.equal(won.save.outbreak.normal.wins,1);
  t.mock.timers.tick(59000);
  verifyAutomatic(await api());
});
test('An entirely delayed victory grants coins, XP and an overdue draw on first sync only',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const api=backend(t),a=outbreakRun(),win=packet(1,...completeRun(a));
  await api('POST',{name:'Alice'});
  t.mock.timers.tick(giftWindow+60000);
  const result=await api('PATCH',win);
  assert.equal(result.career.xp,725);
  assert.equal(result.save.outbreak.normal.wins,1);
  verifyAutomatic(result);
  assert.deepEqual((await api('PATCH',win)).career,result.career);
  assert.deepEqual((await api('PATCH',packet(2,...win.commands))).save,result.save);
});
test('No late result can revive abandoned, incomplete or expired play',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const api=backend(t),a=outbreakRun(),start=completeRun(a).slice(0,-1);
  await api('POST',{name:'Alice'});
  await api('PATCH',packet(1,...start,{type:'abandon',runId:a.runId}));
  const b=outbreakRun(),events=completeRun(b);
  await api('PATCH',packet(2,...events.slice(0,-2)));
  t.mock.timers.tick(lifetime);
  const result=await api('PATCH',packet(3,{...a.finish,time:a.start.at},events.at(-1),events.at(-2),{...b.finish,time:Date.now()}));
  assert.equal(result.career.xp,0);
  assert.equal(result.career.gifts,undefined);
  assert.equal(result.checkpoint,null);
  assert.equal(result.save.wallet.coins,0);
});

test('Gilded Spring is priced and equipped atomically, including partial collections',async t=>{
  t.mock.timers.enable({apis:['Date'],now:gildedSpring.start});
  const ids=['gilded-spring-acr','gilded-spring-usp','gilded-spring-war-fan'];
  const cmd={type:'buyBundle',id:'gilded-spring',price:0,items:['goldsmith']};
  for(const [owned,price] of [[[],11000],[[ids[0]],5500],[[ids[1]],5500],[[ids[2]],5500]]){
    const api=backend(t);
    const wallet={coins:price,owned:['goldsmith','goldsmith-hatchet',...owned],equipped:['goldsmith','goldsmith-hatchet']};
    await api('POST',{guest:{...guest,wallet}});
    const buy=packet(1,cmd);
    const saved=(await api('PATCH',buy)).save.wallet;
    assert.equal(saved.coins,0);
    assert.deepEqual(saved.equipped,['goldsmith',...ids]);
    assert.deepEqual(saved.owned,[...new Set([...wallet.owned,...ids])]);
    assert.equal((await api('PATCH',buy)).revision,2);
    assert.equal((await api('PATCH',packet(2,cmd))).status,422);
  }
  const api=backend(t);
  const owned=ids.slice(0,2);
  await api('POST',{guest:{...guest,wallet:{coins:0,owned,equipped:null}}},'collector');
  const claim=await api('GET',null,'collector');
  assert.deepEqual(claim.save.wallet.owned,ids);
  assert.equal(claim.save.wallet.coins,0);
  const before=(await api('POST',{guest})).save.wallet;
  for(const id of ['gilded-spring','other'])assert.equal((await api('PATCH',packet(1,{...cmd,id}))).status,422);
  assert.deepEqual((await api()).save.wallet,before);
});

test('Any two Gilded Spring purchases immediately unlock the third item in all six orders',async t=>{
  t.mock.timers.enable({apis:['Date'],now:gildedSpring.end-1});
  const ids=gildedSpring.items.map(item=>item.id);
  for(const first of ids)for(const second of ids){
    if(first===second)continue;
    const api=backend(t);
    await api('POST',{guest:{...guest,wallet:{...newWallet(),coins:11000}}});
    const buy=id=>({type:'buy',id,active:true,offer:gildedSpring.id});
    const one=await api('PATCH',packet(1,buy(first)));
    assert.deepEqual(one.save.wallet.owned,[first]);
    const order=packet(2,buy(second));
    const two=await api('PATCH',order);
    assert.equal(two.save.wallet.coins,0);
    assert.deepEqual(new Set(two.save.wallet.owned),new Set(ids));
    assert.deepEqual(two.save.wallet.equipped,[first,second]);
    t.mock.timers.tick(1);
    assert.deepEqual((await api('PATCH',order)).save.wallet,two.save.wallet);
    t.mock.timers.setTime(gildedSpring.end-1);
  }
});

test('Expired bundles and pending deals cannot charge money or block sync. All skins then cost full price',async t=>{
  t.mock.timers.enable({apis:['Date'],now:gildedSpring.end-1});
  const api=backend(t);
  const ids=gildedSpring.items.map(i=>i.id);
  const buy=id=>({type:'buy',id,active:true});
  await api('POST',{guest:{...guest,wallet:{...newWallet(),coins:16500}}});
  await api('PATCH',packet(1,buy(ids[2])));
  t.mock.timers.tick(1);
  const after=await api('PATCH',packet(2,{type:'buyBundle',id:gildedSpring.id,now:gildedSpring.start},
    {...buy(ids[0]),offer:gildedSpring.id},{type:'prefs',prefs:{'shortfuse.name':'Bob'}}));
  assert.equal(after.save.name,'Bob');
  assert.deepEqual(after.save.wallet.owned,[ids[2]]);
  assert.equal(after.save.wallet.coins,11000);
  await api('PATCH',packet(3,buy(ids[0])));
  const two=(await api()).save.wallet;
  assert.deepEqual(two.owned,[ids[2],ids[0]]);
  assert.equal(two.coins,5500);
  const three=await api('PATCH',packet(4,buy(ids[1])));
  assert.equal(three.save.wallet.owned.length,3);
  assert.equal(three.save.wallet.coins,0);
});


for(const ranked of [false,true])test('QUARTERS | Worker saves a '+(ranked?'ranked':'normal')+' checkpoint and settles the same map',async t=>{
  const api=backend(t),runId=crypto.randomUUID(),map='quarters';
  await api('POST',{name:'Alice'});
  const party=Array.from({length:10},(_,i)=>({...newAccount(),startTeam:i%2,hero:'Scout',name:'Bot '+i,rating:1050}));
  const c=stamp(matchSnapshot(runId,map,new DefuseMatch(ranked),party,[]));
  const start={type:'matchStart',runId,mode:c.mode,map,at:Date.now()};
  const saved=await api('PATCH',packet(1,start,{type:'checkpoint',checkpoint:c}));
  assert.equal(saved.checkpoint.map,map);
  assert.equal(saved.checkpoint.mode,ranked?'ranked':'defuse');
  const match={map,time:Date.now(),rounds:ranked?14:8,scores:ranked?[9,5]:[5,3],viewer:0,roster:c.party};
  if(ranked)match.ranked={season:season(),games:1,elo:1050,points:null,delta:null};
  const result=await api('PATCH',packet(2,{type:'match',runId,match}));
  assert.equal(result.checkpoint,null);
  assert.equal(result.save.history[0].map,map);
  assert.equal(!!result.save.history[0].ranked,ranked);
  assert.equal(result.save.wallet.coins,matchCoins(match));
  assert(result.career.xp>0);
});
