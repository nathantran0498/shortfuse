import {agents} from './agents.js?v=port3';
import {avatar} from './avatars.js';
import {money} from './loadout.js?v=armory1';

export const formatDamage=value=>value>0?Math.max(1,Math.round(value)).toLocaleString('vi-VN'):'—';

// Match totals are independent of the round kill counter used for cash rewards.
export function beginRound(p,newMatch) {
  if(newMatch) {
    p.stats={kills:0,deaths:0,assists:0};
    p.combat={damage:0,hits:0,heads:0,plants:0,defuses:0,bonus:0};
  }
  p.roundStartKills=p.stats.kills;
  p.startCash=p.cash;
  p.spent=0;
  p.armorBought=false;
  p.vestReceipt=null;
  p.gunReceipts={};
  // Capture carried weapons before bot shopping, pickups and drops.
  p.startedWithPrimary=!!p.guns[1];
  p.boughtPrimary=false;
  p.kills=0;
}

const multiBonus=[0,0,10,20,35,50];

// Only bullet hits supply a zone. Damage includes armor lost, never overkill.
export function recordHit(victim,attacker,damage=0,bulletZone=null) {
  if(victim.team===attacker.team) {
    if(!victim.hp) victim.contributors.clear();
    return;
  }
  const combat=attacker.combat;
  combat.damage=Math.round((combat.damage+damage)*100)/100;
  if(bulletZone) {
    combat.hits++;
    if(bulletZone==='head') combat.heads++;
  }
  if(victim.hp>0) {
    victim.contributors.add(attacker);
    return;
  }
  const kills=++attacker.stats.kills-attacker.roundStartKills;
  // Upgrade the current tier instead of stacking all lower tiers.
  if(kills<=5) combat.bonus+=multiBonus[kills]-multiBonus[kills-1];
  victim.stats.deaths++;
  for(const ally of victim.contributors) if(ally!==attacker) ally.stats.assists++;
  victim.contributors.clear();
}

export function averageCombatScore(p,rounds) {
  const {kills,assists}=p.stats;
  const {damage,bonus,plants,defuses}=p.combat;
  return (damage+bonus+kills*5+assists*3+(plants+defuses)*10)/rounds;
}

export function rankMatch(roster,rounds) {
  return roster.map(p=>{
    const {hits,heads}=p.combat;
    return {p,acs:averageCombatScore(p,rounds),hs:hits?100*heads/hits:0};
  }).sort((a,b)=>b.acs-a.acs || b.p.stats.kills-a.p.stats.kills ||
    b.p.stats.assists-a.p.stats.assists || a.p.stats.deaths-b.p.stats.deaths);
}

export function visibleCash(viewer,p) {
  return viewer.team===p.team?p.cash:p.startCash;
}

export function createBoard(viewer,roster,tdm=false) {
  const board=document.createElement('div');
  board.id='board';
  board.hidden=true;
  board.classList.toggle('withEconomy',!tdm);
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
        <th scope="col" class="ultColumn">Chiêu cuối</th>
        ${tdm?'':'<th scope="col">'+(team===viewer.team?'Tiền':'Tiền đầu ván')+'</th>'}
      </tr></thead><tbody></tbody>`;
      const rows=new Map();
      for(const p of roster) if(p.team===team) {
        const row=table.tBodies[0].insertRow();
        if(p===viewer) row.className='me';
        const identity=row.insertCell();
        identity.append(avatar(p.hero),p.name+' · '+p.hero);
        for(let i=0;i<(tdm?4:5);i++) row.insertCell();
        rows.set(p,row);
      }
      board.append(table);
      tables.push({team,rows,body:table.tBodies[0],score:table.querySelector('b')});
    }
  }
  function update(scores,rounds=1) {
    if(board.hidden) return;
    if(tables[0]?.team!==viewer.team) build();
    // Use the final scoreboard's unrounded ACS and tie breakers, but keep
    // each team's columns and identity nodes intact while Tab is held.
    const ranked=rankMatch(roster,rounds);
    for(const {team,rows,body,score} of tables) {
      if(score.textContent!==String(scores[team])) score.textContent=scores[team];
      let index=0;
      for(const {p} of ranked) {
        if(p.team!==team) continue;
        const row=rows.get(p);
        if(body.rows[index]!==row) body.insertBefore(row,body.rows[index]);
        index++;
        row.classList.toggle('out',!p.hp);
        const {kills,deaths,assists}=p.stats;
        const cost=agents[p.hero].X.max,points=p.kit.X;
        row.cells[4].className='ultColumn'+(points>=cost?' charged':'');
        [kills,deaths,assists,points+'/'+cost,...(tdm?[]:[money(visibleCash(viewer,p))])].forEach((value,i)=>{
          const cell=row.cells[i+1];
          if(cell.textContent!==String(value)) cell.textContent=value;
        });
      }
    }
  }
  return {
    show(scores,rounds){board.hidden=false;update(scores,rounds);},
    hide(){board.hidden=true;},
    update
  };
}
