// This module is linked exclusively into the standalone playtest.
// Each page owns a disposable roster. No account API or saved profile.
import {heroes} from '../../src/agents/agents.js';
const values=new Map([
  ['shortfuse.name','Operator'],
  ['shortfuse.career',JSON.stringify({unlockedAgents:heroes})]
]);
export const uid=null;
export const cacheKey=id=>"trial."+id;
export const playerStorage={
  getItem:key=>values.get(key)??null,
  setItem:(key,value)=>values.set(key,String(value)),
  removeItem:key=>values.delete(key)
};
export function commit(entries){
  for(const [key,value] of entries)playerStorage.setItem(key,value);
}

export const readCache=()=>null;
export function monitorRun(){}
export function saveBoundary(){}
export function flushRun(){}
