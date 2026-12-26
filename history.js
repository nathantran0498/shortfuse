import {rankBadge} from './crests.js';
import {formatCoins} from './skin-choice.js';
import {exportSave,parseSave,restoreSave,recentMatches,currentRank,maps} from './player-save.js?v=missions1';
import {savedName} from './profile.js?v=names1';
import {agents} from './agents.js?v=options1';
import {agentIcon} from './avatars.js';
import {rankMatch} from './scoreboard.js?v=port3';
import {createStandings,medal} from './results.js?v=missions1';

const el=id=>document.getElementById(id);
const date=new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'});
const clock=new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const acs=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1});
const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';

export function setupSaves(onRestore) {
  const chooser=el('saveFile'),dialog=el('restore');
  let pending,timer;
  function report(id,message) {
    el(id).textContent=message;
    el(id).hidden=false;
  }
  function download() {
    try {
      const file=new Blob([exportSave()],{type:'application/json'});
      const a=document.createElement('a');
      a.href=URL.createObjectURL(file);
      a.download='Shortfuse-'+savedName().replace(/[^\p{L}\p{N}_-]+/gu,'-')+'.json';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    } catch {
      report(dialog.open?'restoreError':'saveMessage','Không thể tải save. Kiểm tra quyền lưu dữ liệu của trình duyệt.');
      clearTimeout(timer);
      timer=setTimeout(()=>el('saveMessage').hidden=true,5000);
    }
  }
  el('downloadSave').onclick=el('backup').onclick=download;
  el('uploadSave').onclick=()=>chooser.click();
  chooser.onchange=async()=>{
    const file=chooser.files[0];
    if(!file) return;
    chooser.value='';
    el('importError').hidden=el('restoreError').hidden=true;
    if(file.size>256*1024) return report('importError','Tệp quá lớn. Hãy chọn tệp JSON đã tải từ Shortfuse.');
    try {
      pending=parseSave(await file.text());
    } catch {
      report('importError','Không đọc được save. Hãy chọn tệp JSON hợp lệ của Shortfuse.');
      return;
    }
    el('restoreTitle').textContent=pending.name;
    el('restoreInfo').textContent=pending.history.length+' trận đã lưu · '+formatCoins(pending.wallet.coins)+' xu · '+pending.wallet.owned.length+' skin';
    el('replaceNote').hidden=el('backup').hidden=!savedName();
    dialog.showModal();
  };
  el('cancelSave').onclick=()=>dialog.close();
  el('useSave').onclick=()=>{
    try {restoreSave(pending);}
    catch {
      report('restoreError','Không lưu được hồ sơ. Kiểm tra dung lượng và quyền lưu dữ liệu.');
      return;
    }
    dialog.close();
    onRestore(pending.name);
  };
}

export function summarize(match) {
  const {roster,scores,rounds}=match;
  const viewer=roster[match.viewer];
  const ranked=rankMatch(roster,rounds);
  const me=ranked.find(row=>row.p===viewer);
  const mvp=me===ranked.find(row=>row.p.team===viewer.team);
  const ours=scores[viewer.team],theirs=scores[1-viewer.team];
  const outcome=ours>theirs?'win':ours<theirs?'loss':'draw';
  return {match,viewer,ranked,me,mvp,ours,theirs,outcome};
}

function matchCard({match,viewer,me,mvp,ours,theirs,outcome},detail=false) {
  const {map,time}=match,{hero,stats}=viewer;
  const row=document.createElement(detail?'div':'a');
  row.className='matchCardRow '+outcome;
  if(!detail) row.href='#history/'+time;
  row.style.setProperty('--arena','url("models/'+map+'.webp?v=port3")');
  const badge=outcome==='loss'?'MVP đội thua':'MVP';
  row.innerHTML=`
    <div class="matchMap"><small>${match.ranked?'Xếp hạng · '+match.ranked.season:map==='port'?'TDM 3v3':'Đặt Bom 5v5'}</small><b>${maps[map]}</b></div>
    <div class="matchScore"><small>${{win:'Thắng',loss:'Thua',draw:'Hòa'}[outcome]}</small>
      <b>${ours} <i>–</i> ${theirs}</b></div>
    <div class="matchAgent"><img src="${agentIcon(hero)}" alt=""><div><b>${agents[hero].label||hero}</b>
      ${mvp?`<span class="mvpRibbon">${medal}${badge}</span>`:''}</div></div>
    <div class="matchKda"><small>K / D / A</small><b>${stats.kills} <i>/</i> ${stats.deaths} <i>/</i> ${stats.assists}</b></div>
    <div class="matchAcs"><small>ACS</small><b>${acs.format(me.acs)}</b></div>
    ${match.ranked?rankBadge(match.ranked):''}
    <time datetime="${new Date(time).toISOString()}">${date.format(time)}<small>${clock.format(time)}</small></time>
    ${detail?'':arrow}`;
  return row;
}

export function showHistory(root,id) {
  document.title='Shortfuse · Lịch sử đấu';
  let entries;
  try {entries=recentMatches().map(summarize);}
  catch {
    root.innerHTML='<h1>Lịch sử đấu</h1><p>Không đọc được lịch sử trên trình duyệt này.</p>';
    return;
  }
  const entry=entries.find(e=>String(e.match.time)===id);
  if(entry) {
    root.innerHTML=`<a class="returnHistory" href="#history">${arrow} Lịch sử đấu</a>
      <div id="results" data-screen="standings"></div>`;
    const board=root.querySelector('#results');
    board.before(matchCard(entry,true));
    board.append(createStandings(entry.viewer,entry.ranked,entry.match.map!=='port',entry.match.ranked));
    const table=board.querySelector('table');
    const scroller=document.createElement('div');
    scroller.className='scrollScores';
    scroller.tabIndex=0;
    scroller.setAttribute('role','region');
    scroller.setAttribute('aria-label','Bảng điểm cả trận');
    table.before(scroller);
    scroller.insertAdjacentHTML('beforebegin','<small class="scrollHint">↔ Cuộn ngang để xem đủ bảng điểm</small>');
    scroller.append(table);
    document.title=maps[entry.match.map]+' · Bảng điểm · Shortfuse';
    window.scrollTo(0,0);
    root.querySelector('a').focus({preventScroll:true});
    return;
  }
  const wins=entries.filter(e=>e.outcome==='win').length;
  const losses=entries.filter(e=>e.outcome==='loss').length;
  const draws=entries.length-wins-losses;
  root.innerHTML=`<div class="historyHeading">
    <div><div class="eyebrow">10 trận gần nhất</div><h1>Lịch sử đấu</h1></div>
    ${rankBadge(currentRank())}
    ${entries.length?`<div class="totals"><span class="win"><b>${wins}</b> Thắng</span>
      <span class="loss"><b>${losses}</b> Thua</span>${draws?`<span class="draw"><b>${draws}</b> Hòa</span>`:''}
      <span><b>${entries.filter(e=>e.mvp).length}</b> MVP</span></div>`:''}
    </div>`;
  if(!entries.length) {
    root.insertAdjacentHTML('beforeend',`<div class="emptyMatches">
      <h2>Chưa có trận đấu</h2><p>Hoàn thành một trận đấu để xem lại bảng điểm tại đây.</p>
      <a href="#modes">Chơi ngay ${arrow}</a></div>`);
    return;
  }
  for(const entry of entries) root.append(matchCard(entry));
}
