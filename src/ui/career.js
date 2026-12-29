import {mountPortrait} from './cosmetics.js';
import {careerKey,careerFromSave,levelOf,totals,rates,emptyStats} from '../core/career.js';
import {playerStorage} from '../cloud/storage.js';
import {heroes,agents} from '../agents/agents.js';
import {division,seasonNote} from '../modes/pvp/ranked.js';
import {currentRank,recentMatches,maps} from '../core/player-save.js';
import {savedName} from './profile.js';
import {agentIcon} from './avatars.js';
import {rankBadge} from './crests.js';
import {showHistory} from './history.js';

const tabs={history:'Lịch sử đấu',rank:'Lịch sử rank',agents:'Thông thạo đặc vụ'};
const num=n=>n.toLocaleString('vi-VN');
const percent=n=>n==null?'—':n.toLocaleString('vi-VN',{style:'percent',maximumFractionDigits:1});
const label=hero=>agents[hero].label||hero;
const date=new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'});
function mastery(career,order){
  return `<div class="careerCaption">Đặt Bom, Xếp hạng và TDM · Xếp theo số trận</div>
  <div class="masteryList">${order.map(hero=>{
    const s=career.agents[hero]??emptyStats(),r=rates(s);
    return `<article class="masteryRow" style="--tone:${agents[hero].color}">
      <div class="heroName"><img src="${agentIcon(hero)}" alt=""><div><strong>${label(hero)}</strong><small>${agents[hero].role}</small></div></div>
      <div><small>Số trận</small><b>${num(s.games)}</b></div>
      <div><small>Tỉ lệ thắng</small><b>${percent(r.win)}</b></div>
      <div><small>Headshot</small><b>${percent(r.headshot)}</b></div>
      <div title="(Hạ gục + Hỗ trợ) / Số lần bị hạ"><small>KDA</small><b>${r.kda==null?'—':r.kda.toFixed(2)}</b></div>
      <div><small>K / D / A</small><b>${s.kills} / ${s.deaths} / ${s.assists}</b></div>
    </article>`;
  }).join('')}</div>`;
}
function rankHistory(career,rank){
  const seasons={...career.seasons};
  seasons[rank.season]??={...rank,peak:rank.points};
  const rows=Object.keys(seasons).sort((a,b)=>a===rank.season?-1:b===rank.season?1:b.localeCompare(a,undefined,{numeric:true}));
  return `<div class="seasonList">${rows.map(id=>{
    const r=seasons[id],peak=division(r.peak);
    return `<article class="seasonRow">
      <div><small>${id===rank.season?'Đang diễn ra':'Đã kết thúc'}</small><strong>Mùa ${id}</strong></div>
      ${rankBadge(r)}
      <div><small>Hạng cao nhất</small><b>${r.peak==null?'—':peak.label+' · '+peak.rr+' RR'}</b></div>
      <div><small>Số trận</small><b>${num(r.games)}</b></div>
    </article>`;
  }).join('')}</div>
  <h2>Biến động RR</h2>
  ${career.ranked.length?career.ranked.map(r=>`<div class="rankLine">
    <time>${date.format(r.time)}</time><b>${maps[r.map]}</b>
    <div><img src="${agentIcon(r.hero)}" alt="">${label(r.hero)}</div>
    <b class="${r.ours>r.theirs?'victory':'defeat'}">${r.ours} – ${r.theirs}</b>
    ${rankBadge(r)}
  </div>`).join(''):'<p>Hoàn thành trận Xếp hạng đầu tiên để bắt đầu phân hạng.</p>'}`;
}

export function showCareer(root,archive,section,id){
  const rank=currentRank(),data=playerStorage.getItem(careerKey);
  const career=data?JSON.parse(data):careerFromSave({history:recentMatches(),ranked:rank});
  const current=Object.hasOwn(tabs,section)?section:'history';
  const {level,progress,required}=levelOf(career.xp);
  const stats=totals(career),r=rates(stats);
  const order=[...heroes].sort((a,b)=>(career.agents[b]?.games||0)-(career.agents[a]?.games||0));
  const note=seasonNote(rank.season);
  root.innerHTML=`<div class="careerBanner">
    <div class="careerIdentity">
      <div class="playerPortrait">
        <div class="portraitButtons">
          <button class="avatarFrame" aria-haspopup="dialog" aria-label="Chọn khung avatar" title="Chọn khung avatar"></button>
          <button class="avatarDisk" aria-haspopup="dialog" aria-label="Chọn avatar" title="Chọn avatar"></button>
        </div>
        <button type="button" class="pickFrame" aria-haspopup="dialog">Chọn khung</button>
      </div>
      <div class="careerName">
        <div class="eyebrow">Trang cá nhân</div>
        <h1></h1>
        <div class="xpText"><b>Cấp ${num(level)}</b><span>${num(progress)} / ${num(required)} XP</span></div>
        <progress aria-label="Tiến trình cấp độ" value="${progress}" max="${required}"></progress>
      </div>
    </div>
    <div class="careerRank">
      <small>Xếp hạng · Mùa ${rank.season}</small>${rankBadge(rank)}
      ${note?`<span>${note}</span>`:''}
    </div>
    <div class="careerRates">
      <div><small>Trận đấu</small><strong>${num(stats.games)}</strong></div>
      <div><small>Tỉ lệ thắng</small><strong>${percent(r.win)}</strong></div>
      <div title="Tổng phát trúng đầu / Tổng phát trúng địch"><small>Headshot</small><strong>${percent(r.headshot)}</strong></div>
      <span>Đặt Bom, Xếp hạng và TDM</span>
    </div>
  </div>
  <div class="careerTabs" role="navigation" aria-label="Trang cá nhân">
    ${Object.entries(tabs).map(([key,name])=>`<a href="#profile/${key}"${current===key?' aria-current="page"':''}>${name}</a>`).join('')}
  </div>
  ${current==='rank'?rankHistory(career,rank):current==='agents'?mastery(career,order):''}`;
  root.querySelector('h1').textContent=savedName();
  mountPortrait(root,career.look);
  archive.hidden=current!=='history';
  if(!archive.hidden)showHistory(archive,id,true);
  document.title='Shortfuse · Trang cá nhân · '+tabs[current];
}
