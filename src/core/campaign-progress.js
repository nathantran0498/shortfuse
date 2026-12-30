import {playerStorage} from '../cloud/storage.js';

export const campaignKey='shortfuse.outbreak';
const modes=['normal','hard','nightmare'];
export function cleanProgress(data){
  const result={};
  for(const key of modes){
    const run=data[key];
    if(!run)continue;
    if(!Number.isInteger(run.wave)||run.wave<1||run.wave>16||
       !Number.isSafeInteger(run.wins)||run.wins<0||(run.wins>0 && run.wave<16))throw Error('Tiến trình không hợp lệ.');
    result[key]={wave:run.wave,wins:run.wins};
  }
  return result;
}
export function progress(){
  const raw=playerStorage.getItem(campaignKey);
  return raw?cleanProgress(JSON.parse(raw)):{};
}
export function advanceProgress(data,level,wave,won=false){
  if(!modes.includes(level)||!Number.isInteger(wave)||wave<1||wave>16)throw Error('Đợt không hợp lệ.');
  const prev=data[level]||{wave:0,wins:0};
  data[level]={wave:Math.max(prev.wave,wave),wins:prev.wins+Number(won)};
  return data;
}
