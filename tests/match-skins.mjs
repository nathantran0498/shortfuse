import test from 'node:test';
import assert from 'node:assert/strict';
import {rollBotLoadouts} from '../src/weapons/match-skins.js';

test('New skins participate in separate rolls for each weapon at match start',()=>{
  const items=[{weapon:'deagle',id:'goldsmith'},{weapon:'deagle',id:'jade'},{weapon:'ak',id:'ice'}];
  const rolls=[.1,.5,.9,.6,.4,.8];
  const sets=rollBotLoadouts(3,items,()=>rolls.shift());
  assert.deepEqual(sets,[
    {deagle:null,ak:'ice'},{deagle:'goldsmith',ak:null},{deagle:'jade',ak:'ice'}
  ]);
  assert.equal(rolls.length,0);
});

test('A uniform draw still mixes default and skinned weapons without favoring a fixed slot',()=>{
  for(const count of [5,9]) for(const sample of [0,.99]) {
    const loadouts=rollBotLoadouts(count,undefined,()=>sample);
    assert.equal(new Set(loadouts.map(set=>set.deagle)).size,2);
    assert.equal(loadouts[Math.floor(count*sample)].deagle,sample===0?'goldsmith':null);
  }
  assert.deepEqual(rollBotLoadouts(0),[]);
});

test('TDM phases fetch only eligible finishes and release the previous set without rerolling',async()=>{
  const {prepareMatchSkins,matchSkins}=await import('../src/weapons/match-skins.js');
  const {Group}=await import('../vendor/three.module.min.js');
  const {stages}=await import('../src/modes/pvp/tdm.js');
  const loaded=[],bots=[{},{}];
  const loader={loadAsync:async url=>{
    loaded.push(url);
    const root=new Group();root.name='AK47';
    return {scene:root};
  }};
  const library=await prepareMatchSkins(loader,new Group(),{},bots,()=>.99,{weapons:stages[0].weapons});
  const rolls=JSON.stringify(bots);
  for(const [i,stage] of stages.entries()){
    if(i)await library.load(stage.weapons);
    library.trim();
    assert.equal(JSON.stringify(bots),rolls);
    const available=new Set([...stage.weapons,'dagger']);
    const expected=matchSkins.filter(s=>available.has(s.weapon)&&bots.some(b=>b.skinLoadout[s.weapon]===s.id));
    assert.deepEqual(new Set(library.variants.keys()),new Set(expected.map(s=>s.id)));
    assert.equal(loaded.length,expected.filter(s=>i===0||s.weapon!=='dagger').length);
    loaded.length=0;
  }
});

test('OUTBREAK only loads the bot skins needed by the current squad loadout',async()=>{
  const {prepareMatchSkins,matchSkins}=await import('../src/weapons/match-skins.js');
  const {Group}=await import('../vendor/three.module.min.js');
  const {squadPrimary}=await import('../src/modes/campaign/scenario-kit.js');
  const {stages}=await import('../src/modes/campaign/scenario-stages.js');
  const bots=[1,2,3].map(slot=>({slot}));
  const loader={loadAsync:async()=>{
    const scene=new Group();scene.name='AK47';
    return {scene};
  }};
  const guns=wave=>['usp',...bots.map(p=>squadPrimary(stages[0],wave,p.slot))];
  const lib=await prepareMatchSkins(loader,new Group(),{},bots,()=>.99,{botWeapons:guns(0)});
  const loaded=()=>new Set(matchSkins.filter(item=>lib.variants.has(item.id)).map(item=>item.weapon));
  assert(loaded().has('mp5')&&!loaded().has('acr'));
  let detached=0;
  for(const wave of [1,2,3,0]){
    await lib.load(undefined,guns(wave));
    lib.trim(()=>detached++);
    assert.deepEqual(loaded(),new Set(['dagger',...guns(wave)]));
  }
  assert.equal(detached,2);
});
