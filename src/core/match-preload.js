import {modelURL} from './model-paths.js';

// The login, lobby and match use separate documents. Fill the HTTP cache
// without executing game modules or creating a disposable WebGL context.
// Decoding, shader linking and GPU uploads belong to the actual match.
export function preloadMatch(page=window) {
  const {document,navigator}=page;
  const modules=document.querySelector('meta[name="match-modules"]')?.content.split(' ') ??
    ['./vendor/three.module.min.js','./src/effects/smoke.js','./src/effects/enemy-outline.js'];
  const files=[...modules,...['Hands','Arsenal','WeaponDriver'].map(modelURL)];
  const idle=page.requestIdleCallback?.bind(page) ?? (fn=>setTimeout(fn,100));
  let index=0,busy=false,away=false,controller;
  function allowed(){
    const link=navigator.connection;
    return !away && !document.hidden && navigator.onLine!==false && !link?.saveData &&
      !['slow-2g','2g','3g'].includes(link?.effectiveType);
  }
  function schedule(){
    if(busy || index===files.length || !allowed())return;
    busy=true;
    idle(async()=>{
      if(!allowed()){busy=false;return;}
      controller=new AbortController();
      try{
        const response=await page.fetch(files[index],{priority:'low',signal:controller.signal});
        if(response.ok)await response.blob();
      }catch{
        // The normal match loader validates the actual assets and retries.
      }finally{
        if(!controller.signal.aborted)index++;
        controller=null;
        busy=false;
        schedule();
      }
    });
  }
  page.addEventListener('pagehide',()=>{away=true;controller?.abort();});
  page.addEventListener('pageshow',()=>{away=false;schedule();});
  page.addEventListener('online',schedule);
  document.addEventListener('visibilitychange',schedule);
  schedule();
}
