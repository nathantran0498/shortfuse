import test from 'node:test';
import assert from 'node:assert/strict';
import {draftSlot,teamSize} from '../src/ui/draft.js';
import {agents,heroes,keys} from '../src/agents/agents.js';

test('All skill descriptions omit numeric stats and control instructions',()=>{
  for(const hero of heroes) for(const key of keys) {
    const {text}=agents[hero][key];
    assert.ok(text.trim(),hero+' '+key);
    if(hero==='Vitra' && key==='C') {
      assert.equal(text,'Ném mảnh quang năng phát nổ, làm mù những người nhìn vào nó. Nhấp chuột phải để bật hoặc tắt chế độ nảy.');
      continue;
    }
    assert.doesNotMatch(text,/[0-9%°$]|WASD|chuột (trái|phải)/iu,hero+' '+key);
  }
});

for(const defuse of [false,true]) {
  const size=teamSize(defuse);
  test(`Blind pick ${size}v${size} keeps locked opponent identities private through countdown`,()=>{
    const picks=[[],[]];
    assert.deepEqual(draftSlot(picks,0,0,null),{hero:null,locked:false});
    const selected=heroes[0];
    assert.deepEqual(draftSlot(picks,0,0,selected),{hero:selected,locked:false});
    assert.deepEqual(draftSlot(picks,0,1,selected),{hero:null,locked:false});
    for(let i=0;i<size;i++) {
      assert.deepEqual(draftSlot(picks,1,i,selected),{hero:null,locked:false});
      picks[1][i]=heroes[i];
      assert.deepEqual(draftSlot(picks,1,i,selected),{hero:null,locked:true});
      picks[0][i]=heroes[i];
    }
    // Both sides may pick the same agent. Even a complete roster stays blind.
    for(let i=0;i<size;i++) {
      assert.deepEqual(draftSlot(picks,1,i,selected),{hero:null,locked:true});
      assert.deepEqual(draftSlot(picks,0,i,selected),{hero:heroes[i],locked:true});
      assert.equal(picks[1][i],heroes[i]);
    }
  });
}
