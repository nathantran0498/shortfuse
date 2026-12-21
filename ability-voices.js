import {ultimateVoice} from './weapon-audio.js?v=speare1';

const clip=(p,key,take)=>'abilities/'+p.hero.toLowerCase()+'-'+key.toLowerCase()+'-'+take;
const retryDelay=1600;

export function createAbilityVoices(audio,listener) {
  // A mirror pick and a side switch must not share or reset anyone's sequence.
  const speakers=new WeakMap();
  let lastError=-Infinity;
  function preload(roster) {
    for(const p of roster) {
      audio.preloadAnnouncement(ultimateVoice(p,listener));
      if(p.team!==listener.team) continue;
      const keys=p===listener?['Q','C','E','invalid']:['Q','C','E'];
      for(const key of keys) for(const take of ['a','b']) audio.preloadAnnouncement(clip(p,key,take));
    }
  }
  function speak(p,key) {
    if(key!=='X' && p.team!==listener.team) return;
    if(!speakers.has(p)) speakers.set(p,{next:{}});
    const speaker=speakers.get(p);
    let name;
    if(key==='X') name=ultimateVoice(p,listener);
    else {
      const take=speaker.next[key]||'a';
      speaker.next[key]=take==='a'?'b':'a';
      name=clip(p,key,take);
    }
    // A quick retry cuts off that agent's previous line, never the round announcer.
    speaker.voice?.pause();
    speaker.voice=audio.announce(name,key==='X'?1:p===listener?.85:.48);
  }
  function invalid(p) {
    if(p!==listener) return;
    const now=performance.now();
    if(now-lastError<retryDelay) return;
    lastError=now;
    speak(p,'invalid');
  }
  return {preload,speak,invalid};
}
