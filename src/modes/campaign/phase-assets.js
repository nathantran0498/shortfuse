import {releaseRoots} from '../../core/match-cleanup.js';
import {types,codes} from './scenario-stages.js';

// The last wave's threats include the Hive's reinforcements. Alpha uses
// Stalker's mesh, while the descent film also needs the queen.
export function phaseAssets(stage,wave){
  const plan=stage.waves[wave],final=wave===stage.waves.length-1;
  const enemies=new Set(plan.threats);
  const models=new Set(plan.threats.map(id=>types[id].model||id));
  if(final)for(const id of stage.filmModels??[])models.add(id);
  const sounds=['stormWarning'];
  if(plan.liveRails)sounds.push('zArc');
  if(plan.uv)sounds.push('uvScan');
  if(enemies.has('screamer'))sounds.push('zShriek');
  if(enemies.has('spitter')||enemies.has('bloater'))sounds.push('acidImpact','smokeDrop');
  if(enemies.has('butcher')||enemies.has('alpha'))sounds.push('zRoar');
  if(enemies.has('leap'))sounds.push('leapRise','ground');
  if(enemies.has('stalker')||enemies.has('alpha'))sounds.push('ambush');
  if(enemies.has('hive'))sounds.push('hiveCall','hiveRush','hiveTremor','hiveImpact','hiveDown','zRoar');
  return {enemies,models,sounds,final};
}

// A wave repeats these formations. Size each rig pool for its busiest
// consecutive group of live enemies, plus one body finishing a fall.
// Bosses are unique, and the queen calls guards instead of repeating.
export function rigCounts(plan){
  const sequence=Array.from((plan.guards??plan.groups).join(''),c=>codes[c]).filter(type=>!types[type].boss);
  const counts=new Map();
  for(const type of plan.threats){
    if(types[type].boss){counts.set(type,1);continue;}
    let peak=0;
    for(let start=0;start<sequence.length;start++){
      let total=0;
      for(let i=0;i<plan.liveLimit;i++)if(sequence[(start+i)%sequence.length]===type)total++;
      peak=Math.max(peak,total);
    }
    counts.set(type,peak+1);
  }
  return counts;
}

export const loadMap=[
  ()=>import('./scenario-yard.js').then(m=>m.yard),
  ()=>import('./scenario-station.js').then(m=>m.station),
  ()=>import('./scenario-greenhouse.js').then(m=>m.greenhouse),
  ()=>import('./scenario-core.js').then(m=>m.core)
];
export const loadFilm=[
  ()=>import('./dock-film.js').then(m=>m.dockDeparture),
  ()=>import('./station-film.js').then(m=>m.departure),
  ()=>import('./greenhouse-film.js').then(m=>m.descent),
  ()=>import('./hivemind-film.js').then(m=>m.victory)
];

// Clones share GLB geometry and textures but own their skeletons, cloak
// materials and particles. Dispose each resource once, excluding live assets.
export function trimEnemies(assets,idle,keep,counts){
  const removed=[],retained=[];
  for(const [type,pool] of idle){
    if(keep?.enemies.has(type)){
      const count=counts?.get(type)??pool.length;
      for(const actor of pool.splice(count))removed.push(actor.root);
      for(const actor of pool)retained.push(actor.root);
      continue;
    }
    for(const actor of pool)removed.push(actor.root);
    idle.delete(type);
  }
  for(const id of Object.keys(types)){
    if(!assets[id])continue;
    if(keep?.models.has(id))retained.push(assets[id].scene);
    else {removed.push(assets[id].scene);delete assets[id];}
  }
  if(removed.length)releaseRoots(removed,retained);
}
