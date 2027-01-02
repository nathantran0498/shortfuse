import {roundSide} from '../modes/pvp/rounds.js';
import {maps} from '../core/game-labels.js';
import {abandon,currentCheckpoint,selectCheckpoint} from '../cloud/checkpoints.js';
import {mapArt} from './map-art.js';

const labels={echo:'ECHO',outbreak:'OUTBREAK',defuse:'Đặt bom 5v5',ranked:'Xếp hạng 5v5',tdm:'TDM 3v3'};
const route=c=>['outbreak','echo'].includes(c.mode)?'scenario.html?campaign='+c.mode+'&difficulty='+c.level:
  c.mode==='tdm'?'deathmatch.html':c.mode==='ranked'?'defuse.html?mode=ranked':'defuse.html?map='+c.map;

function show(c,lobby){
  const outbreak=['outbreak','echo'].includes(c.mode),tdm=c.mode==='tdm';
  const dialog=document.createElement('dialog');
  dialog.id='sfReconnect';
  dialog.setAttribute('aria-labelledby','reconnectTitle');
  const art=outbreak?c.mode+'/'+c.level:c.map;
  dialog.style.setProperty('--cover',mapArt(art));
  const team=c.party[0].team;
  const side=tdm||outbreak?team:roundSide(team,c.round,c.mode==='ranked',c.score);
  const score=outbreak?'':c.score[side]+' – '+c.score[1-side];
  const stage=(c.mode==='echo'?['BREACH','TRANSIT','MIRAGE','NEXUS']:['DOCK 07','STATION','GREENHOUSE','HIVEMIND'])[Math.floor(c.wave/4)];
  const line=outbreak?['Thường','Khó','Ác Mộng'][['normal','hard','nightmare'].indexOf(c.level)]+
    ' · '+(c.cleared&&c.wave%4===0?'Chọn thẻ':'Đợt '+(c.wave%4+1)):
    (tdm?'Phase ':'Ván ')+c.round+' · '+score;
  dialog.innerHTML=`<header><span>${labels[c.mode]}</span><strong>${outbreak?stage:maps[c.map]}</strong>
    <b>${line}</b></header><section><h2 id="reconnectTitle">Trận đấu đang dở</h2>
    <p>Bạn có muốn kết nối lại không?</p><small></small><time></time>
    <footer><button value="leave">${lobby?'Để sau':'Về sảnh'}</button>
    <button value="resume" autofocus>Kết nối lại</button></footer>
    <button value="abandon">Bỏ trận này</button></section>`;
  const note=dialog.querySelector('small'),clock=dialog.querySelector('time');
  note.textContent=outbreak&&c.defeated?'Tổ đội đã bị hạ. Kết nối lại để chơi lại màn này hoặc kết thúc và nhận thưởng.':
    outbreak?(c.cleared&&c.wave%4===0?'Tiếp tục chọn thẻ cho màn kế tiếp.':'Trở lại cửa hàng đầu đợt với đội hình và trang bị đã lưu.'):
    tdm?'Hai đội trở lại nhà với điểm số đã lưu.':'Chơi lại từ đầu ván này. Tỉ số các ván đã xong được giữ nguyên.';
  document.body.append(dialog);
  return new Promise(resolve=>{
    const tick=()=>{
      const min=Math.ceil((c.expiresAt-Date.now())/60000);
      if(min<=0){dialog.close('expired');return;}
      clock.textContent='Còn '+(min>=60?Math.floor(min/60)+' giờ ':'')+(min%60?min%60+' phút ':'')+'để kết nối lại';
    };
    dialog.oncancel=e=>{e.preventDefault();dialog.close('leave');};
    dialog.onclick=e=>{
      const value=e.target.closest('button')?.value;
      if(!value)return;
      if(value==='abandon'&&!confirm('Xóa lượt đang dở? Trận này sẽ không tính là hoàn thành.'))return;
      dialog.close(value);
    };
    const timer=setInterval(tick,15000);
    dialog.onclose=()=>{clearInterval(timer);dialog.remove();resolve(dialog.returnValue);};
    dialog.showModal();
    tick();
  });
}

export async function offerReconnect(mode){
  const c=currentCheckpoint();
  const url=new URL(location.href);
  const accepted=sessionStorage.getItem('shortfuse.resume');
  sessionStorage.removeItem('shortfuse.resume');
  if(!c){
    if(accepted&&mode){location.replace('./');return true;}
    return false;
  }
  if(mode==='range'||(mode==='defuse'&&url.hash==='#solo'&&url.searchParams.get('mode')!=='ranked')||(mode==='scenario'&&(!url.searchParams.has('difficulty')||(url.searchParams.get('campaign')!=='echo'&&Number(url.searchParams.get('stage'))>1))))return false;
  const destination=new URL(route(c),location.href);
  if(!mode&&sessionStorage.getItem('shortfuse.defer')===c.id){
    sessionStorage.removeItem('shortfuse.defer');
    return false;
  }
  const answer=accepted===c.id&&url.href===destination.href?'resume':await show(c,!mode);
  if(answer==='abandon'){
    abandon(c.id);
    return false;
  }
  if(answer==='resume'&&currentCheckpoint()?.id===c.id){
    if(url.href===destination.href){selectCheckpoint(c);return false;}
    sessionStorage.setItem('shortfuse.resume',c.id);
    location.replace(destination);
    return true;
  }
  if(mode){sessionStorage.setItem('shortfuse.defer',c.id);location.replace('./#modes');return true;}
  return false;
}
