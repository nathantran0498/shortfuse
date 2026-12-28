import {openingOptions} from '../../audio/round-voices.js';

// Pass only this squad. No map introduction or opposing agent lines in PvE.
export function teamBanter(squad,random=Math.random){
  const used=new Set();
  let last;
  return ()=>{
    const options=openingOptions(squad.filter(p=>p.hp),0,2,null)
      .filter(({name})=>name.includes('-ally-'));
    if(!options.length)return;
    let next=options.filter(line=>!used.has(line.name));
    if(!next.length){used.clear();next=options;}
    const others=next.filter(line=>line.p!==last);
    if(others.length)next=others;
    const pick=next[Math.floor(random()*next.length)];
    used.add(pick.name);last=pick.p;
    return pick;
  };
}
