// One counter for all campaigns, including isolated offline playtests.
const pad=n=>String(n).padStart(2,'0');
export function campaignCounter(root,{id,name,mark,wave,waves,stages}){
  const el=key=>root.getElementById(key);
  el('stageMark').querySelector('path').setAttribute('d',mark);
  el('stageNumber').textContent='Màn '+pad(id);
  el('currentStageName').textContent=name;
  el('stageTrack').innerHTML=Array.from({length:stages},(_,i)=>'<i class="'+(i+1===id?'current':i+1<id?'reached':'')+'"></i>').join('');
  el('waves').innerHTML='Đợt '+wave+' <span>/ '+waves+'</span>';
}
export function campaignClock(root,time,count,kind){
  const label=(id,v)=>{const el=root.getElementById(id);if(el.textContent!==v)el.textContent=v};
  label('left',String(count));label('enemyLabel',kind);
  label('clock',pad(Math.floor(time/60))+':'+pad(Math.floor(time%60)));
  root.getElementById('clock').classList.toggle('long',time>=6000);
}
