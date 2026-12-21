import {avatar} from './avatars.js';
import {attackIcon} from './hud.js?v=report2';
import {currentGun} from './loadout.js?v=armory1';
import {formatDamage} from './scoreboard.js?v=menu2';

// Capture identity and lethal weapon before death drops, respawns or side swaps.
export class CombatReport {
  constructor(viewer) {
    this.viewer=viewer;
    this.rows=new Map();
  }
  record(victim,attacker,amount,bulletZone,skill) {
    const incoming=victim===this.viewer;
    if(!incoming && attacker!==this.viewer) return;
    const hundredths=Math.round(amount*100);
    if(hundredths<=0) return;
    const other=incoming?attacker:victim;
    let row=this.rows.get(other);
    if(!row) {
      row={hero:other.hero,name:other.name,self:other===this.viewer,ally:other.team===this.viewer.team,
        received:{head:0,body:0,legs:0},landed:{head:0,body:0,legs:0},
        dealt:0,taken:0,kills:new Map(),killedBy:null};
      this.rows.set(other,row);
    }
    row[incoming?'taken':'dealt']+=hundredths;
    if(bulletZone && !skill) row[incoming?'received':'landed'][bulletZone]++;
    const source=skill || (bulletZone?currentGun(attacker).id:'knife');
    row.lastHit={source,incoming};
    if(!victim.hp) {
      if(incoming) row.killedBy=source;
      else row.kills.set(source,(row.kills.get(source)||0)+1);
    }
    return row;
  }
  sorted() {
    return [...this.rows.values()].sort((a,b)=>Number(!!b.killedBy)-Number(!!a.killedBy) ||
      Number(!!b.kills.size)-Number(!!a.kills.size) || b.dealt+b.taken-a.dealt-a.taken);
  }
}

function label(parent,style,value) {
  const node=document.createElement('span');
  node.className=style;
  node.textContent=value;
  parent.append(node);
  return node;
}

function hitMap(counts,incoming) {
  const map=document.createElement('span');
  map.className='hitMap '+(incoming?'received':'landed');
  map.setAttribute('role','img');
  map.setAttribute('aria-label',(incoming?'Đạn nhận':'Đạn bắn trúng')+
    ` · Đầu ${counts.head}, thân ${counts.body}, chân ${counts.legs}`);
  map.innerHTML=`<svg viewBox="0 0 24 48" aria-hidden="true">
    <path opacity="${counts.head?1:.28}" d="M7 6Q7 1 12 1T17 6L16 11 14 13H10L8 11Z"/>
    <path opacity="${counts.body?1:.28}" d="M9 14.5h6l6 2.5 2.5 12-3.5 1-3-9 .5 9h-11l.5-9-3 9-3.5-1L3 17Z"/>
    <path opacity="${counts.legs?1:.28}" d="M6.5 31.5h11L19 47h-5l-2-12-2 12H5Z"/>
  </svg>`;
  for(const zone of ['head','body','legs']) label(map,counts[zone]?'':'miss',counts[zone]);
  return map;
}

function showAttack(parent,hero,source,incoming,result='') {
  const attack=label(parent,incoming?'fromOther':'fromViewer','');
  const icon=attackIcon(hero,source);
  icon.title=icon.getAttribute('aria-label');
  attack.append(icon);
  if(result) label(attack,'reportOutcome',result);
}

function portrait(hero,name) {
  const icon=avatar(hero);
  icon.alt=icon.title=name+' · '+hero;
  return icon;
}

export function createCombatReport(viewer,hud) {
  const report=new CombatReport(viewer);
  const panel=document.createElement('div');
  panel.id='combatReport';
  panel.hidden=true;
  panel.setAttribute('role','region');
  panel.setAttribute('aria-label','Sát thương của bạn');
  panel.innerHTML=`<div class="reportTitle">Sát thương <span></span></div>
    <div class="reportGrid reportLabels"><span class="taken">Nhận vào</span><span>Vũ khí</span><span class="dealt">Gây ra</span></div>
    <div class="reportRows"></div>`;
  hud.append(panel);
  const rows=panel.querySelector('.reportRows');
  function render() {
    rows.replaceChildren();
    const sorted=report.sorted();
    panel.classList.toggle('compact',sorted.length>5);
    for(const row of sorted) {
      const line=document.createElement('div');
      line.className='reportGrid reportRow';
      line.append(hitMap(row.received,true));
      label(line,'taken',formatDamage(row.taken/100));
      line.append(portrait(viewer.hero,'Bạn'));
      const attacks=label(line,'reportAttacks','');
      for(const [source,count] of row.kills) {
        showAttack(attacks,viewer.hero,source,false,count>1?'KILLED ×'+count:'KILLED');
      }
      if(row.killedBy) {
        line.classList.add('fatal');
        showAttack(attacks,row.hero,row.killedBy,true,row.self?'TỰ HẠ':'KILLED YOU');
      } else if(!row.kills.size) {
        const {source,incoming}=row.lastHit;
        showAttack(attacks,incoming?row.hero:viewer.hero,source,incoming);
      }
      const other=label(line,'reportOther','');
      other.append(portrait(row.hero,row.self?'Bạn':row.name));
      if(row.ally) label(other,'reportAlly',row.self?'Bạn':'Đồng đội');
      label(line,'dealt',formatDamage(row.dealt/100));
      line.append(hitMap(row.landed,false));
      rows.append(line);
    }
    if(!sorted.length) label(rows,'emptyReport','Chưa gây hoặc nhận sát thương');
  }
  return {
    record(...args) {
      if(report.record(...args) && !panel.hidden) render();
    },
    show(round) {
      if(!panel.hidden) return;
      panel.querySelector('.reportTitle span').textContent=round?'Ván '+round:'Lượt sống';
      render();
      panel.hidden=false;
    },
    clear() {
      panel.hidden=true;
      report.rows.clear();
      rows.replaceChildren();
      if(panel.parentNode!==hud) hud.append(panel);
    },
    moveToShop(shop) {
      if(!panel.hidden) shop.append(panel);
    },
    returnToHud() {
      if(panel.parentNode!==hud) hud.append(panel);
    }
  };
}
