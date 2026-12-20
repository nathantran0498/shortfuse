import {money} from './loadout.js?v=armory1';

// Match totals are independent of the round kill counter used for cash rewards.
export function beginRound(p,newMatch) {
  if(newMatch) p.stats={kills:0,deaths:0,assists:0};
  p.startCash=p.cash;
  p.spent=0;
  p.armorBought=false;
  // Capture carried weapons before bot shopping, pickups and drops.
  p.startedWithPrimary=!!p.guns[1];
  p.boughtPrimary=false;
  p.kills=0;
}

export function recordHit(victim,attacker) {
  if(victim.team===attacker.team) return;
  if(victim.hp>0) {
    victim.contributors.add(attacker);
    return;
  }
  attacker.stats.kills++;
  victim.stats.deaths++;
  for(const ally of victim.contributors) if(ally!==attacker) ally.stats.assists++;
  victim.contributors.clear();
}

export function visibleCash(viewer,p) {
  return viewer.team===p.team?p.cash:p.startCash;
}

export function createBoard(viewer,roster,defuse) {
  const board=document.createElement('div');
  board.id='board';
  board.hidden=true;
  document.getElementById('hud').append(board);
  const names=['Xanh','Đỏ'];
  const tables=[];
  function build() {
    board.replaceChildren();
    tables.length=0;
    for(const team of [viewer.team,1-viewer.team]) {
      const table=document.createElement('table');
      table.dataset.team=team;
      table.innerHTML=`<thead><tr>
        <th scope="col"><b></b>Đội ${names[team]}</th>
        <th scope="col">K</th><th scope="col">D</th><th scope="col">A</th>
        <th scope="col">${team===viewer.team?'Tiền':'Tiền đầu ván'}</th>
      </tr></thead><tbody></tbody>`;
      const rows=roster.filter(p=>p.team===team).map(p=>{
        const row=table.tBodies[0].insertRow();
        if(p===viewer) row.className='me';
        row.insertCell();
        for(let i=0;i<4;i++) row.insertCell();
        return {p,row};
      });
      board.append(table);
      tables.push({team,rows,score:table.querySelector('b')});
    }
  }
  function update(scores) {
    if(board.hidden) return;
    if(tables[0]?.team!==viewer.team) build();
    for(const {team,rows,score} of tables) {
      if(score.textContent!==String(scores[team])) score.textContent=scores[team];
      for(const {p,row} of rows) {
        const label=p.name+' · '+p.hero;
        if(row.cells[0].textContent!==label) row.cells[0].textContent=label;
        row.classList.toggle('out',!p.hp);
        const {kills,deaths,assists}=p.stats;
        [kills,deaths,assists,money(visibleCash(viewer,p))].forEach((value,i)=>{
          const cell=row.cells[i+1];
          if(cell.textContent!==String(value)) cell.textContent=value;
        });
      }
    }
  }
  return {
    show(scores){board.hidden=false;update(scores);},
    hide(){board.hidden=true;},
    update
  };
}
