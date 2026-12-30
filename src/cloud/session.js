import {lockProfile} from './storage.js';
import {workerURL,firebaseConfig} from './config.js';

export const onlineMessage='Tài khoản đang trực tuyến, vui lòng thử lại.';
let lease,opening,blocked=false;
export function blockSession(reason){
  if(blocked)return;
  blocked=true;
  lockProfile();
  clearTimeout(lease?.timer);
  clearTimeout(lease?.deadline);
  window.dispatchEvent(new Event('blur'));
  document.exitPointerLock?.();
  document.body.inert=true;
  const dialog=document.createElement('dialog');
  dialog.style.cssText='background:#102031;color:white;border:1px solid #456476;max-width:390px;padding:28px;font:600 16px/1.6 system-ui';
  dialog.textContent=reason==='online'?onlineMessage:'Đã mất kết nối phiên chơi. Hãy kết nối lại để tiếp tục.';
  const retry=document.createElement('button');
  retry.style.cssText='display:block;background:#65f3cd;color:#0b1926;border:0;margin-top:18px;font:inherit;padding:8px 16px;cursor:pointer';
  retry.textContent='Thử lại';
  retry.onclick=()=>location.reload();
  dialog.oncancel=e=>e.preventDefault();
  dialog.append(retry);
  document.body.append(dialog);
  dialog.showModal();
}
async function send(s,method){
  const token=await s.user.getIdToken();
  const result=await fetch(workerURL+'/v1/session',{method,cache:'no-store',credentials:'omit',redirect:'error',
    headers:{Authorization:'Bearer '+token,'X-Shortfuse-Session':s.id},signal:AbortSignal.timeout(9000)});
  if(!result.ok)throw Error(({423:'online',401:'auth',403:'forbidden'})[result.status]||'offline');
  if(method==='POST')return (await result.json()).ttl;
}
function detach(s){
  clearTimeout(s.timer);clearTimeout(s.deadline);
  s.unlock?.();
  if(lease===s)lease=null;
}
function renew(s){
  if(s.pending)return s.pending;
  clearTimeout(s.timer);
  const start=Date.now();
  s.pending=send(s,'POST').then(ttl=>{
    if(!Number.isFinite(ttl)||ttl<=0)throw Error('offline');
    s.until=start+ttl;
    if(s===lease){
      clearTimeout(s.deadline);
      s.timer=setTimeout(()=>heartbeat(s),ttl/2);
      s.deadline=setTimeout(()=>{if(s===lease)blockSession('offline');},Math.max(0,s.until-Date.now()));
    }
    return s.id;
  }).finally(()=>{s.pending=null;});
  return s.pending;
}
async function heartbeat(s){
  if(s!==lease||blocked)return;
  try{await renew(s);}catch(error){
    if(s!==lease)return;
    if(error.message==='online'||Date.now()>=s.until)blockSession(error.message);
    else s.timer=setTimeout(()=>heartbeat(s),Math.min(8000,s.until-Date.now()));
  }
}
async function open(user){
  const key='shortfuse.tab.'+firebaseConfig.projectId+'.'+user.uid;
  const s={user,key};
  // An opener can clone sessionStorage. Only one document may reuse the ID.
  if(navigator.locks)await new Promise((resolve,reject)=>{
    navigator.locks.request(key,{ifAvailable:true},lock=>{
      if(!lock){sessionStorage.removeItem(key);reject(Error('online'));return;}
      return new Promise(release=>{s.unlock=release;resolve();});
    }).catch(reject);
  });
  try{
    s.id=sessionStorage.getItem(key)||crypto.randomUUID();
    if(!navigator.locks && performance.getEntriesByType('navigation')[0]?.type!=='reload' && window.opener)s.id=crypto.randomUUID();
    sessionStorage.setItem(key,s.id);
    lease=s;
    return await renew(s);
  }catch(error){detach(s);throw error;}
}
export async function ensureSession(user){
  if(blocked)throw Error('online');
  if(opening)return opening;
  if(lease?.user.uid===user.uid)return lease.until>Date.now()+12000?lease.id:renew(lease);
  opening=open(user).finally(()=>{opening=null;});
  return opening;
}
export async function closeSession(){
  const s=lease;
  if(!s)return;
  detach(s);
  sessionStorage.removeItem(s.key);
  await s.pending?.catch(()=>{});
  await send(s,'DELETE').catch(()=>{}); // A crashed client expires on the Worker.
}
if(typeof document!=='undefined'&&typeof window!=='undefined'){
  window.addEventListener('pagehide',()=>{if(lease)detach(lease);});
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
  const check=()=>{if(lease && Date.now()>=lease.until-15000)heartbeat(lease);};
  window.addEventListener('online',check);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
}
