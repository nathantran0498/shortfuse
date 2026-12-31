import {distance} from '../../maps/arena.js';

// One badge per target. Spend the soonest expiring bonus first.
export function cardMark(z,t){
  const focus=z.focusUntil>t&&z.focusShots?z.focusUntil:Infinity;
  const counter=z.counter>t?z.counter:Infinity;
  const crack=z.crack>t?z.crack:Infinity;
  const first=Math.min(focus,counter,crack);
  if(first===Infinity)return z.hinderedUntil>t?'Chậm':'';
  if(first===focus)return '◎ '+z.focusShots+'/5';
  return first===counter?'↯ +12%':'◈ +8%';
}

export function cardBuff(s){
  const {me,perks,time}=s;
  if(!me.hp||s.intermission||s.station?.boarding||s.collapse)return '';
  const items=[];
  if(perks.value(me,'revive'))items.push('Cấp cứu '+Math.ceil(me.perk.buffs.revive.until-time)+'s');
  if(me.perk.link>time)items.push('Sát cánh '+Math.ceil(me.perk.link-time)+'s');
  if(perks.value(me,'cover'))items.push('Hầm trú');
  if(perks.value(me,'support'))items.push('Điểm tựa');
  return items.join(' · ');
}

export function linked(s,p){
  const {me,time}=s;
  return p.hp&&me.hp&&!s.intermission&&distance(p,me)<=5&&(me.perk.link>time||p.perk.link>time);
}

export function rescueHint(s,q){
  const fast=q.revive?q.fastRescue:s.perks.value(s.me,'revive');
  if(!fast)return '';
  const left=Math.ceil(s.me.perk.buffs.revive?.until-s.time);
  return ' <b>✚ 1,25s'+(!q.revive?' · còn '+left+'s':'')+'</b>';
}
