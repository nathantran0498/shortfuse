import {uid,accountKey,activeUser} from './storage.js';
import {configured} from './config.js';
import {startSync} from './sync.js';

if(configured && typeof window!=='undefined'){
  const check=()=>{if(uid!==activeUser())location.reload();};
  window.addEventListener('storage',e=>{if(e.key===accountKey||e.key===null)check();});
  window.addEventListener('pageshow',check);
  if(uid && !document.getElementById('welcome')){
    // The lobby shows full status and recovery actions. During a match keep
    // notices non-interactive and out of the crosshair.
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
  startSync();
}
