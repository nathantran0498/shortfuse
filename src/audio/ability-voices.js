import {radioClip,radioLabels} from './radio-lines.js';
import {openingOptions,roundLines} from './round-voices.js';
import {ultimateVoice} from './weapon-audio.js';
import {metre} from '../effects/sand.js';

function outsideVoiceRange(speaker,listener) {
  const y=p=>(p.ground??0)+(p.height??0);
  return Math.hypot(speaker.x-listener.x,y(speaker)-y(listener),speaker.z-listener.z)>8*metre+1e-9;
}

const clip=(p,key,take)=>'abilities/'+p.hero.toLowerCase()+'-'+key.toLowerCase()+'-'+take;
const retryDelay=1600;
// Only rotate the takes recorded for this agent. Use the same bank for
// preloading and playback, including kills credited to a specific ability.
const base={Q:'ab',C:'ab',E:'ab',invalid:'ab',kill:'abc',mirror:'ab',headshot:'abc',ace:'ab'};
const banks={
  Warden:{...base,invalid:'a',kill:'abcd','q-first-intercept':'a','e-detect':'a'},
  Bruma:{...base,invalid:''},
  Suture:{...base,invalid:'a',ace:'a','c-detect':'ab','e-recast':'ab'},
  Vitra:{...base,invalid:'a',headshot:'abcd','e-recast':'ab'},
  Scout:{...base,kill:'abcd','e-detect':'ab','x-kill':'a'},
  Miro:{...base,ace:'a','c-kill':'ab'},
  Bastion:{...base,ace:'a',invalid:'a','x-kill':'ab'},
  Myth:{...base,invalid:'a'},
  Speare:{...base,invalid:'a'},
  Dune:{...base,mirror:'abc',invalid:'','x-nearsighted-kill':'ab'},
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
const isAbility=key=>key==='q-first-intercept' || key==='Q' || key==='C' || key==='E' || key.endsWith('-detect') || key.endsWith('-recast');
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

function ultimateCalls(p,listener) {
  const side=p.team===listener.team?'ally':'enemy';
  const calls=[{key:side,clips:[ultimateVoice(p,listener)]}];
  if(p.hero==='Suture') calls.push({key:'caught-'+side,clips:[ultimateVoice(p,listener,'x-caught')]});
  return calls;
}

// Use the same bank as match playback, plus the draft and both perspectives.
export function voiceLibrary(hero) {
  const p={hero,team:0};
  return [{key:'lock',clips:['lock/'+hero.toLowerCase()]},...recordings(p,true),...roundLines(hero),
    ...Object.keys(radioLabels).map(key=>({key,clips:[radioClip(p,key)]})),
    ...ultimateCalls(p,p),...ultimateCalls(p,{team:1})];
}
const playing=voice=>voice?.paused===false && !voice.ended && !voice.error;

export function createAbilityVoices(audio,listener,pov=()=>listener) {
  // A mirror pick and a side switch must not share or reset anyone's sequence.
  const speakers=new WeakMap();
  // A hit can arrive before the cast line finishes. Keep it on the ultimate channel.
  const caughtReplies=[];
  let lastError=-Infinity;
  let pending,current,announcement,ultimate,opening,aceReply;
  // The voice director lives for one match. Side switches reset the round
  // queue, never the history of map, interaction or mirror recordings.
  const used=new Set();
  let lastRound=0;
  function openRound(roster,round,map,delay=0) {
    if(round<=lastRound) return;
    lastRound=round;
    const options=openingOptions(roster,listener.team,round,map).filter(o=>!used.has(o.name));
    if(!options.length) return;
    const choice=options[Math.floor(Math.random()*options.length)];
    opening={...choice,delay:delay+.25};
    audio.preloadAnnouncement(choice.name);
  }
  function playOpening(dt) {
    if(!opening) return;
    opening.delay-=dt;
    if(opening.delay>0) return;
    const {p,name}=opening;
    if(!p.hp || p.team!==listener.team) {opening=null;return;}
    if(playing(announcement) || playing(ultimate) || playing(aceReply) || playing(current) || playing(channel(p).voice)) return;
    opening=null;
    used.add(name);
    interaction(p,name,p===listener ? .85 : .64);
  }
  function interaction(p,name,level) {
    if(!p.hp || p.team!==listener.team) return;
    current=audio.announce(name,level,distanceCheck(p),p);
    channel(p).voice=current;
  }
  function channel(p) {
    if(!speakers.has(p)) speakers.set(p,{next:{}});
    return speakers.get(p);
  }
  const distanceCheck=p=>p===listener?undefined:()=>outsideVoiceRange(p,pov());
  function preload(roster,{skillsOnly=false}={}) {
    for(const p of roster) {
      if(skillsOnly && p.team!==listener.team) continue;
      for(const {clips} of ultimateCalls(p,listener)) audio.preloadAnnouncement(clips[0]);
      if(p.team!==listener.team) continue;
      if(!skillsOnly && p===listener) for(const key of Object.keys(radioLabels)) audio.preloadAnnouncement(radioClip(p,key));
      for(const {key,clips} of recordings(p,p===listener)) {
        if(skillsOnly && !isAbility(key) && key!=='invalid') continue;
        for(const name of clips) audio.preloadAnnouncement(name);
      }
    }
  }
  // Radio shares the speaker's voice channel, position and death cutoff.
  // Let an ultimate finish. Automatic calls also wait for the announcer.
  function radio(p,key) {
    if(!p.hp || p.team!==listener.team || !Object.hasOwn(radioLabels,key)) return false;
    const speaker=channel(p);
    if(playing(speaker.ultimate) || (p!==listener &&
        [ultimate,announcement,current,speaker.voice].some(playing))) return false;
    speaker.voice?.pause();
    speaker.voice=current=audio.announce(radioClip(p,key),p===listener ? .85 : .7,distanceCheck(p),p);
    return true;
  }
  function speak(p,key) {
    if(p.hp<=0) return;
    if(key==='x-caught') {
      if(p.hero==='Suture') caughtReplies.push({p,age:0});
      return;
    }
    if(key!=='X' && (p.team!==listener.team || !bank(p)[key])) return;
    const speaker=channel(p);
    // An ultimate takes priority and cannot be cut short by the next call.
    speaker.voice?.pause();
    if(key==='X') {
      speaker.voice=null;
      speaker.ultimate=ultimate=audio.announce(ultimateVoice(p,listener),1,undefined,p);
      return;
    }
    sayAbility(p,key,speaker);
  }
  function sayAbility(p,key,speaker) {
    const take=nextTake(speaker,p,key);
    const self=p===listener;
    speaker.voice=audio.announce(clip(p,key,take),self ? .85 : .48,distanceCheck(p),p);
  }
  function invalid(p) {
    if(p.hp<=0 || p!==listener || !bank(p).invalid) return;
    const now=performance.now();
    if(now-lastError<retryDelay) return;
    lastError=now;
    speak(p,'invalid');
  }
  // One short-lived slot coalesces rapid kills without queuing stale chatter.
  // Counters advance only when a line actually gets a turn.
  function elimination(p,bulletZone,roundSize,skill=null,victim=null) {
    if(p.hp<=0 || p.team!==listener.team) return;
    if(roundSize && p.kills===roundSize) {
      pending=null; // Wait for roundHonors, even if the bomb is still ticking.
      return;
    }
    // A weapon kill can qualify only during this Dune's own storm debuff.
    const kit=victim?.kit;
    const storm=p.hero==='Dune' && kit?.nearsight>0 && kit.stormSource===p && kit.stormSight>0;
    const special=storm?'x-nearsighted-kill':skill && skill.toLowerCase()+'-kill';
    const mirror=victim?.hero===p.hero && victim.team!==p.team &&
      [...(bank(p).mirror||'')].find(take=>!used.has(combatClip(p,'mirror',take)));
    const key=mirror?'mirror':bank(p)[special]?special:bulletZone==='head'?'headshot':'kill';
    const priority=(p===listener?3:0)+(mirror?2:key==='kill'?0:1);
    if(!pending || priority>=pending.priority) pending={p,key,mirror,priority,age:0};
  }
  function onAnnouncement(voice,soloist) {
    announcement=voice;
    if(!soloist || soloist.hp<=0 || soloist.team!==listener.team || !bank(soloist).ace) return false;
    pending={p:soloist,key:'ace',priority:6,age:0,call:voice};
    return true;
  }
  function advance(dt) {
    if(caughtReplies.length) {
      const reply=caughtReplies[0],speaker=channel(reply.p);
      reply.age+=dt;
      if(reply.p.hp<=0 || reply.age>4) caughtReplies.shift();
      else if(!playing(ultimate) && !playing(speaker.ultimate) && !playing(announcement) && !playing(speaker.voice)) {
        caughtReplies.shift();
        speaker.ultimate=ultimate=audio.announce(ultimateVoice(reply.p,listener,'x-caught'),1,undefined,reply.p);
      }
    }
    playOpening(dt);
    if(!pending) return;
    const {p,key,mirror}=pending;
    if(p.hp<=0) {pending=null;return;}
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
    // Allow a mirror reply to follow both the carrier and last-enemy calls.
    if(!ace && pending.age>(mirror?3.5:1.5)) {pending=null;return;}
    if(pending.age<.1) return;
    const speaker=channel(p);
    if(playing(announcement) || playing(ultimate) || playing(current) || playing(speaker.voice)) return;
    pending=null;
    const take=mirror||nextTake(speaker,p,key);
    const level=p===listener ? .8 : ace ? .68 : .42;
    const name=combatClip(p,key,take);
    if(key==='mirror') used.add(name);
    speaker.voice=audio.announce(name,level,distanceCheck(p),p);
    if(ace) aceReply=speaker.voice;
    // A long ACE reply may finish just beyond the five-second intermission.
    current=ace ? null : speaker.voice;
  }
  function onDeath(p) {
    const speaker=speakers.get(p);
    if(audio.silence) audio.silence(p);
    else {
      speaker?.voice?.pause();
      speaker?.ultimate?.pause();
    }
    if(opening?.p===p) opening=null;
    if(pending?.p===p) pending=null;
    for(let i=caughtReplies.length-1;i>=0;i--) {
      if(caughtReplies[i].p===p) caughtReplies.splice(i,1);
    }
  }
  function reset() {
    caughtReplies.length=0;
    current?.pause();
    opening=pending=current=announcement=ultimate=null;
    return playing(aceReply)?aceReply:null;
  }
  return {preload,openRound,interaction,radio,speak,invalid,elimination,onAnnouncement,onDeath,advance,reset};
}
