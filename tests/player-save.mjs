import test from 'node:test';
import assert from 'node:assert/strict';
import {maps,recordMatch,recentMatches,exportSave,parseSave,restoreSave} from '../src/core/player-save.js';
import {summarize} from '../src/ui/history.js';
import {rankMatch} from '../src/ui/scoreboard.js';
import {walletKey,newWallet,readWallet,buyGoldsmith,selectGoldsmith,hasGoldsmith} from '../src/weapons/skin-choice.js';

function storage(t) {
  const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const values=new Map([['shortfuse.name','Đỗ Phong']]);
  const store={
    getItem:key=>values.get(key)??null,
    setItem:(key,value)=>values.set(key,String(value)),
    removeItem:key=>values.delete(key)
  };
  Object.defineProperty(globalThis,'localStorage',{value:store,configurable:true});
  t.after(()=>{
    if(before) Object.defineProperty(globalThis,'localStorage',before);
    else delete globalThis.localStorage;
  });
  return values;
}

function squad(size=5) {
  return Array.from({length:size*2},(_,i)=>({
    team:i<size?0:1,hero:'Scout',name:'Player '+i,
    stats:{kills:4,deaths:3,assists:2},
    combat:{damage:100.45+i,hits:7,heads:3,bonus:10,plants:0,defuses:0}
  }));
}

test('History retains ten newest completed boards and never references live state',t=>{
  storage(t);
  t.mock.method(Date,'now',()=>1740000000000);
  for(let i=0;i<11;i++) {
    const port=i%2===0,roster=squad(port?3:5),viewer=roster.at(-1);
    viewer.rig=viewer;
    viewer.stats.kills=i;
    recordMatch(viewer,roster,port?[52,49]:[4,5],port?3:9,port?'port':'quay');
    viewer.stats.kills=99;
  }
  const history=recentMatches();
  assert.deepEqual(history.map(m=>m.roster[m.viewer].stats.kills),[10,9,8,7,6,5,4,3,2,1]);
  assert.deepEqual(history.slice(0,2).map(m=>m.map),['port','quay']);
  assert.deepEqual(history.slice(0,2).map(m=>maps[m.map]),['DOCK','DOCK']);
  assert.equal(history[0].roster.length,6);
  assert.equal(history[1].roster.length,10);
  assert.ok(!('rig' in history[0].roster[5]));
});

test('Team MVP follows the final scoreboard even if opponents rank higher and names coincide',t=>{
  storage(t);
  const roster=squad(),viewer=roster[9];
  roster[0].name=viewer.name;
  roster[0].combat.damage=2000;
  viewer.combat.plants=1;
  viewer.combat.defuses=1;
  assert.equal(recordMatch(viewer,roster,[5,3],8,'lab'),21);
  const match=recentMatches()[0];
  const loss=summarize(match);
  assert.equal(loss.outcome,'loss');
  assert.equal(loss.mvp,true);
  assert.equal(loss.me.acs,rankMatch(roster,8)[1].acs);
  assert.equal(loss.me.hs,100*3/7);
  assert.equal(loss.ours,3);
  const win=summarize({...match,scores:[3,5]});
  assert.equal(win.outcome,'win');
  assert.equal(win.mvp,true);
  assert.equal(summarize({...match,viewer:8}).mvp,false);
});

test('Tied TDM uses the same ACS tiebreakers as the live scoreboard',t=>{
  storage(t);
  const roster=squad(3);
  roster[1].combat.damage=roster[2].combat.damage;
  roster[1].stats.deaths++;
  recordMatch(roster[1],roster,[56,56],3,'port');
  const result=summarize(recentMatches()[0]);
  assert.equal(result.outcome,'draw');
  assert.equal(result.mvp,false);
});

test('Download and restore include the profile, wallet, settings and saved matches',t=>{
  const values=storage(t);
  assert.deepEqual(parseSave(exportSave()),{wallet:newWallet(),name:'Đỗ Phong',history:[],settings:{mouse:100,volume:65,music:true}});
  values.set('shortfuse.bots','private');
  values.set('shortfuse.mouse','145');
  values.set('shortfuse.volume','0');
  values.set('shortfuse.music','off');
  const roster=squad();
  recordMatch(roster[4],roster,[5,1],6,'temple');
  const file=exportSave();
  assert.ok(!file.includes('private'));
  values.clear();
  values.set('unrelated','keep');
  restoreSave(parseSave(file));
  assert.equal(values.get('unrelated'),'keep');
  assert.equal(values.get('shortfuse.volume'),'0');
  assert.equal(values.get('shortfuse.music'),'off');
  assert.equal(values.get('shortfuse.mouse'),'145');
  assert.equal(exportSave(),file);
});

test('Malformed imports cannot change the current profile or supply asset paths',t=>{
  storage(t);
  const roster=squad();
  recordMatch(roster[4],roster,[5,1],6,'bank');
  const file=exportSave();
  assert.throws(()=>parseSave('invalid'));
  for(const edit of [
    data=>data.game='Other',
    data=>data.version++,
    data=>data.settings.volume=101,
    data=>data.settings.mouse=12,
    data=>data.name=' ',
    data=>data.history[0].roster[0].hero='../anything',
    data=>data.history[0].map='__proto__',
    data=>data.history[0].viewer=10,
    data=>data.history[0].roster[0].combat.heads=8,
    data=>data.history[0].roster[0].stats.kills=-1,
    data=>data.history=Array(11).fill(data.history[0])
  ]) {
    const bad=JSON.parse(file);
    edit(bad);
    assert.throws(()=>parseSave(JSON.stringify(bad)));
  }
  assert.equal(exportSave(),file);
});

test('Quota errors during replacement restore all previously written keys',t=>{
  const values=storage(t);
  values.set('shortfuse.volume','70');
  const before=new Map(values);
  const set=localStorage.setItem;
  localStorage.setItem=(key,value)=>{
    if(key==='shortfuse.music') throw new Error('Quota');
    set(key,value);
  };
  const data=parseSave(exportSave());
  data.name='New';
  data.settings.volume=0;
  assert.throws(()=>restoreSave(data),/Quota/);
  assert.deepEqual(values,before);
});


test('Non-MVP TDM pays only personal ACS and defuse adds the result and MVP bonuses after rounding',t=>{
  storage(t);
  const roster=squad(3),me=roster[5];
  roster[3].combat.damage=9012;
  assert.deepEqual(readWallet(),newWallet());
  for(const [acs,scores,expected] of [
    [0,[60,40],1],[149.99,[40,60],7],[150,[50,50],8],[250,[60,40],13]
  ]) {
    me.stats.kills=me.stats.assists=me.combat.bonus=0;
    me.combat.damage=acs*3;
    assert.equal(recordMatch(me,roster,scores,3,'port'),expected);
  }
  const defuse=squad();
  defuse[0].combat.plants=1;
  defuse[0].combat.damage=964; // 964 + 20 + 6 + 10 bonus + 10 plant = 1010
  assert.equal(recordMatch(defuse[0],defuse,[5,0],5,'quay'),60);
  recentMatches().map(summarize);
  assert.equal(readWallet().coins,89);
  restoreSave(parseSave(exportSave()));
  assert.equal(readWallet().coins,89);
});

test('TDM pays one team MVP using scoreboard tiebreakers and gives no MVP bonus on a draw',t=>{
  storage(t);
  const roster=squad(3);
  const [runnerUp,mvp]=roster;
  for(const p of [runnerUp,mvp]) p.combat.damage=564; // 200 ACS, 10 coins
  runnerUp.stats.deaths++;
  for(const [me,scores,earned,badge] of [
    [mvp,[60,40],35,true],[mvp,[40,60],20,true],[mvp,[56,56],10,true],
    [runnerUp,[60,40],10,false],[runnerUp,[40,60],10,false]
  ]) {
    assert.equal(recordMatch(me,roster,scores,3,'port'),earned);
    assert.equal(summarize(recentMatches()[0]).mvp,badge);
  }
  assert.equal(readWallet().coins,85);
});

test('Goldsmith costs 4900 once, has an ownership gate, and survives save transfers',t=>{
  const values=storage(t);
  values.set('shortfuse.skin.deagle','goldsmith');
  assert.equal(hasGoldsmith(),false);
  assert.equal(selectGoldsmith(true),false);
  values.set(walletKey,JSON.stringify({...newWallet(),coins:4899}));
  assert.equal(buyGoldsmith(),false);
  assert.equal(readWallet().coins,4899);
  values.set(walletKey,JSON.stringify({...newWallet(),coins:9900}));
  assert.equal(buyGoldsmith(),true);
  assert.equal(buyGoldsmith(),false);
  assert.equal(hasGoldsmith(),true);
  assert.deepEqual(readWallet(),{coins:5000,owned:['goldsmith'],equipped:'goldsmith'});
  assert(selectGoldsmith(false));
  const save=exportSave();
  values.clear();
  restoreSave(parseSave(save));
  assert.equal(hasGoldsmith(),false);
  assert(selectGoldsmith(true));
  assert.equal(readWallet().coins,5000);
  const old=JSON.parse(save);
  delete old.wallet;
  old.version=1;
  restoreSave(parseSave(JSON.stringify(old)));
  assert.deepEqual(readWallet(),newWallet());
  assert.equal(selectGoldsmith(true),false);
});

test('Invalid currency, duplicate items and unowned equipped skins are rejected',t=>{
  storage(t);
  const save=JSON.parse(exportSave());
  for(const patch of [{coins:-1},{coins:1.1},{coins:'4900'},{owned:['fake']},
    {equipped:'goldsmith'},{owned:['goldsmith','goldsmith']}]) {
    const wallet={...newWallet(),...patch};
    assert.throws(()=>parseSave(JSON.stringify({...save,wallet})));
  }
  assert.deepEqual(readWallet(),newWallet());
});

test('Failed writes cannot spend coins or save a match without crediting the player',t=>{
  const values=storage(t);
  values.set(walletKey,JSON.stringify({...newWallet(),coins:4900}));
  const original=new Map(values);
  const set=localStorage.setItem;
  localStorage.setItem=(key,value)=>{
    if(key===walletKey) throw new Error('Quota');
    set(key,value);
  };
  const roster=squad();
  assert.throws(()=>recordMatch(roster[0],roster,[5,1],6,'bank'),/Quota/);
  assert.throws(()=>buyGoldsmith(),/Quota/);
  assert.deepEqual(values,original);
});

test('Custom key bindings, crosshair and volume mix survive a save transfer',async t=>{
  const values=storage(t);
  const {optionsKey,cleanOptions}=await import('../src/core/controls.js');
  const prefs=cleanOptions({voices:60,effects:24,musicLevel:31,sight:{dot:false,offset:8}});
  prefs.bindings.KeyR='KeyT';
  values.set(optionsKey,JSON.stringify(prefs));
  const file=exportSave();
  values.clear();
  restoreSave(parseSave(file));
  assert.deepEqual(JSON.parse(values.get(optionsKey)),prefs);
});

test('Ranked matches including placements add 20 for a loss to rounded personal ACS',async t=>{
  storage(t);
  const {currentRank}=await import('../src/core/player-save.js');
  const {seedLobby,settleRank}=await import('../src/modes/pvp/ranked.js');
  const roster=squad(),me=roster[0];
  me.stats.kills=me.stats.assists=me.combat.bonus=0;
  roster[1].combat.damage=4000; // Keep the viewer below team MVP for these rounding cases.
  for(const [acs,expected] of [[0,1],[200,25],[203.99,25],[204,26]]) {
    const initial=seedLobby(currentRank(),roster,me,()=>.52);
    me.combat.damage=16*acs;
    const result=settleRank(initial,me,roster,[7,9],acs);
    assert.equal(recordMatch(me,roster,[7,9],16,'quay',result),expected+20);
  }
  assert.equal(readWallet().coins,157);
});

test('Ranked placement, overtime and later RR persist independently of archived standings',async t=>{
  const values=storage(t);
  const {currentRank}=await import('../src/core/player-save.js');
  const {seedLobby,settleRank}=await import('../src/modes/pvp/ranked.js');
  const roster=squad(),viewer=roster[0],old=exportSave();
  for(const scores of [[9,7],[5,9],[12,10],[8,10]]) {
    const initial=seedLobby(currentRank(),roster,viewer,()=>.52);
    const result=settleRank(initial,viewer,roster,scores,180);
    recordMatch(viewer,roster,scores,scores[0]+scores[1],'temple',result);
    assert.equal(currentRank().games,result.games);
    assert.equal(currentRank().points,result.points);
  }
  const save=exportSave(),before=recentMatches();
  assert.equal(before[2].roster[0].rating,null);
  assert.ok(before[1].roster[0].rating>before[0].roster[0].rating);
  assert.ok(before[0].ranked.delta<0);
  assert.equal(before[1].rounds,22);
  assert.equal(before[0].roster[6].rating,roster[6].rating);
  assert.deepEqual(recentMatches().map(summarize).map(m=>m.outcome),['loss','win','loss','win']);
  values.clear();
  restoreSave(parseSave(save));
  assert.equal(exportSave(),save);
  for(const corrupt of [s=>s.ranked.points=-1,s=>s.ranked.elo=NaN,s=>s.history[0].ranked.delta=-21,
    s=>s.history[0].roster[4].rating=4000,s=>s.history[1].scores=[11,11],s=>s.history[1].rounds=15]) {
    const data=JSON.parse(save);
    corrupt(data);
    assert.throws(()=>parseSave(JSON.stringify(data)));
  }
  const last=JSON.parse(save);
  last.ranked.season='2001-Q1';
  restoreSave(parseSave(JSON.stringify(last)));
  assert.equal(currentRank().games,0);
  assert.deepEqual(recentMatches(),before);
  restoreSave(parseSave(old));
  assert.equal(currentRank().points,null);
  assert.equal(currentRank().games,0);
});

test('Both Goldsmith weapons can be bought, transferred and equipped independently',async t=>{
  const {goldsmithAK}=await import('../src/weapons/skin-choice.js');
  const values=storage(t);
  values.set(walletKey,JSON.stringify({...newWallet(),coins:9800}));
  assert(!selectGoldsmith(true,goldsmithAK));
  assert(buyGoldsmith());
  assert(buyGoldsmith(goldsmithAK));
  assert.equal(readWallet().coins,0);
  assert(!buyGoldsmith(goldsmithAK));
  const backup=exportSave();
  values.delete(walletKey);
  restoreSave(parseSave(backup));
  assert(hasGoldsmith() && hasGoldsmith(goldsmithAK));
  assert(selectGoldsmith(false));
  assert(!hasGoldsmith() && hasGoldsmith(goldsmithAK));
  assert(selectGoldsmith(true));
  assert(selectGoldsmith(false,goldsmithAK));
  assert(hasGoldsmith() && !hasGoldsmith(goldsmithAK));
  for(const equipped of [['goldsmith','goldsmith'],['goldsmith','other']]) {
    const data=JSON.parse(backup);
    data.wallet.equipped=equipped;
    assert.throws(()=>parseSave(JSON.stringify(data)));
  }
});

test('Oriental Pottery costs 3500 and equips independently alongside both Goldsmith skins',async t=>{
  const {orientalPottery,finishes}=await import('../src/weapons/skin-choice.js');
  const values=storage(t);
  const other=finishes.filter((item,i)=>item.weapon!==orientalPottery.weapon && finishes.findIndex(s=>s.weapon===item.weapon)===i).map(item=>item.id);
  const balance=coins=>values.set(walletKey,JSON.stringify({coins,owned:other,equipped:other}));
  balance(3499);
  assert(!buyGoldsmith(orientalPottery));
  assert(!selectGoldsmith(true,orientalPottery));
  balance(3500);
  assert(buyGoldsmith(orientalPottery));
  assert.equal(readWallet().coins,0);
  assert(!buyGoldsmith(orientalPottery));
  const saved=exportSave();
  values.clear();
  restoreSave(parseSave(saved));
  assert.deepEqual(readWallet().equipped,[...other,orientalPottery.id]);
  assert(selectGoldsmith(false,orientalPottery));
  assert.deepEqual(readWallet().equipped,other);
});

test('Oriental Pottery ACR keeps USP.S equipped across purchases and save transfer',async t=>{
  const {orientalPottery,orientalPotteryACR:acr}=await import('../src/weapons/skin-choice.js');
  const values=storage(t);
  const progress=[{id:'bomb',progress:3},{id:'kills',progress:31},{id:'wins',progress:5}];
  values.set(walletKey,JSON.stringify({...newWallet(),coins:7000,missions:progress}));
  assert(buyGoldsmith(orientalPottery));
  assert.equal(readWallet().coins,3500);
  assert(buyGoldsmith(acr));
  assert.equal(readWallet().coins,0);
  const backup=exportSave();
  values.clear();
  restoreSave(parseSave(backup));
  assert.deepEqual(readWallet().missions,progress);
  assert(hasGoldsmith(orientalPottery) && hasGoldsmith(acr));
  assert(selectGoldsmith(false,acr));
  assert(hasGoldsmith(orientalPottery) && !hasGoldsmith(acr));
});

test('Gilded Spring grants all three variants once and keeps prior finishes selectable',async t=>{
  const {buyBundle,gildedSpring,gildedFan,orientalPottery,equippedSkin}=await import('../src/weapons/skin-choice.js');
  t.mock.timers.enable({apis:['Date'],now:gildedSpring.start});
  const values=storage(t);
  values.set(walletKey,JSON.stringify({coins:11000,owned:[orientalPottery.id],equipped:orientalPottery.id}));
  assert(!buyBundle(5500));
  assert(buyBundle(11000));
  assert.equal(readWallet().coins,0);
  assert(!buyBundle(0));
  for(const item of gildedSpring.items)assert.equal(equippedSkin(item.weapon),item);
  assert(selectGoldsmith(true,orientalPottery));
  assert.equal(equippedSkin('usp'),orientalPottery);
  assert.equal(equippedSkin('dagger'),gildedFan);
  assert.deepEqual(parseSave(exportSave()).wallet,readWallet());
});

test('Gilded Spring credits an owned fan and runs through the last minute of January in Vietnam',async t=>{
  const {gildedSpring,gildedACR,gildedFan,gildedUSP,buyBundle,bundleOffer}=await import('../src/weapons/skin-choice.js');
  const values=storage(t);
  const {start,end}=gildedSpring;
  t.mock.timers.enable({apis:['Date'],now:start-1});
  const reset=()=>values.set(walletKey,JSON.stringify({...newWallet(),coins:11000}));
  reset();
  assert.equal(new Date(end).toISOString(),'2027-01-31T17:00:00.000Z');
  assert.equal(bundleOffer(readWallet()),null);
  assert(!buyBundle(11000));
  t.mock.timers.tick(1);
  assert(buyGoldsmith(gildedFan));
  assert.equal(bundleOffer(readWallet()).price,5500);
  assert(buyGoldsmith(gildedACR));
  assert.deepEqual(readWallet().owned,[gildedFan.id,gildedACR.id,gildedUSP.id]);
  assert.equal(readWallet().coins,0);
  assert(!buyGoldsmith(gildedUSP));
  reset();
  t.mock.timers.setTime(Date.parse('2027-01-31T23:59:00+07:00'));
  assert.equal(bundleOffer(readWallet()).price,11000);
  t.mock.timers.tick(59999);
  assert(buyBundle(11000));
  reset();
  t.mock.timers.tick(1);
  assert.equal(bundleOffer(readWallet()),null);
  assert(!buyBundle(11000));
  assert(buyGoldsmith(gildedACR));
  assert(buyGoldsmith(gildedUSP));
  assert(!readWallet().owned.includes(gildedFan.id));
  assert(!buyGoldsmith(gildedFan));
});
