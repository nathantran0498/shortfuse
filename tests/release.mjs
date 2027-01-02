import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readdirSync,readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {packVoices} from '../tools/pack-voices.mjs';
import {createVoiceBank} from '../src/audio/voice-bank.js';
import {createAbilityVoices} from '../src/audio/ability-voices.js';
import {heroes} from '../src/agents/agents.js';
import {mapArt} from '../src/ui/map-art.js';

const source=fileURLToPath(new URL('../assets/voices/',import.meta.url));
test('Every recording survives packing byte for byte and appears only once',t=>{
  const out=mkdtempSync(join(tmpdir(),'shortfuse-voices-'));
  t.after(()=>rmSync(out,{recursive:true,force:true}));
  const manifest=packVoices(source,out),packs=new Map();
  for(const file of readdirSync(source,{recursive:true}).filter(f=>f.endsWith('.mp3'))) {
    const original=readFileSync(join(source,file));
    const entry=manifest[file.replaceAll('\\','/').slice(0,-4)];
    if(!entry) {
      assert.deepEqual(readFileSync(join(out,file)),original,file);
      continue;
    }
    const [pack,offset,size]=entry;
    if(!packs.has(pack)) packs.set(pack,readFileSync(join(out,pack)));
    assert.deepEqual(packs.get(pack).subarray(offset,offset+size),original,file);
    assert(!existsSync(join(out,file)));
  }
  assert.equal(packs.size,2*heroes.length+1);
  for(let i=0;i<heroes.length;i++) {
    const roster=Array.from({length:10},(_,n)=>({hero:heroes[(i+n)%heroes.length],team:n<5?0:1}));
    const paths=new Set();
    createAbilityVoices({preloadAnnouncement:name=>paths.add(manifest[name]?.[0]??name)},roster[0]).preload(roster);
    assert.equal(paths.size,11);
    for(const {hero,team} of roster) {
      const id=hero.toLowerCase();
      if(team && hero==='Suture') {
        const pack=manifest['ultimate-v2/suture-enemy'][0];
        assert(paths.has(pack));
        assert.equal(manifest['ultimate-v2/suture-caught-enemy'][0],pack);
      } else if(team) assert(paths.has('ultimate-v2/'+id+'-enemy'));
      else assert([...paths].some(f=>f.startsWith('packs/'+id+'-team-')));
    }
  }
});
test('One download for two clips, no delayed speech after death, URLs revoked on exit',async t=>{
  let plays=0;
  class FakeAudio {
    paused=true;
    play(){this.paused=false;plays++;}
    pause(){this.paused=true;}
  }
  globalThis.Audio=FakeAudio;
  t.after(()=>delete globalThis.Audio);
  const {promise,resolve}=Promise.withResolvers();
  const fetch=t.mock.method(globalThis,'fetch',()=>promise);
  const revoke=t.mock.method(URL,'revokeObjectURL');
  const bank=createVoiceBank({a:['shared',0,2],b:['shared',2,3]});
  const a=bank.create('a'),b=bank.create('b');
  const first=a.play(),second=b.play();
  assert.equal(fetch.mock.callCount(),1);
  assert(!a.paused);
  a.pause();
  resolve(new Response('abcde'));
  await Promise.all([first,second]);
  assert(a.paused && !b.paused);
  assert.equal(plays,1);
  b.pause();
  bank.clear();
  assert.equal(revoke.mock.callCount(),2);
  assert.equal(bank.url('lock/scout'),'./assets/voices/lock/scout.mp3');
  assert.equal(bank.url('ace'),'./assets/sounds/ace.mp3');
});
test('Map art follows the project prefix even from a nested stylesheet',t=>{
  globalThis.document={baseURI:'https://example.test/shortfuse/defuse.html?map=lab'};
  t.after(()=>delete globalThis.document);
  assert.equal(mapArt('temple'),'url("https://example.test/shortfuse/assets/textures/temple.webp?v=cloister2")');
  assert.equal(mapArt('bank'),'url("https://example.test/shortfuse/assets/textures/bank.webp?v=aurelia2")');
  assert.equal(mapArt('quay'),'url("https://example.test/shortfuse/assets/textures/quay.webp?v=dock3")');
  assert.equal(mapArt('port'),'url("https://example.test/shortfuse/assets/textures/port.webp?v=port3")');
  assert.equal(mapArt('lab'),'url("https://example.test/shortfuse/assets/textures/lab.webp?v=lab07")');
});
