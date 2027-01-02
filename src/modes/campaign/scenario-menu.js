import {reconnect} from '../../cloud/checkpoints.js';
import {difficulties,stages} from './scenario-stages.js';
import {campaignRoute,outbreakURL,echoStages,echoURL} from './scenario-route.js';

const $=id=>document.getElementById(id);
const waves=stages.reduce((sum,stage)=>sum+stage.waves.length,0);
const summary='Tổ đội 4 người · '+stages.length+' bản đồ · '+waves+' đợt';

const outbreakLore=[
  'Ca trực ở bến số 07 kết thúc khi một thùng hàng lạnh bật mở từ bên trong. Chuyến tàu sơ tán đã rời ga. Ngoài khơi, một chiếc thuyền vẫn chờ đèn dẫn đường để quay vào đón những người còn lại.',
  'Dưới bến thuyền là một nhà ga đã cắt điện. Giữa tiếng rè của loa phóng thanh, một giọng nói vẫn lặp lại số hiệu chuyến tàu cuối cùng đi GREENHOUSE. Thẻ của người trực ca còn nằm trên quầy vé.',
  'Trong nhà kính, những luống cây đã đâm rễ xuyên qua sàn thép. Dưới ánh đèn cực tím, người ta mới thấy các bộ rễ đều đập cùng một nhịp.',
  'Sâu dưới nhà kính là nơi mọi rễ cây hội tụ. Mỗi lần The Hive cựa mình, cả bầy ngoài bến cảng lại đồng loạt quay đầu.'
];
const echoLore=[
  'Bão tuyết đã xóa dấu bánh xe dẫn đến trạm gác HELIOS. Sau lớp cửa thép, một đoàn tàu chở dữ liệu vừa rời ga. Sentinel vẫn chặn lối xuống đường ray.',
  'Tuyến tàu xuyên núi không có trên bản đồ. Trong khoang hàng niêm phong, những màn hình vẫn phát hình ảnh trực tiếp của chính tổ đội đang truy đuổi nó.',
  'Sau những vách kính của MIRAGE là hồ sơ chiến đấu của từng đặc vụ. Gemini Alpha và Beta canh giữ cánh cửa cuối cùng dẫn xuống xưởng in.',
  'Từng hàng Replica mang khuôn mặt quen thuộc thức dậy dưới ánh đỏ. Ở trung tâm NEXUS, The Architect đang chờ những bản gốc.'
];
function showCampaigns(){
  const root=$('campaigns'),slides=[...root.querySelectorAll('[data-campaign]')];
  const tabs=[...root.querySelectorAll('[data-slide]')];
  let index=0,touch;
  function select(next){
    const focused=slides[index]===document.activeElement;
    index=(next+slides.length)%slides.length;
    const id=slides[index].dataset.campaign;
    $('campaignMenu').dataset.current=id;
    slides.forEach((el,i)=>{el.hidden=i!==index;tabs[i].setAttribute('aria-pressed',String(i===index))});
    if(focused)slides[index].focus({preventScroll:true});
    history.replaceState(null,'',location.pathname+location.search+(index?'#'+id:''));
  }
  tabs.forEach((el,i)=>el.onclick=()=>select(i));
  root.querySelectorAll('[data-step]').forEach(el=>el.onclick=()=>select(index+Number(el.dataset.step)));
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();select(index+(e.key==='ArrowRight'?1:-1));
      if(tabs.includes(document.activeElement))tabs[index].focus();
    }
  });
  const rail=root.querySelector('.campaignSlides');
  rail.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
  rail.addEventListener('touchend',e=>{
    if(!touch)return;
    const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
    touch=null;
    if(Math.abs(dx)>Math.max(45,Math.abs(dy)*1.4)){e.preventDefault();select(index-Math.sign(dx))}
  },{passive:false});
  $('outbreakInfo').textContent=summary;
  $('echoInfo').textContent='Tổ đội 4 người · 4 bản đồ · 16 đợt';
  select(location.hash==='#echo'?1:0);
  root.hidden=false;
}
function showDifficulties({entry,requested,campaign='outbreak'}){
  const echo=campaign==='echo',routeStages=echo?echoStages:stages,lore=echo?echoLore:outbreakLore;
  document.title='Shortfuse · '+campaign.toUpperCase()+' · Chọn độ khó';
  $('campaignMenu').dataset.current=campaign;
  $('campaignBack').href=echo?'scenario.html#echo':'scenario.html';
  $('campaignBack').querySelector('span').textContent='Chọn chiến dịch';
  if(echo){
    $('difficulty').querySelector('.brief strong').textContent='Chiến dịch 02 · ECHO';
    $('giftLocker').hidden=true;
  }
  document.body.dataset.stage=entry.id;
  $('missionInfo').textContent=summary;
  if(entry.id>1)$('missionInfo').textContent='Chơi thử '+entry.name+' · Không nhận xu và XP';
  $('levelChoices').innerHTML=difficulties.map((level,i)=>`
    <a class="levelCard" data-level="${level.id}" href="${echo?echoURL(level):outbreakURL(requested,level)}">
      <div class="levelArt" aria-hidden="true">
        <img src="assets/textures/${campaign}/${level.id}.webp" alt="">
        <i>${'<b></b>'.repeat(i+1)}</i>
      </div>
      <div class="levelCopy">
        <h2>${level.name}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18m-8-8 8 8-8 8"/></svg></h2>
      </div>
    </a>`).join('');
  const route=$('route');
  route.innerHTML=routeStages.map(st=>`<li><button type="button" aria-controls="stageLore"><span>0${st.id}</span>${st.name}</button></li>`).join('');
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
    const {deploy}=route.campaign==='echo'?await import('./echo-live.js'):await import('./scenario.js');
    if(reconnect){
      const campaignStages=route.campaign==='echo'?echoStages:stages;
      Object.assign(route,{entry:campaignStages[reconnect.stage-1],checkpoint:reconnect});
    }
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
