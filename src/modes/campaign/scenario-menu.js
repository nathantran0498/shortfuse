import {difficulties,stages} from './scenario-stages.js';
import {campaignRoute,outbreakURL} from './scenario-route.js';

const $=id=>document.getElementById(id);
const waves=stages.reduce((sum,stage)=>sum+stage.waves.length,0);
const summary='Tổ đội 4 người · '+stages.length+' bản đồ · '+waves+' đợt';

const lore=[
  'Ca trực ở bến số 07 kết thúc khi một thùng hàng lạnh bật mở từ bên trong. Đoạn ghi âm cuối cùng chỉ còn tiếng chân đuổi theo đoàn tàu sơ tán.',
  'Chuyến tàu sơ tán về ga với các toa trống. Đội kỹ thuật đã đóng điện đường ray để giữ thứ bám dưới gầm tàu ở lại sân ga.',
  'Trong nhà kính, những luống cây đã đâm rễ xuyên qua sàn thép. Dưới ánh đèn cực tím, người ta mới thấy các bộ rễ đều đập cùng một nhịp.',
  'Sâu dưới nhà kính là nơi mọi rễ cây hội tụ. Mỗi lần The Hive cựa mình, cả bầy ngoài bến cảng lại đồng loạt quay đầu.'
];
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
  if(entry.id>1)$('missionInfo').textContent='Chơi thử '+entry.name+' · Không nhận xu và XP';
  $('levelChoices').innerHTML=difficulties.map((level,i)=>`
    <a class="levelCard" data-level="${level.id}" href="${outbreakURL(requested,level)}">
      <div class="levelArt" aria-hidden="true">
        <img src="assets/textures/outbreak/${level.id}.webp" alt="">
        <i>${'<b></b>'.repeat(i+1)}</i>
      </div>
      <div class="levelCopy">
        <h2>${level.name}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18m-8-8 8 8-8 8"/></svg></h2>
      </div>
    </a>`).join('');
  const route=$('route');
  route.innerHTML=stages.map(st=>`<li><button type="button" aria-controls="stageLore"><span>0${st.id}</span>${st.name}</button></li>`).join('');
  const buttons=route.querySelectorAll('button');
  function describe(index){
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
    $('stageLore').textContent=lore[index];
  }
  buttons.forEach((button,i)=>button.onclick=()=>describe(i));
  describe(entry.id-1);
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
  const {mountGifts}=await import('./gift-account.js');
  mountGifts($('giftLocker'));
  if(route.screen==='difficulty')showDifficulties(route);
  else showCampaigns();
  $('campaignMenu').hidden=false;
}
