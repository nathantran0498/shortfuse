import {PerspectiveCamera} from 'three';
import {enterParty} from '../../ui/party.js';
import {chooseRoster} from '../../ui/draft.js';
import {savedName} from '../../ui/profile.js';
import {createWeaponAudio} from '../../audio/weapon-audio.js';
import {createVoiceBank} from '../../audio/voice-bank.js';
import {commit,playerStorage} from '../../cloud/storage.js';
import {saveBoundary,monitorRun,flushRun} from '../../cloud/checkpoints.js';
import {agents} from '../../agents/agents.js';
import {campaignXP} from '../../core/career.js';
import {xpEntries} from '../../core/career-account.js';
import {walletKey,readWallet,validateWallet} from '../../weapons/skin-choice.js';
import {campaignReward,rankSquad} from './campaign-payout.js';
import {kit,guide} from './echo-kit.js';
import {restore} from './echo-campaign.js';
import {difficulties} from './scenario-stages.js';
import {echoPanels} from './echo-panels.js';
import {echoURL,echoStages} from './scenario-route.js';

function description(hero,key){
  const a=agents[hero][key],text=guide[kit[hero]['QCEX'.indexOf(key)]];
  return '<div class="skillCopy"><b>'+a.name+(key==='X'?' · '+a.max+' điểm':'')+'</b><p>'+text+'</p></div>';
}
function session(draft,difficulty,checkpoint){
  const team=draft.picks[0],party=team.map((hero,i)=>({hero,name:draft.names[i]}));
  const id=checkpoint?.id??crypto.randomUUID(),level=difficulty.id;
  const bank=createVoiceBank(),state={runId:id};
  let best=checkpoint?.bestWave??0,started=!!checkpoint,paid=false;
  const run=checkpoint&&restore(JSON.stringify({time:checkpoint.savedAt,run:checkpoint.echo}));
  if(checkpoint&&!run)throw Error('Mốc ECHO không hợp lệ.');
  function save(echo){
    if(paid)return true;
    const wave=4*echo.stage+(echo.resume?.phase??1)-1;
    const events=[],at=Date.now();
    if(!started)events.push({type:'campaignStart',campaign:'echo',runId:id,level,at});
    if(wave>best)events.push({type:'wave',runId:id,level,wave,at});
    const bestWave=Math.max(wave,best);
    saveBoundary(state,{mode:'echo',id,level,stage:echo.stage+1,party,wave,bestWave,echo,
      defeated:!!echo.defeat},events);
    best=bestWave;
    if(!state.monitor){
      monitorRun(id,()=>document.body.dataset.echoState==='live');
      state.monitor=true;
    }
    started=true;
    return true;
  }
  function settle(game,won){
    if(paid)return;
    flushRun(state);
    const place=rankSquad(game.party).indexOf(game.me)+1,damage=game.me.damage;
    const stages=won?4:Math.floor(best/4);
    const wallet=readWallet();
    wallet.coins+=campaignReward(damage,place,stages).total;
    commit([...xpEntries(campaignXP(damage,place,stages)),[walletKey,JSON.stringify(validateWallet(wallet))]],
      {type:won?'campaign':'campaignLoss',runId:id,level,place,damage,wave:best,time:Date.now()});
    paid=true;
  }
  return {...echoPanels(draft),runId:id,team,level:difficulties.findIndex(d=>d.id===difficulty.id),run,save,settle,voice:bank.url,hasVoice:bank.has,
    volume:Number(playerStorage.getItem('shortfuse.volume')??65)/100,
    music:playerStorage.getItem('shortfuse.music')!=='off',
    exit(){bank.clear();location.assign('scenario.html#echo')}};
}

export async function deploy({difficulty,checkpoint}){
  if(!checkpoint)await enterParty({size:4,mode:'echo',title:'ECHO',format:difficulty.name,
    art:'echo/'+difficulty.id,detail:'Chiến dịch · 4 màn',back:echoURL(),backLabel:'Đổi độ khó'});
  const map=echoStages[(checkpoint?.stage??1)-1].name;
  Object.assign(document.body.dataset,{map,mapId:'echo/campaign',level:difficulty.id});
  document.body.dataset.campaign='echo';
  document.title='Shortfuse · ECHO · '+difficulty.name;
  const audio=createWeaponAudio(null,new PerspectiveCamera());
  const pick=chooseRoster(savedName(),false,false,audio,{size:4,description,
    mode:'ECHO · '+difficulty.name+' · '+map,back:echoURL()},checkpoint);
  const nav=document.querySelector('#draft .pickMap');
  if(nav)nav.innerHTML='<b>'+map+' · '+difficulty.name+'</b><span>Hoàn thành chiến dịch để nhận xu và XP</span>';
  const draft=await pick;
  audio.dispose();
  try{
    draft.progress(3,'Đang tập hợp tổ đội…');
    const {launch}=await import('./echo/runtime.js');
    const host=session(draft,difficulty,checkpoint);
    await launch(host);
  }catch(err){draft.close();throw err}
}
