import {walletKey} from '../weapons/skin-choice.js';
import {endsRun} from '../core/checkpoint.js';
import {ensureSession,closeSession,blockSession} from './session.js';
import {careerKey,careerFromSave} from '../core/career.js';
import {uid,accountKey,cacheKey,activeUser,writeCache,readCache,expireLocal} from './storage.js';
import {workerURL} from './config.js';
import {parseSave,saveEntries} from '../core/player-save.js';

export const firebase=()=>import('./firebase.js');
export async function request(user,method='GET',data){
  if(!user?.emailVerified)throw Error('auth');
  const id=await ensureSession(user),token=await user.getIdToken();
  const response=await fetch(workerURL+'/v1/save',{
    method,cache:'no-store',redirect:'error',credentials:'omit',
    headers:{'X-Shortfuse-Session':id,Authorization:'Bearer '+token,...(data?{'Content-Type':'application/json'}:{})},
    body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(15000)
  });
  if(!response.ok)throw Error(({401:'auth',403:'forbidden',409:'conflict',422:'invalid',423:'online'})[response.status]||'offline');
  const result=await response.json();
  if(!Number.isSafeInteger(result.revision)||result.revision<0)throw Error('invalid');
  if(result.revision)result.save=parseSave(JSON.stringify(result.save));
  return result;
}
function cache(result){
  const values=Object.fromEntries(saveEntries(result.save));
  values[careerKey]=JSON.stringify(result.career??careerFromSave(result.save));
  return {revision:result.revision,updatedAt:result.updatedAt,queue:[],values,checkpoint:result.checkpoint??undefined};
}
export function activate(user,result){
  if(!result.save)throw Error('invalid');
  // Pending actions survive interrupted logout and can only be retried by the same UID.
  let before;
  try{before=readCache(user.uid);}catch(error){if(!(error instanceof SyntaxError))throw error;}
  if(!before?.queue?.length)writeCache(user.uid,cache(result));
  localStorage.setItem(accountKey,user.uid);
}
export async function disconnect(){
  const client=await firebase();
  await closeSession();
  await client.logout();
  releaseProfile();
}
export function releaseProfile(){
  if(uid && activeUser()===uid){
    if(!readCache()?.queue.length)localStorage.removeItem(cacheKey(uid));
    localStorage.removeItem(accountKey);
  }
}
async function owner(){
  const user=await (await firebase()).current();
  if(!uid||activeUser()!==uid||user?.uid!==uid)throw Error('auth');
  return user;
}
export async function takeRemote(){
  const user=await owner(),result=await request(user);
  if(!result.save || activeUser()!==uid)throw Error('invalid');
  writeCache(uid,cache(result));
}
export function nextPacket(state){
  if(!state.queue.length)return;
  if(!state.flight){
    let count=0,bytes=0;
    const encoder=new TextEncoder();
    for(const cmd of state.queue){
      bytes+=encoder.encode(JSON.stringify(cmd)).length+1;
      if(count>=128||bytes>220000)break;
      count++;
    }
    if(!count)throw Error('invalid');
    state.flight={batch:crypto.randomUUID(),count};
  }
  return {batch:state.flight.batch,revision:state.revision,commands:state.queue.slice(0,state.flight.count)};
}
export function acknowledge(state,packet,result){
  if(state.flight?.batch!==packet.batch || state.revision!==packet.revision)return state;
  if(result.revision!==state.revision+1)throw Error('conflict');
  const queue=state.queue.slice(state.flight.count);
  if(!queue.length)return cache(result);
  const checkpoint=queue.some(e=>e.type==='checkpoint'||endsRun(e))?undefined:result.checkpoint;
  return {revision:result.revision,updatedAt:result.updatedAt,values:state.values,checkpoint,queue};
}

// Server-side grants and scheduled gifts can change the wallet without
// consuming a client revision. A command queued during the GET still wins.
export function reconcilePull(local,remote){
  if(!remote.save||remote.revision<local.revision)throw Error('conflict');
  if(local.queue.length)return local;
  const lastGift=JSON.parse(local.values[careerKey]||'null')?.gifts?.last;
  const giftChanged=remote.career?.gifts?.last?.at!==lastGift?.at;
  const wallet=JSON.parse(local.values[walletKey]||'null');
  const walletChanged=remote.save.wallet.coins!==wallet?.coins ||
    remote.save.wallet.owned.length>(wallet?.owned?.length??0);
  if(remote.revision>local.revision || !local.values[careerKey] || walletChanged || giftChanged ||
    remote.checkpoint?.savedAt!==local.checkpoint?.savedAt)return cache(remote);
  return local;
}

let timer,running,locked=false;
export let status=uid?'loading':'signedOut';
function report(value){
  status=value;
  window.dispatchEvent(new CustomEvent('shortfuse:status',{detail:value}));
}
async function perform(pull){
  const user=await owner();
  if(pull&&!readCache().queue.length){
    const remote=await request(user);
    const local=readCache();
    if(activeUser()!==uid)return;
    const next=reconcilePull(local,remote);
    if(next!==local){
      writeCache(uid,next);
      window.dispatchEvent(new Event('shortfuse:refresh'));
    }
  }
  while(activeUser()===uid){
    const state=readCache(),sent=!!state.flight,packet=nextPacket(state);
    if(!packet)return;
    if(!sent)writeCache(uid,state);
    const result=await request(user,'PATCH',packet);
    if(activeUser()!==uid)return;
    const latest=readCache(),next=acknowledge(latest,packet,result);
    writeCache(uid,next);
    if(next.values!==latest.values && Object.entries(next.values).some(([key,value])=>latest.values[key]!==value))
      window.dispatchEvent(new Event('shortfuse:refresh'));
  }
}
export function sync(pull=false){
  if(!uid||locked)return Promise.resolve(false);
  if(running)return running;
  clearTimeout(timer);
  report('saving');
  const run=()=>perform(pull);
  running=(navigator.locks?navigator.locks.request(cacheKey(uid),run):run()).then(()=>{
    if(activeUser()!==uid)return false;
    report('saved');
    return true;
  }).catch(error=>{
    const reason=error.message;
    if(reason==='online')blockSession(reason);
    locked=['online','conflict','invalid'].includes(reason);
    report(locked||['auth','forbidden'].includes(reason)?reason:'offline');
    if(!locked && status==='offline'){
      clearTimeout(timer);
      timer=setTimeout(()=>sync(pull),30000);
    }
    return false;
  }).finally(()=>{running=null;});
  return running;
}
export function startSync(){
  if(!uid)return;
  expireLocal();
  let giftTimer;
  function scheduleGift(){
    clearTimeout(giftTimer);
    const due=JSON.parse(readCache()?.values[careerKey]||'null')?.gifts?.pending?.[0]?.due;
    if(due)giftTimer=setTimeout(()=>sync(true),due>Date.now()?due-Date.now()+250:15000);
  }
  window.addEventListener('shortfuse:status',event=>{
    if(event.detail==='saved')scheduleGift();
  });
  window.addEventListener('shortfuse:pending',event=>{
    if(locked)return;
    report('pending');
    clearTimeout(timer);
    // Batch mission counters, but send a final result or purchase immediately.
    const wait=['checkpoint','abandon','match','campaign','campaignLoss','campaignStart','buy','buyBundle','unlockAgent','wave','openGift','giftEquip'].includes(event.detail)?0:event.detail==='mission'?15000:1800;
    timer=setTimeout(()=>sync(),wait);
  });
  window.addEventListener('online',()=>sync(true));
  window.addEventListener('pageshow',e=>{if(e.persisted)sync(true);});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){if(readCache()?.queue.length)sync();}
    else if(document.getElementById('account'))sync(true);
  });
  return sync(true);
}
