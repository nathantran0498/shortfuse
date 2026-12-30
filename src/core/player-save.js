import {careerEntries} from './career-account.js';
import {recordBoard} from './career.js';
import {campaignKey,cleanProgress,progress} from './campaign-progress.js';
import {playerStorage,commit,uid} from '../cloud/storage.js';
import {optionsKey,cleanOptions,readOptions} from './controls.js';
import {walletKey,readWallet,newWallet,validateWallet} from '../weapons/skin-choice.js';
import {rankMatch} from '../ui/scoreboard.js';
import {cleanName,savedName} from '../ui/profile.js';
import {heroes} from '../agents/agents.js';

import {freshRank,season,seasonId,placements} from '../modes/pvp/ranked.js';
import {maps} from './game-labels.js';
export {maps};

const rankKey='shortfuse.ranked';
const historyKey='shortfuse.history',limit=10;

const pool=Object.keys(maps).filter(key=>key!=='port');
export const blindMap=(random=Math.random)=>pool[Math.floor(random()*pool.length)];

function check(value) {
  if(!value) throw new Error('Dữ liệu save không hợp lệ.');
}
function integer(value,min=0,max=1000000) {
  check(Number.isSafeInteger(value) && value>=min && value<=max);
  return value;
}
function nameOf(value) {
  check(typeof value==='string' && value && cleanName(value)===value);
  return value;
}

function rankSnapshot({season,games,points}) {
  check(typeof season==='string' && /^(?:[12]|\d{4}-Q[1-4])$/.test(season));
  integer(games);
  if(games<placements) check(points===null);
  else integer(points,0,Number.MAX_SAFE_INTEGER);
  return {season:seasonId(season),games,points};
}
function validateRank(profile) {
  return {...rankSnapshot(profile),elo:integer(profile.elo,0,3000)};
}
export function currentRank() {
  try {
    const profile=validateRank(JSON.parse(playerStorage.getItem(rankKey)));
    if(profile.season===season()) return profile;
  } catch {}
  return freshRank();
}

// Keep only the scoreboard data. Live players also hold rigs, AI and circular references.
function playerRow({hero,name,team,stats,combat}) {
  check(heroes.includes(hero));
  const {damage,hits,heads,bonus,plants,defuses}=combat;
  check(Number.isFinite(damage) && damage>=0 && damage<=1e8);
  return {
    hero,name:nameOf(name),team:integer(team,0,1),
    stats:{kills:integer(stats.kills),deaths:integer(stats.deaths),assists:integer(stats.assists)},
    combat:{damage,hits:integer(hits),heads:integer(heads,0,hits),bonus:integer(bonus),
      plants:integer(plants),defuses:integer(defuses)}
  };
}

export function matchRecord({time,map,rounds,scores,viewer,roster,ranked}) {
  check(typeof map==='string' && Object.hasOwn(maps,map));
  const tdm=map==='port',size=tdm?3:5;
  check(Array.isArray(roster) && roster.length===size*2);
  const players=roster.map(playerRow);
  check(players.filter(p=>p.team===0).length===size);
  check(Array.isArray(scores) && scores.length===2);
  if(ranked!==undefined) {
    const snapshot=rankSnapshot(ranked);
    check(!tdm && snapshot.games>0);
    integer(viewer,0,players.length-1);
    const [high,low]=scores.map(n=>integer(n)).sort((a,b)=>b-a);
    check(high===Math.max(9,low+2) && rounds===high+low);
    const delta=ranked.delta;
    if(snapshot.games<=placements) check(delta===null);
    else if(scores[players[viewer].team]===high) integer(delta,1,30);
    else integer(delta,-20,0);
    players.forEach((p,i)=>p.rating=i===viewer?snapshot.points:integer(roster[i].rating,0,3000));
    return {time:integer(time,1,8640000000000000),map,rounds,scores:[...scores],viewer,roster:players,ranked:{...snapshot,delta}};
  }
  return {time:integer(time,1,8640000000000000),map,rounds:integer(rounds,1,tdm?3:9),
    scores:scores.map(n=>integer(n,0,tdm?60:5)),viewer:integer(viewer,0,players.length-1),roster:players};
}
function validateHistory(list) {
  check(Array.isArray(list) && list.length<=limit);
  const matches=list.map(matchRecord);
  check(new Set(matches.map(m=>m.time)).size===matches.length);
  return matches.sort((a,b)=>b.time-a.time);
}
export function recentMatches() {
  return validateHistory(JSON.parse(playerStorage.getItem(historyKey)??'[]'));
}

export function baseCoins(map,ranked,scores,team) {
  if(map==='port' || scores[0]===scores[1]) return 0;
  const won=scores[team]>scores[1-team];
  return ranked?(won?50:20):(won?25:10);
}

export function mvpCoins(viewer,standings,scores) {
  const {team}=viewer;
  if(scores[0]===scores[1] || standings.find(row=>row.p.team===team)?.p!==viewer) return 0;
  return scores[team]>scores[1-team]?25:10;
}

export function matchCoins(match) {
  const me=match.roster[match.viewer],standings=rankMatch(match.roster,match.rounds);
  const {acs}=standings.find(row=>row.p===me);
  const combatCoins=Math.max(1,Math.round(acs*(match.ranked ? .125 : .05)));
  return combatCoins+baseCoins(match.map,match.ranked,match.scores,me.team)+mvpCoins(me,standings,match.scores);
}

// Called once on entry to the final results, never while browsing archived boards.
export function recordMatch(viewer,roster,scores,rounds,map,ranked) {
  const history=recentMatches();
  let time=Date.now();
  while(history.some(m=>m.time===time)) time++;
  const match=matchRecord({time,map,rounds,scores,viewer:roster.indexOf(viewer),roster,ranked});
  history.unshift(match);
  const wallet=readWallet();
  const reward=matchCoins(match);
  wallet.coins+=reward;
  commit([...careerEntries(career=>recordBoard(career,match)),...(ranked?[[rankKey,JSON.stringify(validateRank(ranked))]]:[]),
    [historyKey,JSON.stringify(history.slice(0,limit))],
    [walletKey,JSON.stringify(validateWallet(wallet))]],{type:'match',match,runId:viewer.runId});
  return reward;
}

export function exportSave() {
  const settings={
    volume:Number(playerStorage.getItem('shortfuse.volume')??65),
    mouse:Number(playerStorage.getItem('shortfuse.mouse')??100),
    music:playerStorage.getItem('shortfuse.music')!=='off'
  };
  if(playerStorage.getItem(optionsKey)) settings.controls=readOptions();
  const ranked=currentRank(),outbreak=progress();
  return JSON.stringify({game:'Shortfuse',version:2,...(Object.keys(outbreak).length?{outbreak}:{}),...(ranked.games?{ranked}:{}),wallet:readWallet(),name:nameOf(savedName()),settings,history:recentMatches()});
}
export function parseSave(text) {
  const data=JSON.parse(text);
  check(data?.game==='Shortfuse' && [1,2].includes(data.version));
  const {mouse,volume,music}=data.settings;
  check(typeof music==='boolean' && mouse%5===0);
  return {...(data.outbreak?{outbreak:cleanProgress(data.outbreak)}:{}),...(data.ranked!==undefined?{ranked:validateRank(data.ranked)}:{}),wallet:data.version===1?newWallet():validateWallet(data.wallet),name:nameOf(data.name),history:validateHistory(data.history),
    settings:{mouse:integer(mouse,10,300),volume:integer(volume,0,100),music,
      ...(data.settings.controls?{controls:cleanOptions(data.settings.controls)}:{})}};
}
export function saveEntries({name,history,settings,wallet,ranked,outbreak}) {
  return [
    [rankKey,JSON.stringify(validateRank(ranked??freshRank()))],
    [walletKey,JSON.stringify(validateWallet(wallet))],
    [historyKey,JSON.stringify(history)],['shortfuse.mouse',String(settings.mouse)],
    ['shortfuse.volume',String(settings.volume)],['shortfuse.music',settings.music?'on':'off'],
    ...(settings.controls?[[optionsKey,JSON.stringify(cleanOptions(settings.controls))]]:[]),
    [campaignKey,JSON.stringify(outbreak??{})],['shortfuse.name',name]
  ];
}
export function restoreSave(save) {
  if(uid)throw Error('Không thể thay thế hồ sơ đã kết nối.');
  commit(saveEntries(save));
}
