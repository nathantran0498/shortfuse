import {settleRound,clearArmor,newAccount} from './loadout.js?v=shop2';

export const roundSeconds=90, buySeconds=30, breakSeconds=5, winTarget=5, switchRound=5, suddenDeathCash=5000;
// Only play the current second if several thresholds passed in a stalled frame.
export function barrierCue(before,after) {
  const second=Math.ceil(after-1e-8);
  if(second<1 || second>3 || before<=second+1e-8) return;
  return second===1?'countdownLast':'countdown';
}

export function roundCall(scores) {
  if(scores.every(score=>score===winTarget-1)) return 'sudden-death';
  if(scores.includes(winTarget-1)) return 'match-point';
}

// One boundary across every exit, including the narrow paths by the dock rail.
// Indexed like the roster, blue (defenders) first and red (attackers) second.
// Both sites start at z=13 on the long lanes. Leave defenders ~2 m in front.
export const gates=[10.85,-23];

export class DefuseMatch {
  constructor() {
    this.score=[0,0];
    this.round=1;
    this.phase='buy';
    this.seconds=buySeconds;
    this.winner=null;
    this.nextBonus=[0,0];
  }
  // Players retain their squad identity while the HUD indexes scores by side.
  sideFor(startTeam) {
    return this.round<switchRound?startTeam:1-startTeam;
  }
  get buying() {return this.phase==='buy';}
  get suddenDeath() {return roundCall(this.score)==='sudden-death';}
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
  // Credit all squad members before opening balances and bot purchases.
  startEconomy(roster) {
    for(const p of roster) {
      if(this.round===switchRound) {
        const initial=newAccount();
        p.cash=initial.cash;
        p.guns=initial.guns;
        clearArmor(p);
      } else if(this.suddenDeath) p.cash=suddenDeathCash;
      else p.cash+=this.nextBonus[p.team];
    }
    this.nextBonus.fill(0);
  }
  award(team,roster,player,objective) {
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
      // A planted bomb can only result in a defender win by defusal.
      if(this.round+1!==switchRound && !this.suddenDeath && objective?.site) {
        this.nextBonus[1]=300;
        if(team===0) this.nextBonus[0]=300;
      }
      this.phase='break';
      this.seconds=breakSeconds;
    }
  }
}
