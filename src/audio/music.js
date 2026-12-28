import {playerStorage} from '../cloud/storage.js';
import {readOptions} from '../core/controls.js';
// The lobby and draft are separate pages. Only the preference crosses navigation.
const preference='shortfuse.music';
export function menuMusic(parent,name) {
  const track=new Audio('./assets/sounds/'+name+'.mp3');
  track.loop=true;
  track.volume=0;
  const button=document.createElement('button');
  button.type='button';
  button.className='musicToggle';
  button.setAttribute('aria-label','Nhạc nền');
  button.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 17V6l11-3v12M9 10l11-3"/>
    <ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="16" rx="3" ry="2.5"/>
    <path class="muteLine" d="M3 3l18 18"/></svg>`;
  parent.append(button);

  let enabled=true,level=.65,voice,countdown=false,finished=false,frame;
  const events=new AbortController();
  const options={signal:events.signal};
  function settings() {
    try {
      enabled=playerStorage.getItem(preference)!=='off';
      level=Math.min(1,Math.max(0,Number(playerStorage.getItem('shortfuse.volume')??65)/100))*readOptions().musicLevel/100;
    } catch {}
    sync();
  }
  function fade(target,ms) {
    cancelAnimationFrame(frame);
    const from=track.volume,start=performance.now();
    function step(now) {
      const t=Math.min(1,Math.max(0,(now-start)/ms));
      track.volume=from+(target-from)*t;
      if(t<1) frame=requestAnimationFrame(step);
      else if(!target) track.pause();
    }
    frame=requestAnimationFrame(step);
  }
  function resume() {
    if(enabled && level && !document.hidden && !finished && track.paused)
      track.play().catch(()=>{}); // Autoplay can require a gesture on the new page.
  }
  function sync() {
    button.setAttribute('aria-pressed',String(enabled));
    button.title=enabled?'Tắt nhạc nền':'Bật nhạc nền';
    if(document.hidden || !enabled || !level || finished) {
      cancelAnimationFrame(frame);
      track.pause();
      track.volume=0;
      return;
    }
    resume();
    const speaking=voice && !voice.ended;
    fade(level*(speaking ? .10 : countdown ? .17 : .37),speaking ? 100 : 550);
  }
  button.onclick=()=>{
    enabled=!enabled;
    try {playerStorage.setItem(preference,enabled?'on':'off');} catch {}
    sync();
  };
  for(const event of ['pointerdown','keydown']) window.addEventListener(event,resume,options);
  window.addEventListener('storage',settings,options);
  window.addEventListener('pageshow',settings,options);
  window.addEventListener('pagehide',()=>track.pause(),options);
  document.addEventListener('visibilitychange',sync,options);
  settings();
  return {
    settings,
    lock(quote) {
      if(!quote) return;
      voice=quote;
      const release=()=>{voice=null;sync();};
      quote.addEventListener('ended',release,options);
      quote.addEventListener('error',release,options);
      sync();
    },
    countdown() {countdown=true;sync();},
    stop() {
      finished=true;
      events.abort();
      button.disabled=true;
      if(!track.paused) fade(0,420);
      else cancelAnimationFrame(frame);
    }
  };
}
