import {roundCall,switchRound} from './rounds.js?v=awards1';

const titles={
  'last-round':'LAST ROUND BEFORE THE SWITCH!', 'switching-side':'SWITCHING SIDE!',
  'match-point':'MATCH POINT!', 'sudden-death':'SUDDEN DEATH!',
  ace:'ACE!', 'team-ace':'TEAM ACE!', flawless:'FLAWLESS!', thrifty:'THRIFTY!'
};
const side=team=>team?'Attacker Side':'Defender Side';

// Compute all honors from the final roster, including kills before a defusal.
export function roundHonors(roster,winner,round) {
  const winners=roster.filter(p=>p.team===winner);
  const others=roster.filter(p=>p.team!==winner);
  if(winners.length<2 || others.length!==winners.length) return [];
  const awards=[];
  for(const team of [winners,others]) {
    const solo=team.find(p=>p.kills===others.length);
    const flawless=team===winners && team.every(p=>p.hp>0);
    if(solo) awards.push({id:'ace',team:solo.team,name:solo.name});
    else if(flawless) awards.push({id:'flawless',team:winner});
    else if(team.every(p=>p.kills===1)) awards.push({id:'team-ace',team:team[0].team});
  }
  const pistolRound=round===1 || round===switchRound;
  if(!pistolRound && !winners.some(p=>p.startedWithPrimary || p.boughtPrimary) &&
      others.some(p=>p.boughtPrimary)) {
    awards.push({id:'thrifty',team:winner});
  }
  return awards;
}

export function openingCalls(match) {
  if(match.round===switchRound-1) return ['last-round'];
  const call=roundCall(match.score);
  if(match.round===switchRound) return call?['switching-side',call]:['switching-side'];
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
  let left=0;
  const queue=[],seen=new Set();
  function next() {
    const entry=queue.shift();
    if(!entry) {banner.hidden=true;left=0;return;}
    const {id,team,name,round}=entry;
    const label=round?'ROUND '+round:'';
    title.textContent=titles[id]||label;
    detail.textContent=(name?name+' · ':id && label?label+' · ':'')+side(team);
    banner.dataset.team=team;
    banner.dataset.call=id||'round';
    banner.hidden=false;
    left=round?3:2.25;
    if(id) {
      const voice=audio.announce(id);
      // Leave room for the soloist's response after the global ACE call.
      if(onAnnouncement?.(voice,entry.soloist)) left=4;
    }
  }
  function add(entry) {
    if(seen.has(entry.id)) return;
    seen.add(entry.id);
    queue.push(entry);
    if(!left) next();
  }
  function start(team,match) {
    seen.clear();
    queue.length=0;
    next();
    if(match) for(const id of openingCalls(match)) add({id,team,round:match.round});
  }
  function advance(dt) {
    if(left && (left-=dt)<=0) next();
  }
  function finishRound(roster,objective,round) {
    // Eliminating the last attacker does not end a round with a live bomb.
    if(objective.winner===null) return;
    for(const award of roundHonors(roster,objective.winner,round)) {
      if(award.id==='ace') award.soloist=roster.find(p=>p.team===award.team && p.kills===roster.length/2);
      add(award);
    }
  }
  const matchPoint=team=>add({id:'match-point',team});
  return {start,matchPoint,finishRound,advance,get title(){return banner.hidden?'':title.textContent;},get duration(){return left+queue.length*2.25;}};
}
