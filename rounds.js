import {settleRound} from './loadout.js?v=armory1';

export const roundSeconds=90, buySeconds=30, breakSeconds=5, winTarget=5, switchRound=5;
export function roundCall(scores) {
  if(scores.every(score=>score===winTarget-1)) return 'sudden-death';
  if(scores.includes(winTarget-1)) return 'match-point';
}

// One boundary across every exit, including the narrow paths by the dock rail.
// Indexed like the roster, blue (defenders) first and red (attackers) second.
export const gates=[24,-23];

export class DefuseMatch {
  constructor() {
    this.score=[0,0];
    this.round=1;
    this.phase='buy';
    this.seconds=buySeconds;
    this.winner=null;
  }
  // Players retain their squad identity while the HUD indexes scores by side.
  sideFor(startTeam) {
    return this.round<switchRound?startTeam:1-startTeam;
  }
  get buying() {return this.phase==='buy';}
  advance(dt) {
    if(!this.buying && this.phase!=='break') return;
    this.seconds=Math.max(0,this.seconds-dt);
    if(this.seconds>1e-8) return;
    if(this.buying) {
      this.seconds=0;
      this.phase='live';
    } else {
      this.round++;
      if(this.round===switchRound) this.score.reverse();
      this.phase='buy';
      this.seconds=buySeconds;
    }
    return this.phase;
  }
  award(team,roster,player) {
    if(this.phase!=='live') return;
    this.score[team]++;
    for(const p of roster) {
      const cash=settleRound(p,p.team===team?1:-1);
      if(p===player) this.reward=cash;
    }
    if(this.score[team]===winTarget) {
      this.winner=team;
      this.phase='over';
    } else {
      this.phase='break';
      this.seconds=breakSeconds;
    }
  }
}
