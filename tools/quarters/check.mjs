import {simulate} from '../arena/match.mjs';
for(let seed=1;seed<=Number(process.argv[2]??2);seed++){
  const m=simulate({map:'quarters',seed});
  const attack=m.stats.reduce((n,s)=>n+s.attackWins,0);
  console.log(JSON.stringify({seed,rounds:m.rounds.length,attack,defense:m.rounds.length-attack,reasons:m.rounds.map(r=>r.reason)}));
}
