const bonuses=[25,15,10];
// Party order drives spawns and controls. Sort a copy for both Tab and payout.
export function rankSquad(party){
  return [...party].sort((a,b)=>b.damage-a.damage||b.kills-a.kills||b.saves-a.saves||(a.id??a.slot)-(b.id??b.slot));
}

export function campaignReward(damage,place,stages=4){
  const base=Math.round(damage/100),bonus=Math.round((bonuses[place-1]??0)*stages/4);
  return {place,damage,base,bonus,total:base+bonus};
}
