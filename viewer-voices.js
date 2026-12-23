import {voiceLibrary} from './ability-voices.js?v=gallery1';
import {agents} from './agents.js?v=vitra78';

const groups=[
  ['Đặc vụ','lock','Q','C','E','invalid'],
  ['Chiêu cuối','ally','enemy'],
  ['Tình huống','c-detect','e-detect','e-first-detect','e-recast','x-first-detect','x-destroyed'],
  ['Giao tranh','kill','headshot','c-kill','x-kill','x-nearsighted-kill','ace']
];
const labels={
  lock:'Khóa đặc vụ',ally:'X · Đồng minh',enemy:'X · Đối phương',invalid:'Đặt sai vị trí',
  'c-detect':'C · Phát hiện địch','e-detect':'E · Phát hiện địch','e-recast':'E · Tái kích hoạt',
  'e-first-detect':'E · Phát hiện đầu tiên','x-first-detect':'X · Phát hiện địch','x-destroyed':'X · Bản sao biến mất',
  kill:'Hạ địch',headshot:'Headshot',ace:'ACE','c-kill':'Hạ địch bằng C','x-kill':'Hạ địch bằng X',
  'x-nearsighted-kill':'X · Hạ địch bị cận thị'
};

export function voicePlayer() {
  const $=id=>document.getElementById(id);
  const audio=new Audio(),tracks=[],list=$('lines'),seek=$('seek');
  let hero,index=0;
  function sync() {
    const active=!audio.paused && !audio.ended;
    $('playLine').textContent=active?'Tạm dừng':audio.ended?'Phát lại':'Phát';
    seek.disabled=!(audio.duration>0);
    seek.value=audio.currentTime/audio.duration||0;
  }
  function select(i) {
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
    audio.src='./audio/'+tracks[index].name+'.mp3?v=gallery1';
    start();
  }
  async function start() {
    try {await audio.play();}
    catch(error) {
      if(error.name!=='AbortError') $('now').textContent='Không phát được câu thoại. Hãy thử lại.';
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
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  function load(id) {
    if(hero===id) return;
    stop();hero=id;
    $('speaker').textContent=agents[id].label||id;
    tracks.length=0;list.replaceChildren();
    const library=new Map(voiceLibrary(id).map(g=>[g.key,g.clips]));
    for(const [heading,...keys] of groups) {
      if(!keys.some(k=>library.has(k))) continue;
      const head=document.createElement('div');
      head.className='section';
      const title=document.createElement('h2');
      title.textContent=heading;head.append(title);list.append(head);
      for(const key of keys) {
        const clips=library.get(key);
        if(!clips) continue;
        const row=document.createElement('div'),text=document.createElement('span');
        row.className='line';
        text.textContent=labels[key]||key+' · '+agents[id][key].name;
        row.append(text);list.append(row);
        clips.forEach((name,n)=>{
          const button=document.createElement('button'),i=tracks.length;
          const title=text.textContent+(clips.length>1?' · '+(n+1):'');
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
