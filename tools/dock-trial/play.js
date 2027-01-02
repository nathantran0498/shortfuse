import {deploy} from '../../src/modes/campaign/scenario.js';
import {fuelTimeText} from '../../src/modes/campaign/dock-layout.js';
import {stages,difficulties,findDifficulty} from '../../src/modes/campaign/scenario-stages.js';

// file:// disallows fetch of local GLBs and weather samples. Local script
// tags carry just the selected assets, so no server or browser flags are needed.
const fetchResource=window.fetch.bind(window);
window.fetch=async(input,options)=>{
  const url=new URL(input.url??input,location.href);
  if(!/\/assets\/(models\/.*\.glb|sounds\/(?:br\w+|outbreak-\w+)\.mp3)$/.test(url.pathname))return fetchResource(input,options);
  const tag=document.createElement('script');
  tag.src=url.href.split('?')[0]+'.js';
  try{
    const base64=await new Promise((resolve,reject)=>{
      tag.unpack=resolve;
      tag.onerror=()=>reject(Error('Thiếu tệp '+url.pathname.split('/').pop()));
      document.head.append(tag);
    });
    const data=Uint8Array.fromBase64?Uint8Array.fromBase64(base64):Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream);
  }finally{tag.remove();}
};
const $=id=>document.getElementById(id);
const entry=stages[TRIAL_STAGE-1];
const difficulty=findDifficulty(new URLSearchParams(location.search).get('difficulty'));
document.body.inert=false;
document.addEventListener('click',event=>{
  if(event.target.closest('a[href="./#modes"]')){event.preventDefault();location.href='index.html';}
});
if(difficulty){
  deploy({entry,difficulty,singleStage:true}).then(game=>{
    const wave=Number(new URLSearchParams(location.search).get('wave'));
    if(game&&Number.isInteger(wave)&&wave>=2&&wave<=4){
      game.wave=game.cleared=wave-1;
      $('cardRoute').textContent=game.me.hero+' · '+entry.name+' · '+entry.waves[game.wave].name;
    }
  });
}else{
  document.title='Shortfuse · '+entry.name+' · Chơi thử';
  document.body.dataset.stage=entry.id;
  $('campaignMenu').hidden=$('difficulty').hidden=false;
  $('missionInfo').textContent='1 người chơi + 3 bot　/　Không nhận xu và XP';
  $('levelChoices').innerHTML=difficulties.map((level,i)=>`
    <a class="levelCard" data-level="${level.id}" href="index.html?difficulty=${level.id}">
      <div class="levelArt" aria-hidden="true"><img src="assets/textures/outbreak/${level.id}.webp" alt="">
      <i>${'<b></b>'.repeat(i+1)}</i></div>
      <div class="levelCopy"><h2>${level.name}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18m-8-8 8 8-8 8"/></svg></h2></div>
    </a>`).join('');
  const tips=entry.id===4?[
    'Chọn hai trong ba cửa để khóa. Giữ F 2,5 giây ở bảng điện hoặc bấm G để giao cho bot. Viện binh của The Hive chỉ đến từ cửa còn lại.',
    'Khi Butcher nhắm bạn, đến dấu chân xanh để dây nằm giữa hai bên. Né theo mũi tên khi quạt đỏ hiện ra. Nếu Butcher gục, đi qua đao để nhặt và giữ F 3 giây bên từng dây.',
    'Bước lên máy UV A và B luân phiên. Trong 6 giây, bắn hai khóa đỏ ở trụ cùng phía và săn Stalker Alpha. Khóa đã vỡ được giữ nguyên.',
    'Đứng ở dấu chân xanh giữa The Hive và trụ tím. Khi vệt đỏ hiện ra, né ngang rồi bắn lõi ngực. Ngắt gọi đàn bằng sát thương vào lõi, nhảy tránh dậm đất và rời dải tổ ong. Hạ boss để xem phim kết.'
  ]:entry.id===3?[
    'Đi theo mũi tên tím, bước lên máy UV A trong 0,85 giây. Stalker và Alpha vô định hình, miễn sát thương cho tới khi UV bật. Mỗi xung kéo dài 6 giây. Máy A và B hoạt động luân phiên.',
    'Bật UV và bắn vào ba lõi vàng khi hoa mở cánh. Lõi vẫn giữ phần sát thương đã nhận khi xung UV tắt.',
    'Chia nhau theo vòng sáng xanh và cam. Hai tia phải kết nối cùng lúc để tiến về phía thang. UV tăng tốc dẫn sáng.',
    'Né vệt tím, bật UV để tập trung hạ Alpha. Chạy qua lõi để nhặt rồi mang đến thang nâng. Dọn sạch nhà kính và tập hợp tất cả người còn sống trên thang để xem cảnh mở cổng HIVEMIND.'
  ]:entry.id===2?[
    'Lấy thẻ điều độ tại quầy vé phía Tây rồi quét thẻ ở quầy phía Đông. Giữ F để thao tác.',
    'Đóng hai cầu dao trong các trạm A và B. Mỗi bên cần 6 giây, có thể nhả F rồi tiếp tục. Bot sẽ hỗ trợ ở cánh đối diện. Chú ý ray điện.',
    'Khởi động drone rồi giữ ít nhất một người trong vòng 4 m. Dọn sạch zombie áp sát để drone chuyển pin tới trạm phía Bắc.',
    'Gọi chuyến tàu đi GREENHOUSE. Trụ qua đợt tấn công của Butcher, dọn sạch sân ga rồi đi lên bậc vàng ở cửa giữa. Tàu chỉ chạy khi tất cả người còn sống đã vào toa.'
  ]:[
    'Tìm phòng điều hành, giữ F tại bộ đàm để gửi tín hiệu cầu cứu. Dọn sạch bầy zombie trước khi vào đợt tiếp theo.',
    'Mang một can về đúng bình. Giữ F trong '+fuelTimeText+' để nạp đầy, nhả F để chiến đấu. Đồng đội sẽ lo can còn lại. Khi cả hai bình đầy, nhả rồi giữ F thêm 4 giây ở máy phát. Zombie vẫn tràn vào đến khi máy chạy.',
    'Tháo hai chốt, khởi động cần cẩu và giữ tủ điều khiển hoạt động trong 25 giây. Đồng đội có thể giúp sửa tủ.',
    'Giữ đèn sáng 60 giây. Đèn hỏng sẽ tạm dừng đồng hồ và các nhóm zombie mới. Sửa đèn để tiếp tục, dọn sạch bến rồi giữ F một giây ở cuối cầu tàu để cả đội rút lên thuyền.'
  ];
  $('route').setAttribute('aria-label','Mục tiêu từng đợt');
  $('route').innerHTML=entry.waves.map((w,i)=>`<li><button aria-controls="stageLore"><span>0${i+1}</span>${w.name}</button></li>`).join('');
  const buttons=$('route').querySelectorAll('button');
  buttons.forEach((button,i)=>button.onclick=()=>{
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    $('stageLore').textContent=tips[i];
    if(entry.id===1||entry.id>=3){
      link.href='index.html?difficulty=normal&wave='+(i+1);
      link.textContent=(i?'Thử riêng đợt '+(i+1):'Bắt đầu')+' · Thường →';
    }
  });
  const link=document.createElement('a');
  link.className='express';link.href='index.html?difficulty=normal&wave=4';
  link.textContent='Thử riêng đợt 4 · Thường →';
  $('missionInfo').replaceChildren(link);
  buttons[0].click();
}
