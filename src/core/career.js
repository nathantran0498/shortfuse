import {starterLook} from './cosmetics.js';
import {seasonId} from '../modes/pvp/ranked.js';
import {rankMatch} from '../ui/scoreboard.js';

// Lifetime totals are independent of the ten full scoreboards in the archive.
export const careerKey='shortfuse.career';
export const missionXP=25;
export function matchXP(map,ours,theirs,mvp){
  const tdm=map==='port';
  if(ours===theirs)return tdm?125:100;
  if(ours>theirs)return (tdm?200:150)+(mvp?50:0);
  return (tdm?75:50)+(mvp?20:0);
}
export function campaignXP(damage,place,stages=4){
  const base=[500,300,100,50][place-1];
  return Math.max(1,Math.ceil(base*stages/4+damage/200));
}
export function levelOf(xp){
  // n completed levels cost 2000n + 100n(n-1) XP.
  const n=Math.floor((Math.sqrt(361+xp/25)-19)/2);
  return {level:1+n,progress:xp-n*(1900+100*n),required:2000+200*n};
}
export const emptyStats=()=>({games:0,wins:0,draws:0,hits:0,heads:0,kills:0,deaths:0,assists:0});

export function totals(career){
  const result=emptyStats();
  for(const agent of Object.values(career.agents)){
    for(const key of Object.keys(result))result[key]+=agent[key];
  }
  return result;
}
export function rates(stats){
  const {games,wins,heads,hits,kills,assists,deaths}=stats;
  return {
    win:games?wins/games:null,
    headshot:hits?heads/hits:null,
    kda:games?(kills+assists)/Math.max(1,deaths):null
  };
}
function recordSeason(career,{season,points,games}){
  const row=career.seasons[seasonId(season)]??={games:0,points:null,peak:null};
  if(games>=row.games)Object.assign(row,{games,points});
  if(points!=null)row.peak=Math.max(row.peak??0,points);
}
export function recordBoard(career,match){
  const {roster,viewer,scores,ranked,map,time}=match;
  const {hero,team,stats,combat}=roster[viewer];
  const ours=scores[team],theirs=scores[1-team];
  const agent=career.agents[hero]??=emptyStats();
  agent.games++;
  if(ours>theirs)agent.wins++;
  if(ours===theirs)agent.draws++;
  agent.heads+=combat.heads;
  agent.hits+=combat.hits;
  agent.kills+=stats.kills;
  agent.deaths+=stats.deaths;
  agent.assists+=stats.assists;
  const mvp=rankMatch(roster,match.rounds).find(row=>row.p.team===team)?.p===roster[viewer];
  career.xp+=matchXP(map,ours,theirs,mvp);
  if(!ranked)return;
  recordSeason(career,ranked);
  const {season,games,points,delta}=ranked;
  career.ranked.unshift({time,map,hero,ours,theirs,season:seasonId(season),games,points,delta});
  // Keep recent changes compact while retaining all season summaries.
  if(career.ranked.length>50)career.ranked.length=50;
}
export function careerFromSave(save){
  const career={look:starterLook(),xp:0,agents:{},seasons:{},ranked:[]};
  for(const match of [...save.history].reverse())recordBoard(career,match);
  if(save.ranked?.games)recordSeason(career,save.ranked);
  return career;
}
