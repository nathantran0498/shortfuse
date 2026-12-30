import {endsRun} from '../core/checkpoint.js';
import {configured,firebaseConfig} from './config.js';

// Original local saves are read-only during migration. Pin this page to one UID so a tab
// that outlives logout cannot credit a match to the next signed-in player.
export const accountKey='shortfuse.online.'+firebaseConfig.projectId;
export const cacheKey=uid=>accountKey+'.save.'+uid;
export function activeUser(){
  try{
    const id=configured && localStorage.getItem(accountKey);
    if(!id)return null;
    const state=readCache(id);
    return state?.values?.['shortfuse.name'] && Array.isArray(state.queue) && state.revision>0?id:null;
  }catch{return null;}
}
export const uid=activeUser();
export function readCache(id=uid){
  return JSON.parse(localStorage.getItem(cacheKey(id)));
}
let expiryTimer;
export function expireLocal(id=uid){
  clearTimeout(expiryTimer);
  if(!id||locked||activeUser()!==id)return;
  const state=readCache(id),end=state?.checkpoint?.expiresAt;
  if(!end)return;
  if(end<=Date.now()){
    delete state.checkpoint;
    writeCache(id,state);
  }else expiryTimer=setTimeout(()=>expireLocal(id),end-Date.now());
}
export function writeCache(id,state){
  localStorage.setItem(cacheKey(id),JSON.stringify(state));
  if(state.checkpoint&&id===uid){
    clearTimeout(expiryTimer);
    expiryTimer=setTimeout(()=>expireLocal(id),Math.max(0,state.checkpoint.expiresAt-Date.now()));
  }
}

function writeLocal(entries){
  const old=entries.map(([key])=>localStorage.getItem(key));
  let written=0;
  try{
    for(const [key,value] of entries){
      if(value===null)localStorage.removeItem(key);
      else localStorage.setItem(key,value);
      written++;
    }
  }catch(error){
    while(written>0){
      const i=--written,key=entries[i][0];
      if(old[i]===null)localStorage.removeItem(key);
      else localStorage.setItem(key,old[i]);
    }
    throw error;
  }
}
// Persist the local result and replayable command together, even if navigation
// interrupts the network request. Coalesce unsent snapshots and preference edits.
let locked=false;
export function lockProfile(){locked=true;}
export function commit(entries,event){
  if(locked)throw Error('online');
  if(!uid){
    if(configured)throw Error('auth');
    return writeLocal(entries);
  }
  if(uid!==activeUser())throw Error('Đã đổi tài khoản. Hãy tải lại trang.');
  const state=readCache(),values=state.values;
  let dirty=false;
  for(const [key,value] of entries){
    if(values[key]!==String(value)){values[key]=String(value);dirty=true;}
  }
  if(!dirty && !event)return;
  if(event){
    const events=Array.isArray(event)?event:[event];
    for(const cmd of events){
      if(cmd.type==='checkpoint'||endsRun(cmd)){
        // Only the newest resumable snapshot is useful. Keep ordered, small wave
        // markers and never edit a packet that may already have been accepted.
        delete state.checkpoint;
        const start=state.flight?.count??0;
        const i=state.queue.findLastIndex(e=>e.type==='checkpoint');
        if(i>=start)state.queue.splice(i,1);
      }
      state.queue.push(cmd);
    }
    event=events.at(-1);
  }
  else{
    const prefs=Object.fromEntries(entries.map(([k,v])=>[k,String(v)]));
    const tail=state.queue.at(-1);
    if(tail?.type==='prefs' && state.queue.length>(state.flight?.count||0))Object.assign(tail.prefs,prefs);
    else state.queue.push({type:'prefs',prefs});
  }
  writeCache(uid,state);
  window.dispatchEvent(new CustomEvent('shortfuse:pending',{detail:event?.type}));
}
export const playerStorage={
  getItem(key){
    if(!uid || key==='shortfuse.bots')return localStorage.getItem(key);
    return readCache().values[key]??null;
  },
  setItem(key,value){
    if(key==='shortfuse.bots')return localStorage.setItem(key,value);
    commit([[key,value]]);
  }
};
