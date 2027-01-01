import test from 'node:test';
import assert from 'node:assert/strict';
import {matchModules} from '../tools/match-modules.mjs';
import {preloadMatch} from '../src/core/match-preload.js';
import {modelURL} from '../src/core/game-assets.js';

test('Build selects common static match dependencies and excludes login, maps and lazy imports',()=>{
  const module=(entryPoint,paths=[],bytes=10)=>({entryPoint,bytes,imports:paths.map(path=>({kind:'import-statement',path}))});
  const graph={
    start:module('src/cloud/start.js',['auth']),
    pvp:module('src/modes/pvp/deathmatch.js',['shared','quay']),
    campaign:module('src/modes/campaign/scenario.js',['shared','boss']),
    range:module('src/modes/range/game.js',['shared']),
    shared:module(null,['three','auth']),three:module(null,[],60),auth:module(),quay:module(),boss:module()
  };
  graph.shared.imports.push({kind:'dynamic-import',path:'boss'});
  assert.deepEqual(matchModules(graph),['three','shared']);
});

function fixture(connection={}){
  const queue=[],calls=[],page=new EventTarget(),document=new EventTarget();
  document.querySelector=()=>({content:'./three.js ./smoke.js'});
  Object.assign(page,{document,navigator:{connection},requestIdleCallback(fn){queue.push(fn);},
    async fetch(path,options){
      calls.push([path,options]);
      if(path==='./smoke.js')throw Error('network');
      return {ok:true,blob:async()=>{}};
    }});
  preloadMatch(page);
  return {page,queue,calls};
}

test('Login downloads one low-priority file at a time using the exact in-game URLs, even after a failed hint',async()=>{
  const {queue,calls,page}=fixture();
  assert.equal(calls.length,0);
  while(queue.length){
    page.dispatchEvent(new Event('pageshow'));
    assert.equal(queue.length,1);
    await queue.shift()();
  }
  assert.deepEqual(calls.map(([path])=>path),['./three.js','./smoke.js',...['Hands','Arsenal','WeaponDriver'].map(modelURL)]);
  assert.ok(calls.every(([,opts])=>opts.priority==='low'));
});

test('Optional downloads respect network limits, hidden tabs and navigation during a transfer',async()=>{
  for(const connection of [{saveData:true},{effectiveType:'2g'},{effectiveType:'3g'}])
    assert.equal(fixture(connection).queue.length,0);
  const {page,queue,calls}=fixture();
  page.document.hidden=true;
  await queue.shift()();
  assert.equal(calls.length,0);
  page.document.hidden=false;
  page.document.dispatchEvent(new Event('visibilitychange'));
  const loading=queue.shift()();
  page.dispatchEvent(new Event('pagehide'));
  await loading;
  assert.ok(calls[0][1].signal.aborted);
  assert.equal(queue.length,0);
  page.dispatchEvent(new Event('pageshow'));
  await queue.shift()();
  assert.equal(calls[0][0],calls[1][0]);
});
