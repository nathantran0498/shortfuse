import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreach,sentinelParts} from '../src/modes/campaign/echo-breach.js';

function stage(){
  const events=[];
  const m=createBreach(e=>events.push(e));
  const {signal,tick}=m;
  const of=name=>events.filter(e=>e.type===name);
  function warehouse(){
    signal('rallied');signal('captain-down');signal('badge');signal('reader');
  }
  function reach(n){
    signal('gate','truck');
    warehouse();
    signal('shop-closed');
    if(n===2)return;
    signal('relay','A');
    signal('relay','B');
    signal('shop-closed');
    if(n===3)return;
    signal('connect');
    tick(45,{occupied:true});
    signal('shop-closed');
  }
  return {m,events,of,signal,tick,reach,warehouse};
}

test('BREACH · confirmation and arrival are separate, either route works',()=>{
  for(const route of ['truck','override']){
    const {m,signal,tick,of}=stage();
    signal('rallied');
    signal('shop-closed');
    signal('relay','A');
    assert.equal(m.state.phase,1);
    assert.equal(m.state.stations.A,true);
    signal('gate',route);
    signal('rallied');
    signal('reader');signal('badge');signal('shop-closed');
    tick(90);
    assert.equal(m.state.status,'active');
    assert.equal(m.state.warehouse,'defend');
    signal('captain-down');signal('reader');
    assert.equal(m.state.warehouse,'badge');
    signal('badge');signal('rallied');
    assert.equal(m.state.warehouse,'reader');
    signal('reader');
    assert.equal(m.state.status,'intermission');
    signal('shop-closed');
    assert.equal(m.state.route,route);
    assert.equal(m.state.phase,2);
    assert.equal(of('reinforcements').length,0);
  }
});
test('BREACH · only the first confirmed contact calls a squad, B cancels future calls',()=>{
  const {m,signal,tick,of,warehouse}=stage();
  signal('confirmed','noise');
  assert.equal(m.state.firstContact,null);
  signal('confirmed','camera');
  signal('confirmed','patrol');
  tick(99);
  assert.equal(of('reinforcements').length,1);
  signal('gate','override');
  warehouse();
  signal('shop-closed');
  signal('backup-cleared');
  tick(24);
  assert.equal(of('reinforcements').length,1);
  tick(1);
  assert.equal(of('reinforcements').length,2);
  signal('relay','B');
  assert.equal(m.state.backup,true);
  signal('backup-cleared');
  tick(99);
  assert.equal(of('reinforcements').length,2);
  signal('relay','B');
  signal('relay','A');
  assert.equal(of('relay-off').length,2);
  signal('shop-closed');
  signal('connect');
  tick(15,{occupied:true});
  assert.equal(of('replay')[0].source,'camera');
});
test('BREACH · independent stations, local sightings after B never summon reinforcements',()=>{
  for(const id of ['A','B']){
    const {m,signal,tick,of,reach}=stage();
    reach(2);
    signal('relay',id);
    signal('confirmed','camera');
    assert.equal(m.state.firstContact,id==='B'?'camera':null);
    tick(99);
    assert.equal(of('reinforcements').length,0);
    signal('relay',id==='B'?'A':'B');
    assert.equal(m.state.status,'intermission');
  }
});
test('BREACH · empty room pauses link, both lanes open in transit, no phantom intel',()=>{
  const {m,signal,tick,of,reach}=stage();
  reach(3);
  tick(45,{occupied:true});
  assert.equal(m.state.download,0);
  signal('connect');
  signal('close','west');
  tick(15,{occupied:true});
  assert.equal(m.state.shutter,'west');
  assert.equal(of('replay')[0].source,null);
  signal('close','east');
  tick(2);
  assert.equal(m.state.shutter,null);
  tick(20);
  assert.equal(m.state.shutter,'east');
  assert.equal(m.state.download,15);
  tick(99,{occupied:true});
  tick(99,{occupied:true});
  assert.equal(m.state.download,45);
  assert.equal(of('manifest').length,1);
  assert.equal(of('objective-complete').length,3);
});
test('BREACH · Sentinel damage persists across thresholds, extraction requires living squad arrival',()=>{
  const {m,signal,tick,of,reach}=stage();
  reach(4);
  signal('rallied');
  assert.equal(m.state.status,'active');
  signal('break','Pod_L');
  signal('break','Pod_L');
  assert.equal(m.available('Pod_R'),true);
  signal('hull',70);
  signal('hull',34);
  signal('hull',80);
  assert.equal(m.available('Pod_L'),false);
  assert.equal(of('mobile').length,1);
  assert.equal(of('pivot').length,1);
  signal('pivot-complete');
  assert.equal(m.state.vent,4);
  tick(4);
  assert.equal(m.state.vent,0);
  for(const id of sentinelParts)signal('break',id);
  assert.equal(of('break-module').length,5);
  signal('hull',0);
  signal('hull',0);
  assert.equal(of('sentinel-defeated').length,1);
  signal('rallied');
  signal('rallied');
  assert.equal(of('transit').length,1);
  assert.equal(m.state.status,'complete');
});
test('BREACH · direct hull kill, retry from any phase, runs are independent',()=>{
  const direct=stage();
  direct.reach(4);
  direct.signal('hull',0);
  direct.signal('rallied');
  assert.equal(direct.of('mobile').length,0);
  assert.equal(direct.m.state.status,'complete');
  for(let phase=1;phase<=4;phase++){
    const {m,signal,reach}=stage();
    if(phase>1)reach(phase);
    signal('squad-wiped');
    signal('rallied');
    signal('shop-closed');
    assert.equal(m.state.status,'failed');
    assert.equal(stage().m.state.phase,1);
  }
});
