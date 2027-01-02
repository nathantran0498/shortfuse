import {createVoiceBank} from '../../audio/voice-bank.js';
import {maps} from '../../core/game-labels.js';
import {radioLabels} from '../../audio/radio-lines.js';
import {voiceLibrary} from '../../audio/ability-voices.js';
import {agents} from '../../agents/agents.js';
import {roundLines} from '../../audio/round-voices.js';

const groups=[
  ['Đặc vụ','lock','Q','C','E','invalid'],
  ['Chiến thuật',...Object.keys(radioLabels)],
  ['Chiêu cuối','ally','enemy','caught-ally','caught-enemy'],
  ['Tình huống','q-first-intercept','c-detect','e-detect','e-first-detect','e-recast'],
  ['Giao tranh','kill','headshot','mirror','c-kill','x-kill','x-nearsighted-kill','ace']
];
const labels={
  ...radioLabels,
  lock:'Khóa đặc vụ',ally:'X · Đồng minh',enemy:'X · Đối phương',invalid:'Đặt sai vị trí',
  'q-first-intercept':'Q · Đánh chặn lần đầu','c-detect':'C · Phát hiện địch','e-detect':'E · Phát hiện địch','e-recast':'E · Tái kích hoạt',
  'e-first-detect':'E · Phát hiện đầu tiên',
  'caught-ally':'X · Bắt trúng · Đồng minh','caught-enemy':'X · Bắt trúng · Đối phương',
  mirror:'Hạ đối thủ cùng đặc vụ',kill:'Hạ địch',headshot:'Headshot',ace:'ACE','c-kill':'Hạ địch bằng C','x-kill':'Hạ địch bằng X',
  'x-nearsighted-kill':'X · Hạ địch bị cận thị'
};

const sections={map:'Mở đầu bản đồ',ally:'Về đồng minh',enemy:'Về đối phương'};
function subject(kind,target) {
  if(kind==='reply')return target;
  if(kind==='map') return maps[target];
  return target.split('-').map(id=>agents[id]?.label||id).join(' hoặc ');
}

// In a single-agent preview, the other speakers are not available in the roster.
export function incomingLines(hero){
  return Object.keys(agents).filter(id=>id!==hero).flatMap(id=>roundLines(id)
    .filter(line=>line.kind!=='map'&&line.target.split('-').includes(hero))
    .map(({key,kind,clips})=>({key:id+'-'+key,kind:'reply',clips,
      target:(agents[id].label||id)+(kind==='ally'?' · Đồng minh':' · Đối phương')})));
}

export function voicePlayer(roster=agents) {
  const $=id=>document.getElementById(id);
  const audio=new Audio(),tracks=[],list=$('lines'),seek=$('seek');
  const bank=createVoiceBank();
  let hero,index=0,selection=0;
  function sync() {
    const active=!audio.paused && !audio.ended;
    $('playLine').textContent=active?'Tạm dừng':audio.ended?'Phát lại':'Phát';
    seek.disabled=!(audio.duration>0);
    seek.value=audio.currentTime/audio.duration||0;
  }
  function select(i) {
    selection++;
    audio.pause();
    index=(i+tracks.length)%tracks.length;
    const item=tracks[index];
    $('now').textContent=item.title;
    $('trackNumber').textContent=String(index+1).padStart(2,'0')+' / '+tracks.length;
    for(const t of tracks) t.button.setAttribute('aria-pressed',String(t===item));
    item.button.scrollIntoView({block:'nearest'});
    seek.disabled=true;seek.value=0;
    sync();
  }
  function play(i) {
    select(i);
    audio.removeAttribute('src');
    start(tracks[index].name);
  }
  async function start(name) {
    const ticket=selection;
    try {
      if(name) {
        const src=await bank.url(name,'?v=gallery1');
        if(ticket!==selection) return;
        audio.src=src;
      }
      await audio.play();
    } catch(error) {
      if(ticket===selection && error.name!=='AbortError') $('now').textContent='Không phát được câu thoại. Hãy thử lại.';
    }
  }
  $('prev').onclick=()=>play(index-1);
  $('next').onclick=()=>play(index+1);
  $('playLine').onclick=()=>{
    if(!audio.paused) audio.pause();
    else if(!audio.src || audio.error || audio.ended) play(index);
    else start();
  };
  seek.oninput=()=>{if(audio.duration) audio.currentTime=audio.duration*seek.valueAsNumber;};
  audio.onplay=audio.onpause=audio.ontimeupdate=audio.ondurationchange=sync;
  audio.onended=()=>{
    if($('playlist').checked && index+1<tracks.length) play(index+1);
    else sync();
  };
  function stop() {
    selection++;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    bank.clear();
  }
  function load(id) {
    if(hero===id) return;
    stop();hero=id;
    $('speaker').textContent=agents[id]?.label||id;
    tracks.length=0;list.replaceChildren();
    const lines=voiceLibrary(id);

    const contextual=Object.entries(sections).map(([kind,heading])=>
      [heading,...lines.filter(line=>line.kind===kind).map(line=>line.key)]);
    if(id==='Warden'){
      const replies=incomingLines(id);
      lines.push(...replies);
      contextual.push(['Đặc vụ khác nói về Warden',...replies.map(r=>r.key)]);
    }
    const library=new Map(lines.map(g=>[g.key,g]));
    for(const [heading,...keys] of [...groups,...contextual]) {
      if(!keys.some(k=>library.has(k))) continue;
      const head=document.createElement('div');
      head.className='section';
      const title=document.createElement('h2');
      title.textContent=heading;head.append(title);list.append(head);
      for(const key of keys) {
        if(!library.has(key)) continue;
        const {clips,kind,target}=library.get(key);
        const row=document.createElement('div'),text=document.createElement('span');
        row.className='line';
        text.textContent=kind?subject(kind,target):labels[key]||key+' · '+roster[id][key].name;
        row.append(text);list.append(row);
        clips.forEach((name,n)=>{
          const button=document.createElement('button'),i=tracks.length;
          const title=(kind?heading+' · ':'')+text.textContent+(clips.length>1?' · '+(n+1):'');
          button.title=title;button.setAttribute('aria-label',title);
          button.textContent=n+1;
          button.onclick=()=>play(i);
          row.append(button);tracks.push({button,name,title});
        });
      }
    }
    select(0);
    list.scrollTop=0;
  }
  return {load,stop};
}
