import {store,freshGun,clearArmor} from '../../weapons/loadout.js';
import {startKit,agents} from '../../agents/agents.js';

export const stages=[
  {weapons:['usp','p228','deagle','bm93r'],armor:null},
  {weapons:['mp5','m1a','m700'],armor:'light'},
  {weapons:['ak','acr'],armor:'heavy'}
];
export const targetKills=20,transitionSeconds=5;

export class TeamDeathmatch {
  phase=1;
  kills=[0,0];
  total=[0,0];
  seconds=0;
  finished=false;
  get stage(){return stages[this.phase-1];}
  get live(){return !this.finished && !this.seconds;}
  kill(team) {
    if(!this.live) return;
    this.total[team]++;
    if(++this.kills[team]===targetKills) {
      if(this.phase===stages.length) this.finished=true;
      else this.seconds=transitionSeconds;
    }
  }
  advance(dt) {
    if(!this.seconds) return false;
    this.seconds=Math.max(0,this.seconds-dt);
    if(this.seconds>1e-8) return false;
    this.seconds=0;
    this.phase++;
    this.kills.fill(0);
    return true;
  }
  equip(p,id) {
    if(!this.live || !this.stage.weapons.includes(id)) return false;
    const item=freshGun(id);
    item.reserve=Infinity;
    p.guns={[item.slot]:item};
    p.bolt=p.cooldown=0;
    return true;
  }
  spawn(p) {
    const {weapons,armor}=this.stage;
    const points=p.kit?.X??0;
    startKit(p,true,false);
    p.kit.X=points;
    p.kit.refills={Q:[],C:[],E:[]};
    for(const key of ['Q','C','E']) p.kit[key]=agents[p.hero][key].max;
    p.cash=0;
    clearArmor(p);
    if(armor) {p.armorTier=armor;p.armor=store[armor].armor;}
    const last=p.guns[1]?.id??p.guns[2]?.id;
    this.equip(p,weapons.includes(last)?last:weapons[p.slot%weapons.length]);
  }
}
