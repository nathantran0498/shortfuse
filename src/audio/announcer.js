import {roundCall,switchRound} from '../modes/pvp/rounds.js';

const titles={
  overtime:'OVERTIME',
  'last-round':'LAST ROUND BEFORE SWITCH', 'switching-side':'SWITCHING SIDE!',
  'match-point':'MATCH POINT!', 'sudden-death':'SUDDEN DEATH!',
  'last-player-standing':'LAST PLAYER STANDING!', 'last-enemy-standing':'LAST ENEMY STANDING!',
  'bomb-defused':'BOMB DEFUSED!', 'bomb-detonated':'BOMB DETONATED!',
  'bomb-carrier-killed':'BOMB CARRIER KILLED!', clutch:'CLUTCH!',
  ace:'ACE!', 'team-ace':'TEAM ACE!', flawless:'FLAWLESS!', thrifty:'THRIFTY!'
};
function duration(entry) {
  if(entry.round) return 3;
  if(entry.soloist?.hp>0 && entry.friendly) return 4;
  if(entry.id==='bomb-carrier-killed') return 1.55;
  if(entry.id==='bomb-defused' || entry.id==='bomb-detonated') return 1.5;
  return entry.survivor?1.8:2.25;
}
const side=team=>team?'Attacker Side':'Defender Side';

// Compute all honors from the final roster, including kills before a defusal.
export function roundHonors(roster,winner,round,clutch,half=switchRound) {
  const winners=roster.filter(p=>p.team===winner);
  const others=roster.filter(p=>p.team!==winner);
  if(winners.length<2 || others.length!==winners.length) return [];
  const awards=[];
  for(const team of [winners,others]) {
    const solo=team.find(p=>p.kills===others.length);
    const flawless=team===winners && team.every(p=>p.hp>0);
    if(solo) awards.push({id:'ace',team:solo.team,name:solo.name});
    else if(team===winners && winners.includes(clutch)) awards.push({id:'clutch',team:winner,name:clutch.name});
    else if(flawless) awards.push({id:'flawless',team:winner});
    else if(team.every(p=>p.kills===1)) awards.push({id:'team-ace',team:team[0].team});
  }
  const pistolRound=round===1 || round===half;
  if(!pistolRound && !winners.some(p=>p.startedWithPrimary || p.boughtPrimary) &&
      others.some(p=>p.boughtPrimary)) {
    awards.push({id:'thrifty',team:winner});
  }
  return awards;
}

export function openingCalls(match) {
  const half=match.switchRound??switchRound;
  if(match.round===half-1) return ['last-round'];
  const call=roundCall(match.score,match.winTarget);
  if(match.round===half) return call?['switching-side',call]:['switching-side'];
  return [call];
}

export function createAnnouncer(hud,audio,onAnnouncement) {
  const banner=document.createElement('div');
  banner.id='announcer';
  banner.setAttribute('role','status');
  banner.hidden=true;
  const title=document.createElement('strong'),detail=document.createElement('span');
  banner.append(title,detail);
  hud.append(banner);
  let left=0,localTeam,clutch,standing,voice,opening;
  const queue=[],seen=new Set();
  function display({id,team,name,round}) {
    const label=round?'ROUND '+round:'';
    title.textContent=titles[id]||label;
    detail.textContent=(name?name+' · ':id && label?label+' · ':'')+side(team);
    banner.dataset.team=team;
    banner.dataset.call=id||'round';
    banner.hidden=false;
  }
  function next() {
    const entry=queue.shift();
    standing=entry?.survivor;
    if(!entry) {banner.hidden=!opening;left=0;return;}
    const {id}=entry;
    // Opening voice lines can finish well before the barrier falls.
    if(!opening) display(entry);
    left=duration(entry);
    if(id) {
      voice=audio.announce(id);
      // Leave room for the soloist's response after the global ACE call.
      if(onAnnouncement?.(voice,entry.soloist)) left=4;
    }
  }
  function add(entry) {
    // Another attacker can recover the bomb and be killed in the same round.
    if(entry.id!=='bomb-carrier-killed') {
      if(seen.has(entry.id)) return;
      seen.add(entry.id);
    }
    queue.push(entry);
    if(!left) next();
  }
  function start(team,match) {
    localTeam=team;
    clutch=null;
    seen.clear();
    queue.length=0;
    opening=match?.buying;
    next();
    if(!match) return;
    const calls=openingCalls(match);
    if(opening) {
      // Side-switch audio may precede Match Point. Keep one stable caption.
      const id=calls.find(call=>call!=='switching-side');
      display({id,team,round:match.round});
    }
    for(const id of calls) add({id,team,round:match.round});
  }
  function barrierDown() {
    if(!opening) return;
    opening=false;
    queue.length=0;
    next();
  }
  function advance(dt) {
    if(left && (left-=dt)<=0) next();
  }
  // Drop stale tactical calls on a quick trade or when the round resolves.
  function clearStanding(team) {
    const stale=p=>p && (team===undefined || p.team===team);
    for(let i=queue.length-1;i>=0;i--) {
      if(stale(queue[i].survivor)) queue.splice(i,1);
    }
    if(stale(standing)) {
      voice?.pause?.();
      next();
    }
  }
  function onDeath(roster,victim,objective) {
    const {team}=victim;
    const alive=roster.filter(p=>p.team===team && p.hp>0);
    if(!alive.length) clearStanding(team);
    if(objective.carrier===victim) add({id:'bomb-carrier-killed',team});
    if(alive.length!==1) return;
    const opponents=roster.filter(p=>p.team!==team && p.hp>0);
    if(!opponents.length) return;
    const survivor=alive[0];
    if(opponents.length>=2) clutch=survivor;
    const id=team===localTeam?'last-player-standing':'last-enemy-standing';
    add({id,team,survivor});
  }
  function finishRound(roster,objective,round,half) {
    // Eliminating the last attacker does not end a round with a live bomb.
    if(objective.winner===null) return;
    clearStanding();
    if(objective.bombResult) add({id:objective.bombResult,team:objective.winner});
    if(!round) return; // Solo practice has no team honors.
    const awards=roundHonors(roster,objective.winner,round,clutch,half);
    // With a bomb call, put the ACE response last so it can finish across the
    // five-second break without delaying another honor past the next round.
    if(objective.bombResult && awards[0]?.id==='ace') awards.push(awards.shift());
    for(const award of awards) {
      if(award.id==='ace') {
        award.soloist=roster.find(p=>p.team===award.team && p.kills===roster.length/2);
        award.friendly=award.team===localTeam;
      }
      add(award);
    }
  }
  const matchPoint=team=>add({id:'match-point',team});
  return {start,barrierDown,matchPoint,onDeath,finishRound,advance,get title(){return banner.hidden?'':title.textContent;},
    get duration(){return left+queue.reduce((sum,entry)=>sum+duration(entry),0);}};
}
