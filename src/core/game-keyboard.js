// Prevent the browser action without stopping the same event from reaching
// movement, radio, shop and rebindable game controls.
export function captureGameShortcuts(readState,host=window) {
  function capture(e) {
    const state=readState();
    if(state!=='play' && state!=='shop' && state!=='picker' && state!=='finishing') return;
    // Closing a dialog can restore focus to an old input behind the canvas.
    if(!host.document?.pointerLockElement && (e.target?.isContentEditable || e.target?.matches?.('input,textarea,select'))) return;
    const modified=e.ctrlKey || e.metaKey || e.altKey;
    if(e.type==='wheel') {
      if(e.ctrlKey || e.metaKey) e.preventDefault();
      return;
    }
    // Preserve keyboard activation of shop and respawn buttons.
    if(!modified && (e.code==='F11' || (e.code==='Enter' && e.target?.closest?.('button')))) return;
    if(e.cancelable) e.preventDefault();
  }
  host.addEventListener('keydown',capture,true);
  host.addEventListener('keyup',capture,true);
  host.addEventListener('wheel',capture,{capture:true,passive:false});
}

// Some browser shortcuts never dispatch a key event in a normal tab.
// Keyboard Lock is opt-in via a full-screen button, only while aiming.
// Leave Escape and F11 available for exiting the capture.
export function fullscreenControls(row,status) {
  const keyboard=navigator.keyboard;
  if(!document.fullscreenEnabled || !keyboard?.lock) return;
  const button=row.querySelector('button'),label=row.querySelector('span'),hint=label.textContent;
  const codes=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(k=>'Key'+k);
  for(let i=0;i<10;i++) codes.push('Digit'+i,'F'+(i+1));
  codes.push('Tab','F12','Minus','Equal','Slash','Backspace','PageUp','PageDown','ArrowLeft','ArrowRight');
  let request=null,denied=false;
  function release() {
    if(request) keyboard.unlock();
    request=null;
  }
  async function sync() {
    const full=!!document.fullscreenElement;
    button.textContent=full?'Thoát toàn màn hình':'Bật toàn màn hình';
    if(!full) {denied=false;label.textContent=hint;}
    if(!full || !document.pointerLockElement || document.hidden) return release();
    if(request || denied) return;
    const current=request=Symbol();
    try {await keyboard.lock(codes);}
    catch {
      if(request!==current) return;
      request=null;denied=true;
      label.textContent='Trình duyệt từ chối khóa phím bổ sung';
    }
  }
  button.onclick=async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {status.textContent='Không thể đổi chế độ toàn màn hình';}
  };
  for(const event of ['fullscreenchange','pointerlockchange','visibilitychange']) document.addEventListener(event,sync);
  window.addEventListener('pagehide',release);
  row.hidden=false;
  sync();
}
