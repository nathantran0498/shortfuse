import {matchXP,missionXP} from '../core/career.js';
import {mapArt} from './map-art.js';
import {crest,rankBadge} from './crests.js';
import {settleRank} from '../modes/pvp/ranked.js';
import {recordMatch,baseCoins,mvpCoins} from '../core/player-save.js';
import {missions,missionReward} from '../core/missions.js';
import {rankMatch,formatDamage} from './scoreboard.js';
import {agentCard,avatar} from './avatars.js';
import {agents} from '../agents/agents.js';

const number=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1});
const fmt=n=>number.format(n);
const accuracy=row=>row.p.combat.hits?fmt(row.hs)+'%':'—';
const arrow='<svg viewBox="0 0 32 20" aria-hidden="true"><path d="M0 10H29M20 1L29 10L20 19" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>';
export const medal=`<svg viewBox="0 0 64 56" aria-hidden="true" fill="currentColor">
  <path d="M0 10L15 14L25 32L9 25ZM64 10L49 14L39 32L55 25ZM32 0L46 14L32 39L18 14ZM11 32L32 45L53 32L49 43L32 55L15 43Z"/></svg>`;

export function createStandings(viewer,ranked,bomb,standing) {
  const board=document.createElement('div');
  board.className='standings';
  board.innerHTML=`
      <div class="boardHead"><h2>Bảng điểm</h2><span>Đội bạn</span><span>Đối thủ</span></div>
      <table aria-label="Xếp hạng cả trận">
        <thead><tr><th>#</th><th>Người chơi</th><th aria-sort="descending">ACS ↓</th>
          <th>Hạ</th><th>Chết</th><th>Hỗ trợ</th><th title="Số viên trúng đầu chia cho số viên trúng địch">HS%</th>
          <th>Sát thương</th>${bomb?'<th>Đặt</th><th>Gỡ</th>':''}</tr></thead>
        <tbody></tbody>
      </table>`;
  if(standing) board.querySelector('h2').insertAdjacentHTML('afterend',rankBadge(standing));
  const body=board.querySelector('tbody');
  const mvp=ranked.find(row=>row.p.team===viewer.team);
  const bestEnemy=ranked.find(row=>row.p.team!==viewer.team);
  ranked.forEach((row,index)=>{
    const {p,acs}=row,{kills,deaths,assists}=p.stats;
    const tr=body.insertRow();
    tr.style.setProperty('--order',index);
    tr.className=p.team===viewer.team?'friendly':'opponent';
    if(p===viewer) tr.classList.add('you');
    tr.insertCell().textContent=index+1;
    const identity=tr.insertCell(),name=document.createElement('b');
    name.textContent=p.name;
    if(standing) identity.innerHTML=crest(p.rating);
    identity.append(avatar(p.hero),name);
    if(p===viewer) identity.insertAdjacentHTML('beforeend','<em>Bạn</em>');
    if(row===mvp || row===bestEnemy) identity.insertAdjacentHTML('beforeend','<span title="MVP đội">'+medal+'</span>');
    const data=[fmt(acs),kills,deaths,assists,accuracy(row),formatDamage(p.combat.damage)];
    if(bomb) data.push(p.combat.plants,p.combat.defuses);
    for(const value of data) tr.insertCell().textContent=value;
    tr.cells[6].title=p.combat.heads+' viên trúng đầu / '+p.combat.hits+' viên trúng địch';
  });
  return board;
}

export function showResults(viewer,roster,scores,rounds,play,audio,profile,completed=[]) {
  const {mode,map,temple,bank}=document.body.dataset;
  const bomb=mode==='defuse';
  const mapId=document.body.dataset.lab!==undefined?'lab':bank!==undefined?'bank':temple!==undefined?'temple':bomb?'quay':'port';
  const ranked=rankMatch(roster,rounds);
  const team=ranked.filter(row=>row.p.team===viewer.team);
  const standing=profile && settleRank(profile,viewer,roster,scores,team.find(row=>row.p===viewer).acs);
  if(standing) viewer.rating=standing.points;
  const mvp=team[0],p=mvp.p;
  const ours=scores[viewer.team],theirs=scores[1-viewer.team];
  const outcome=ours===theirs?'draw':ours>theirs?'victory':'defeat';
  const root=document.createElement('main');
  root.id='results';
  root.className=outcome;
  root.style.setProperty('--map',mapArt(mapId));
  root.style.setProperty('--hero',agents[p.hero].color);
  root.innerHTML=`
    <div class="resultMap"></div>
    <div class="resultTop"><img src="shortfuse.png" alt="Shortfuse">
      <div class="finalScore"><b>${outcome}</b> ${ours} <i>/</i> ${theirs}</div>
      <div>${standing?'Xếp hạng 5v5':bomb?'Đặt Bom 5v5':'TDM 3v3'} <i>/</i> <span></span></div>
    </div>
    <div class="reveal">
      <div class="ribbon"><strong>${outcome}</strong></div>
      <div class="duel"><span>Đội bạn</span><b>${ours}</b><i>/</i><b>${theirs}</b><span>Đối thủ</span></div>
    </div>
    <div class="spotlight" hidden>
      <div class="artFrame"><img src="${agentCard(p.hero)}" alt="${agents[p.hero].label||p.hero}"></div>
      <div class="honors">
        <div class="award">${medal} MVP đội bạn</div>
        <h2></h2>
        <div class="specialist">${agents[p.hero].label||p.hero} <i>/</i> ${agents[p.hero].role}</div>
        <div class="summary">
          <div>ACS<b>${fmt(mvp.acs)}</b></div>
          <div>K / D / A<b>${p.stats.kills} / ${p.stats.deaths} / ${p.stats.assists}</b></div>
          <div>HS%<b>${accuracy(mvp)}</b></div>
          <div>Sát thương<b>${formatDamage(p.combat.damage)}</b></div>
        </div>
        <div class="squad"></div>
      </div>
    </div>
    <div class="resultFoot"><a href="./#modes">← &nbsp; Về sảnh</a>
      <div class="rules" hidden><b>ACS</b> = Tổng điểm ÷ ${rounds} ${bomb?'ván':'phase'} · 1 điểm mỗi sát thương · Hạ +5 · Hỗ trợ +3${bomb?' · Đặt hoặc gỡ +10':''}
        <br>Hạ 2 / 3 / 4 / 5 địch trong một ${bomb?'ván':'phase'} được thưởng 10 / 20 / 35 / 50 điểm theo mốc cao nhất.</div>
      <button type="button"></button>
    </div>`;
  const el=s=>root.querySelector(s);
  el('.resultTop span').textContent=map;
  el('.honors h2').textContent=p.name;
  el('.honors h2').style.setProperty('--letters',Math.max(7,Array.from(p.name).length));
  for(const row of team) {
    const img=avatar(row.p.hero);
    img.title=row.p.name+' · '+(agents[row.p.hero].label||row.p.hero);
    el('.squad').append(img);
  }
  const standings=createStandings(viewer,ranked,bomb,standing);
  standings.hidden=true;
  root.append(standings);
  try {
    const earned=recordMatch(viewer,roster,scores,rounds,mapId,standing);
    const reward=document.createElement('span');
    reward.className='coinReward';
    const base=baseCoins(mapId,standing,scores,viewer.team);
    const bonus=mvpCoins(viewer,ranked,scores);
    const total=earned+completed.length*missionReward;
    const lines=[[(standing?'12,5':'5')+'% ACS',earned-base-bonus]];
    if(base) lines.push([ours>theirs?'Thắng trận':'Thua trận',base]);
    if(bonus) lines.push([ours>theirs?'MVP đội thắng':'MVP đội thua',bonus]);
    for(const id of completed) lines.push([missions[id].label,missionReward]);
    const xp=matchXP(mapId,ours,theirs,p===viewer)+completed.length*missionXP;
    reward.tabIndex=0;
    reward.innerHTML=`<img src="coin.svg" alt="">+${total.toLocaleString('vi-VN')} xu <b class="xpReward">+${xp} XP</b>
      <span class="coinDetail">${lines.map(([label,n])=>`<span>${label}<b>+${n}</b></span>`).join('')}</span>`;
    el('.resultTop img').after(reward);
  } catch {
    const note=document.createElement('div');
    note.textContent='Không thể lưu trận, tiến độ và xu thưởng trên trình duyệt này.';
    el('.rules').prepend(note);
  }
  const button=el('button');
  function action(label,fn) {
    button.innerHTML=label+arrow;
    button.onclick=fn;
  }
  let cue;
  function sound(id) {
    cue?.pause();
    cue=audio.announce('results-'+id);
  }
  function board() {
    root.dataset.screen='standings';
    el('.spotlight').hidden=true;
    el('.standings').hidden=el('.rules').hidden=false;
    action('Chơi tiếp',play);
    sound('standings');
  }
  function spotlight() {
    clearTimeout(timer);
    root.dataset.screen='mvp';
    el('.reveal').hidden=true;
    el('.spotlight').hidden=false;
    action('Next',board);
    sound('mvp');
  }
  root.dataset.screen='outcome';
  document.body.append(root);
  action('Bỏ qua',spotlight);
  sound(outcome);
  const timer=setTimeout(spotlight,3100);
}
