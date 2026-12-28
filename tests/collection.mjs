import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {agents,heroes,keys} from '../src/agents/agents.js';
import {rolePaths,skillIcon} from '../src/ui/agent-symbols.js';
import {origins} from '../src/agents/origins.js';
import {agentCard,agentIcon} from '../src/ui/avatars.js';
import {guns} from '../src/weapons/loadout.js';

test('Every playable agent has a biography, both portraits and all skill symbols',()=>{
  assert.deepEqual(Object.keys(origins).sort(),[...heroes].sort());
  for(const id of heroes) {
    const {country,realName,description,story}=origins[id];
    assert.ok(country && description && story,id);
    assert.ok(realName?.trim(),id);
    assert.ok(!description.includes(realName) && !story.includes(realName),id);
    assert.ok(rolePaths[agents[id].role],id);
    for(const path of [agentCard(id),agentIcon(id)]) assert.ok(existsSync(new URL('../'+path,import.meta.url)),path);
    for(const key of keys) assert.match(skillIcon(id,key),/<path/,id+' '+key);
  }
});

test('All guns and the dagger have a static default skin on browsers without WebGL',()=>{
  for(const id of [...Object.keys(guns),'dagger']) {
    assert.ok(existsSync(new URL('../assets/textures/'+id+'.webp',import.meta.url)),id);
  }
});
