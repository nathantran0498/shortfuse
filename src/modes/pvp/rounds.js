import {startKit} from '../../agents/agents.js';
import {settleRound,clearArmor,newAccount} from '../../weapons/loadout.js';

export const roundSeconds=90, buySeconds=30, breakSeconds=5, winTarget=5, switchRound=5, suddenDeathCash=5000;
// Only play the current second if several thresholds passed in a stalled frame.
export function barrierCue(before,after) {
  const second=Math.ceil(after-1e-8);
  if(second<1 || second>3 || before<=second+1e-8) return;
  return second===1?'countdownLast':'countdown';
}

export function roundCall(scores,target=winTarget) {
  if(target===9 && scores.every(n=>n>=8)) return 'overtime';
  if(scores.every(score=>score===target-1)) return 'sudden-death';
  if(scores.includes(target-1)) return 'match-point';
}

// One boundary across every exit, including the narrow paths by the dock rail.
// Indexed like the roster, blue (defenders) first and red (attackers) second.
// Both sites start at z=13 on the long lanes. Leave defenders ~2 m in front.
export const gates=[10.85,-23];

export function roundSide(startTeam,round,ranked,scores){
  const overtime=ranked&&scores.every(n=>n>=8);
  const flipped=round>=(ranked?7:switchRound)&&(!overtime||round%2===0);
  return flipped?1-startTeam:startTeam;
}

export class DefuseMatch {
  constructor(ranked=false) {
    this.ranked=ranked;
    this.switchRound=ranked?7:switchRound;
    this.winTarget=ranked?9:winTarget;
    this.score=[0,0];
    this.round=1;
    this.phase='buy';
    this.seconds=buySeconds;
    this.winner=null;
    this.nextBonus=[0,0];
  }
  // Players retain their squad identity while the HUD indexes scores by side.
  sideFor(startTeam) {
    return roundSide(startTeam,this.round,this.ranked,this.score);
  }
  get buying() {return this.phase==='buy';}
  get call() {return roundCall(this.score,this.winTarget);}
  get suddenDeath() {return this.call==='sudden-death';}
  get overtime() {return this.call==='overtime';}
  startAbilities(p) {
    const pistol=this.round===1 || this.round===this.switchRound;
    startKit(p,pistol || this.overtime,true);
    if(this.overtime || this.suddenDeath) p.kit.X=5;
    else if(this.ranked && pistol) p.kit.X=0;
  }
  advance(dt) {
    if(!this.buying && this.phase!=='break') return;
    this.seconds=Math.max(0,this.seconds-dt);
    if(this.seconds>1e-8) return;
    if(this.buying) {
      this.seconds=0;
      this.phase='live';
    } else {
      this.round++;
      if(this.round===this.switchRound || this.overtime) this.score.reverse();
      this.phase='buy';
      this.seconds=buySeconds;
    }
    return this.phase;
  }
  // Base pay for the next buy, based on the round being played. Ranked
  // keeps the loss streak schedule in settleRound. Resets pay no carryover.
  nextIncome(won) {
    if(this.ranked) return;
    const inHalf=this.round<this.switchRound?this.round:this.round-this.switchRound+1;
    if(inHalf===1) return won?3000:2400;
    return inHalf===2 || inHalf===3?4250:0;
  }
  // Credit all squad members before opening balances and bot purchases.
  startEconomy(roster) {
    for(const p of roster) {
      if((this.round===1 && !this.ranked) || this.round===this.switchRound || this.overtime) {
        const initial=newAccount();
        p.cash=this.overtime?suddenDeathCash:initial.cash;
        p.losses=0;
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
    const finished=this.score[team]>=this.winTarget && (!this.ranked || this.score[team]-this.score[1-team]>=2);
    for(const p of roster) {
      const won=p.team===team;
      const income=finished && !this.ranked?0:this.nextIncome(won);
      const cash=settleRound(p,won?1:-1,income);
      if(p===player) this.reward=cash;
    }
    if(finished) {
      this.winner=team;
      this.phase='over';
    } else {
      // A planted bomb can only result in a defender win by defusal.
      if(this.round+1!==this.switchRound && !this.suddenDeath && !this.overtime && objective?.site) {
        this.nextBonus[1]=300;
        if(team===0) this.nextBonus[0]=300;
      }
      this.phase='break';
      this.seconds=breakSeconds;
    }
  }
}
