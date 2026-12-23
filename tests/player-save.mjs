import test from 'node:test';
import assert from 'node:assert/strict';
import {recordMatch,recentMatches,exportSave,parseSave,restoreSave} from '../player-save.js';
import {summarize} from '../history.js';
import {rankMatch} from '../scoreboard.js';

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
  recordMatch(viewer,roster,[5,3],8,'lab');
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

test('Download and restore carry only the profile, settings and saved matches',t=>{
  const values=storage(t);
  assert.deepEqual(parseSave(exportSave()),{name:'Đỗ Phong',history:[],settings:{mouse:100,volume:65,music:true}});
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
