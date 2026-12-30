import {uid,commit,readCache} from './storage.js';
import {stamp,validCheckpoint,endsRun} from '../core/checkpoint.js';

export function currentCheckpoint(state=uid&&readCache(),now=Date.now()){
  if(!state)return null;
  const last=state.queue.findLast(event=>event.type==='checkpoint'||endsRun(event));
  const c=last?last.checkpoint:state.checkpoint;
  return c?.expiresAt>now&&validCheckpoint(c)?c:null;
}
export let reconnect=null;
export function selectCheckpoint(c){
  reconnect=c;
  // A player accepting the prompt near the deadline gets the full loading time.
  if(c&&Date.now()-c.savedAt>60000)commit([],{type:'checkpoint',checkpoint:stamp(c)});
}
export function abandon(id){commit([],{type:'abandon',runId:id});}

// Retry the exact failed boundary before accepting a later wave or the payout.
const pending=new WeakMap();
export function flushRun(game){
  const item=pending.get(game);
  if(!item)return;
  commit(item.entries(),[...item.events,{type:'checkpoint',checkpoint:item.checkpoint}]);
  pending.delete(game);
}
export function saveBoundary(game,data,events=[],entries){
  if(!game.runId)return;
  const checkpoint=stamp(data);
  if(!validCheckpoint(checkpoint))throw Error('invalid checkpoint');
  const prior=pending.get(game);
  pending.set(game,{
    checkpoint,events:[...(prior?.events??[]),...events],entries:entries??prior?.entries??(()=>[])
  });
  flushRun(game);
}

// Lobby visits and lease heartbeats do not extend an unfinished game. Only
// touch a safe boundary on actual play, never capture mid-frame world state.
export function monitorRun(id,playing){
  if(!uid||!id)return;
  selectCheckpoint(null);
  let timer,activeAt=Date.now();
  const controller=new AbortController(),options={signal:controller.signal};
  const stop=()=>{clearTimeout(timer);controller.abort();};
  function check(exit=false){
    clearTimeout(timer);
    const c=currentCheckpoint();
    if(!c||c.id!==id){
      stop();
      if(!c&&!exit)location.replace('./#modes');
      return;
    }
    const now=Date.now();
    if(!document.hidden&&playing())activeAt=now;
    if(activeAt>c.savedAt+(exit?10000:15*60000)){
      try{commit([],{type:'checkpoint',checkpoint:stamp(c,activeAt)});}catch{}
    }
    if(!exit)timer=setTimeout(check,Math.min(60000,Math.max(1000,c.expiresAt-now)));
  }
  const activity=()=>{activeAt=Date.now();};
  for(const event of ['keydown','pointerdown'])window.addEventListener(event,activity,options);
  window.addEventListener('shortfuse:pending',e=>{
    if(['campaign','campaignLoss','match','abandon'].includes(e.detail))stop();
  },options);
  window.addEventListener('pagehide',()=>{check(true);stop();},options);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){if(playing())activity();check(true);}
    else check();
  },options);
  // Delay until the first successful boundary if storage was temporarily full.
  if(currentCheckpoint())check();
  else window.addEventListener('shortfuse:pending',function first(e){
    if(e.detail!=='checkpoint')return;
    window.removeEventListener('shortfuse:pending',first);
    check();
  },options);
}
