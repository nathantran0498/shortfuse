import {preloadMatch} from '../core/match-preload.js';
import {offerReconnect} from '../ui/reconnect.js';
import {ensureSession,blockSession} from './session.js';
import {uid,accountKey,activeUser} from './storage.js';
import {configured} from './config.js';
import {firebase,startSync,status,disconnect,releaseProfile} from './sync.js';

const mode=document.body.dataset.mode;
const boot=document.getElementById('bootStatus');
function home(){
  document.body.inert=true;
  location.replace('./');
}

function matchNotice(){
  let notice;
  window.addEventListener('shortfuse:status',({detail})=>{
    const text={
      auth:'Cần đăng nhập lại ở sảnh để lưu trực tuyến.',
      conflict:'Bản lưu khác đã thay đổi. Về sảnh để kiểm tra.',
      invalid:'Chưa đồng bộ được hồ sơ. Về sảnh để kiểm tra.',
      forbidden:'Chưa xác thực tài khoản. Về sảnh để kiểm tra.',
      offline:'Mất kết nối · Tiến trình đang lưu trên máy.'
    }[detail];
    if(!text){notice?.remove();return;}
    if(!notice){
      notice=document.createElement('div');
      notice.setAttribute('role','status');
      notice.style.cssText='position:fixed;top:12%;right:2%;z-index:200;pointer-events:none;max-width:270px;padding:8px 12px;border-radius:6px;background:#071522ed;color:#ffbf86;font:600 12px/1.5 var(--ui)';
    }
    notice.textContent=text;
    document.body.append(notice);
  });
}

async function launch(){
  if(mode && !uid)return home();
  if(!configured){
    boot.textContent='Shortfuse ID chưa được cấu hình. Chưa thể đăng nhập.';
    return;
  }
  const check=()=>{if(uid!==activeUser())location.reload();};
  window.addEventListener('storage',e=>{if(e.key===accountKey||e.key===null)check();});
  window.addEventListener('pageshow',check);

  const client=await firebase(),user=await client.current();
  if(!uid){
    const {setupAccount}=await import('../ui/account.js');
    boot.hidden=true;
    preloadMatch();
    return setupAccount(user);
  }
  // An old browser save or a stale cache key is never a login.
  if(!user?.emailVerified || user.uid!==uid){
    releaseProfile();
    return home();
  }
  await ensureSession(user);
  if(mode)matchNotice();
  await startSync();
  if(status==='online')return;
  if(status==='auth'||status==='forbidden'){
    await disconnect();
    return home();
  }
  if(uid!==activeUser())return home();
  client.watch(current=>{
    if(current?.uid===uid && current.emailVerified)return;
    releaseProfile();
    home();
  });
  if(!mode){
    const {setupAccount}=await import('../ui/account.js');
    setupAccount(user);
    await import('../ui/lobby.js');
    boot.hidden=true;
    if(!await offerReconnect(mode))preloadMatch();
    return;
  }
  if(await offerReconnect(mode))return;
  document.body.inert=false;
  switch(mode){
    case 'range':return import('../modes/range/game.js');
    case 'scenario':return import('../modes/campaign/scenario-menu.js');
    case 'defuse':
    case 'deathmatch':return import('../modes/pvp/deathmatch.js');
  }
}
launch().catch(error=>{
  if(error.message==='online')return blockSession('online');
  console.error('Shortfuse ID',error.code||error.name);
  if(mode)return home();
  boot.hidden=false;
  boot.textContent='Không thể mở Shortfuse. Kiểm tra kết nối rồi thử lại. ';
  const retry=document.createElement('button');
  retry.textContent='Thử lại';
  retry.onclick=()=>location.reload();
  boot.append(retry);
});
