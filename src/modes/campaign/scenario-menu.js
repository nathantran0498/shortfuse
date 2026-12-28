import {difficulties,stages} from './scenario-stages.js';
import {campaignRoute,outbreakURL} from './scenario-route.js';

const $=id=>document.getElementById(id);
const waves=stages.reduce((sum,stage)=>sum+stage.waves.length,0);
const summary='Tổ đội 4 người · '+stages.length+' bản đồ · '+waves+' đợt';

function showCampaigns(){
  $('outbreakInfo').textContent=summary;
  $('campaigns').hidden=false;
}
function showDifficulties({entry,requested}){
  document.title='Shortfuse · OUTBREAK · Chọn độ khó';
  $('campaignBack').href='scenario.html';
  $('campaignBack').querySelector('span').textContent='Chọn chiến dịch';
  document.body.dataset.stage=entry.id;
  $('missionInfo').textContent=summary;
  if(entry.id>1)$('missionInfo').textContent='Chơi thử '+entry.name+' · Không nhận xu';
  const art={normal:'walker',hard:'butcher',nightmare:'hive'};
  const percent=value=>value===1?'Chuẩn':(value>1?'+':'−')+Math.round(Math.abs(value-1)*100)+'%';
  $('levelChoices').innerHTML=difficulties.map((level,i)=>`
    <a class="levelCard" data-level="${level.id}" href="${outbreakURL(requested,level)}">
      <div class="levelArt" aria-hidden="true">
        <img src="assets/textures/outbreak/${art[level.id]}.webp" alt="">
        <i>${'<b></b>'.repeat(i+1)}</i>
      </div>
      <div class="levelCopy">
        <h2>${level.name}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18m-8-8 8 8-8 8"/></svg></h2>
        <dl>
          <div><dt>Máu zombie</dt><dd>${percent(level.hp)}</dd></div>
          <div><dt>Sát thương zombie</dt><dd>${percent(level.damage)}</dd></div>
          <div><dt>Tốc độ di chuyển</dt><dd>${percent(level.speed)}</dd></div>
          <div><dt>Thời gian hồi chiêu</dt><dd>${percent(level.interval)}</dd></div>
          <div><dt>Chờ giữa các nhóm</dt><dd>${percent(level.interval)}</dd></div>
        </dl>
      </div>
    </a>`).join('');
  $('route').innerHTML=stages.map(st=>`<li${st===entry?' aria-current="step"':''}><span>0${st.id}</span>${st.name}</li>`).join('');
  $('difficulty').hidden=false;
}

const route=campaignRoute(location.search);
if(route.screen==='draft'){
  try{
    const {deploy}=await import('./scenario.js');
    await deploy(route);
  }catch(error){
    console.error(error);
    $('failure').hidden=false;
    $('failure').querySelector('p').textContent='Không tải được chiến dịch. '+error.message;
    $('failure').querySelector('a').href=location.href;
  }
}else{
  if(route.screen==='difficulty')showDifficulties(route);
  else showCampaigns();
  $('campaignMenu').hidden=false;
}
