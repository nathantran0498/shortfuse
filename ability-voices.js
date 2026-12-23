import {ultimateVoice} from './weapon-audio.js?v=voices6';
import {metre} from './sand.js';

function outsideVoiceRange(speaker,listener) {
  const y=p=>(p.ground??0)+(p.height??0);
  return Math.hypot(speaker.x-listener.x,y(speaker)-y(listener),speaker.z-listener.z)>8*metre+1e-9;
}

const clip=(p,key,take)=>'abilities/'+p.hero.toLowerCase()+'-'+key.toLowerCase()+'-'+take;
const retryDelay=1600;
// Only rotate the takes recorded for this agent. Use the same bank for
// preloading and playback, including kills credited to a specific ability.
const base={Q:'ab',C:'ab',E:'ab',invalid:'ab',kill:'abc',headshot:'abc',ace:'ab'};
const banks={
  Suture:{...base,invalid:'a',ace:'a','c-detect':'ab','e-recast':'ab','x-first-detect':'a','x-destroyed':'a'},
  Vitra:{...base,invalid:'a',headshot:'abcd','e-recast':'ab'},
  Scout:{...base,kill:'abcd','e-detect':'ab','x-kill':'a'},
  Miro:{...base,ace:'a','c-kill':'ab'},
  Bastion:{...base,ace:'a',invalid:'a','x-kill':'ab'},
  Myth:{...base,invalid:'a'},
  Speare:{...base,invalid:'a'},
  Dune:{...base,invalid:'','x-nearsighted-kill':'ab'},
  Amore:{...base,invalid:'a',ace:'a','c-detect':'ab'},
  Coda:{...base,ace:'a','e-first-detect':'ab'}
};
const bank=p=>banks[p.hero]??base;
function nextTake(speaker,p,key) {
  const variants=bank(p)[key],index=speaker.next[key]??0;
  speaker.next[key]=(index+1)%variants.length;
  return variants[index];
}
const combatClip=(p,key,take)=>'combat/'+p.hero.toLowerCase()+'-'+key+'-'+take;
const isAbility=key=>key==='Q' || key==='C' || key==='E' || key.endsWith('-detect') || key.endsWith('-recast') || key==='x-destroyed';
function recordings(p,includePrivate) {
  const groups=[];
  for(const [key,variants] of Object.entries(bank(p))) {
    const ability=isAbility(key);
    if(!variants || (!ability && !includePrivate)) continue;
    const recording=ability || key==='invalid'?clip:combatClip;
    groups.push({key,clips:[...variants].map(take=>recording(p,key,take))});
  }
  return groups;
}

// Use the same bank as match playback, plus the draft and both ultimate calls.
export function voiceLibrary(hero) {
  const p={hero,team:0};
  return [{key:'lock',clips:['lock/'+hero.toLowerCase()]},...recordings(p,true),
    {key:'ally',clips:[ultimateVoice(p,p)]},{key:'enemy',clips:[ultimateVoice(p,{team:1})]}];
}
const playing=voice=>voice?.paused===false && !voice.ended && !voice.error;

export function createAbilityVoices(audio,listener,pov=()=>listener) {
  // A mirror pick and a side switch must not share or reset anyone's sequence.
  const speakers=new WeakMap();
  // The echo disappears just .26 s after detection. Let each response finish.
  const echoReplies=[];
  let lastError=-Infinity;
  let pending,current,announcement,ultimate;
  function channel(p) {
    if(!speakers.has(p)) speakers.set(p,{next:{}});
    return speakers.get(p);
  }
  const distanceCheck=p=>p===listener?undefined:()=>outsideVoiceRange(p,pov());
  function preload(roster) {
    for(const p of roster) {
      audio.preloadAnnouncement(ultimateVoice(p,listener));
      if(p.team!==listener.team) continue;
      for(const {clips} of recordings(p,p===listener)) {
        for(const name of clips) audio.preloadAnnouncement(name);
      }
    }
  }
  function speak(p,key) {
    if(key!=='X' && (p.team!==listener.team || !bank(p)[key])) return;
    if(key==='x-first-detect' || key==='x-destroyed') {
      echoReplies.push({p,key,age:0});
      return;
    }
    const speaker=channel(p);
    // An ultimate takes priority and cannot be cut short by the next call.
    speaker.voice?.pause();
    if(key==='X') {
      speaker.voice=null;
      ultimate=audio.announce(ultimateVoice(p,listener),1);
      return;
    }
    sayAbility(p,key,speaker);
  }
  function sayAbility(p,key,speaker) {
    const take=nextTake(speaker,p,key);
    const self=p===listener;
    speaker.voice=audio.announce(clip(p,key,take),self ? .85 : .48,distanceCheck(p));
  }
  function invalid(p) {
    if(p!==listener || !bank(p).invalid) return;
    const now=performance.now();
    if(now-lastError<retryDelay) return;
    lastError=now;
    speak(p,'invalid');
  }
  // One short-lived slot coalesces rapid kills without queuing stale chatter.
  // Counters advance only when a line actually gets a turn.
  function elimination(p,bulletZone,roundSize,skill=null,victim=null) {
    if(p.team!==listener.team) return;
    if(roundSize && p.kills===roundSize) {
      pending=null; // Wait for roundHonors, even if the bomb is still ticking.
      return;
    }
    // A weapon kill can qualify only during this Dune's own storm debuff.
    const kit=victim?.kit;
    const storm=p.hero==='Dune' && kit?.nearsight>0 && kit.stormSource===p && kit.stormSight>0;
    const special=storm?'x-nearsighted-kill':skill && skill.toLowerCase()+'-kill';
    const key=bank(p)[special]?special:bulletZone==='head'?'headshot':'kill';
    const priority=(p===listener?2:0)+(key==='kill'?0:1);
    if(!pending || priority>=pending.priority) pending={p,key,priority,age:0};
  }
  function onAnnouncement(voice,soloist) {
    announcement=voice;
    if(!soloist || soloist.team!==listener.team) return false;
    pending={p:soloist,key:'ace',priority:4,age:0,call:voice};
    return true;
  }
  function advance(dt) {
    if(echoReplies.length) {
      const reply=echoReplies[0],speaker=channel(reply.p);
      reply.age+=dt;
      if(reply.p.team!==listener.team || reply.age>4) echoReplies.shift();
      else if(!playing(ultimate) && !playing(announcement) && !playing(speaker.voice)) {
        echoReplies.shift();
        sayAbility(reply.p,reply.key,speaker);
      }
    }
    if(!pending) return;
    const {p,key}=pending;
    pending.age+=dt;
    const ace=key==='ace';
    // A stalled or paused announcer is not a completed call. Bind the reply
    // to this specific ACE clip, even when another honor joins the queue.
    if(ace && pending.call) {
      if(!pending.call.ended && !pending.call.error) return;
      pending.call=null;
      pending.age=0;
      return;
    }
    if(!ace && pending.age>1.5) {pending=null;return;}
    if(pending.age<.1) return;
    const speaker=channel(p);
    if(playing(announcement) || playing(ultimate) || playing(current) || playing(speaker.voice)) return;
    pending=null;
    const take=nextTake(speaker,p,key);
    const level=p===listener ? .8 : ace ? .68 : .42;
    speaker.voice=audio.announce(combatClip(p,key,take),level,distanceCheck(p));
    // A long ACE reply may finish just beyond the five-second intermission.
    current=ace ? null : speaker.voice;
  }
  function reset() {
    echoReplies.length=0;
    current?.pause();
    pending=current=announcement=ultimate=null;
  }
  return {preload,speak,invalid,elimination,onAnnouncement,advance,reset};
}
