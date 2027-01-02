import {lifetime,validId,validCheckpoint} from '../src/core/checkpoint.js';
import {maps} from '../src/core/game-labels.js';
import {hiveSkins,issueGift,selectGiftSkin,hasGift,giftLevels} from '../src/core/outbreak-gifts.js';
import {draw,drawDue,rememberRun,delayedResult} from './outbreak.js';
import {starterLook,equipCosmetic,refreshLook} from '../src/core/cosmetics.js';
import {unlockAgent,ownsAgent} from '../src/core/agent-access.js';
import {careerFromSave,recordBoard,campaignXP,missionXP} from '../src/core/career.js';
import {parseSave,matchRecord,matchCoins} from '../src/core/player-save.js';
import {advanceMission,missions,newMissions} from '../src/core/missions.js';
import {advanceProgress} from '../src/core/campaign-progress.js';
import {finishes,newWallet,equipSkin,springActive,gildedSpring,purchaseSkin,applyBundle,clearBundleGifts} from '../src/weapons/skin-choice.js';
import {season,seasonId,freshRank,settleRank} from '../src/modes/pvp/ranked.js';
import {campaignReward} from '../src/modes/campaign/scenario-rewards.js';
import {averageCombatScore} from '../src/ui/scoreboard.js';

function check(ok){if(!ok)throw Error('invalid');}
function validated(data){
  return {game:'Shortfuse',version:2,...parseSave(JSON.stringify(data))};
}
export function createPlayer({name,guest},allowImport){
  check(!guest||allowImport);
  const save=validated(guest||{
    game:'Shortfuse',version:2,name,wallet:newWallet(),history:[],
    settings:{mouse:100,volume:65,music:true}
  });
  save.wallet.missions??=newMissions();
  return {save,run:null,career:careerFromSave(save)};
}
function preferences(save,values){
  for(const [key,value] of Object.entries(values)){
    check(typeof value==='string');
    switch(key){
      case 'shortfuse.name':save.name=value;break;
      case 'shortfuse.music':check(['on','off'].includes(value));save.settings.music=value==='on';break;
      case 'shortfuse.volume':save.settings.volume=Number(value);break;
      case 'shortfuse.mouse':save.settings.mouse=Number(value);break;
      case 'shortfuse.controls':save.settings.controls=JSON.parse(value);break;
      default:throw Error('invalid setting');
    }
  }
}
function settle(save,raw){
  const board=matchRecord(raw);
  const {rounds,scores,roster,viewer,time}=board;
  check(time>(save.history[0]?.time??0) && time<=Date.now()+86400000);
  if(board.map==='port')check(rounds===3 && Math.max(...scores)>=20 && scores[0]+scores[1]>=60);
  else if(!board.ranked)check(Math.max(...scores)===5 && scores[0]+scores[1]===rounds);
  const me=roster[viewer],acs=averageCombatScore(me,rounds);
  check(acs>=0 && acs<=(board.map==='port'?10000:4000));
  if(board.ranked){
    const last=seasonId(save.ranked?.season)===season()?{...save.ranked,season:season()}:freshRank();
    const next=settleRank(last,me,roster,scores,acs);
    save.ranked=next;
    me.rating=next.points;
    board.ranked=next;
  }
  save.history=[board,...save.history].slice(0,10);
  save.wallet.coins+=matchCoins(board);
  return board;
}
// A complete save is accepted only when enrolling a new account. Subsequent
// writes replay actions against the authoritative previous balance and rank.
export function applyCommands(state,commands){
  check(Array.isArray(commands)&&commands.length>0&&commands.length<=128);
  const {save}=state,{wallet}=save;
  const career=state.career??=careerFromSave(save);
  refreshLook(career.look??=starterLook());
  const now=Date.now();
  if(state.run?.expiresAt<=now){
    rememberRun(state);
    state.run=null;
  }
  drawDue(state,now);
  for(const cmd of commands){
    const {type,id,level}=cmd;
    // A queued boundary or payout may arrive after expiry. Never apply it to
    // a different run, or poison unrelated changes in the same retry packet.
    let run=state.run;
    if(cmd.runId && ['wave','match','abandon','campaign','campaignLoss'].includes(type) && cmd.runId!==run?.id){
      if(type==='abandon'&&state.finish?.id===cmd.runId)delete state.finish;
      if(!delayedResult(state,cmd,now))continue;
      run=state.finish;
    }
    switch(type){
      case 'unlockAgent':unlockAgent(career,wallet,id);break;
      case 'openGift':{
        // A manual choice may have been in flight when the timer won.
        if(giftLevels.includes(level)&&Number.isSafeInteger(cmd.ticket)&&cmd.ticket>0&&
           cmd.ticket<=career.gifts?.autoOpened?.[level])break;
        draw(state,cmd,now);
        break;
      }
      case 'giftEquip':{
        const item=hiveSkins.find(s=>s.id===id);
        check(item && typeof cmd.active==='boolean' && career.gifts?.skins?.[id]!==undefined);
        // A queued equip can arrive after a lease ended. Let other saves through.
        if(!hasGift(career.gifts.skins[id]))break;
        selectGiftSkin(career,item,cmd.active);
        equipSkin(wallet,item,false);
        break;
      }
      case 'cosmetic':
        if(id==='outbreak' && career.look.expires?.[cmd.kind] && !hasGift(career.look.expires[cmd.kind]))break;
        equipCosmetic(career.look??=starterLook(),cmd.kind,id);
        break;
      case 'prefs':preferences(save,cmd.prefs);break;
      case 'buyBundle':
        check(id===gildedSpring.id);
        // An offline tab may submit its queue after the offer ends. Leave the
        // wallet alone and let unrelated match results through in the same batch.
        if(!springActive(now))break;
        check(applyBundle(wallet,id,now));
        clearBundleGifts(career);
        break;
      case 'buy':
      case 'equip':{
        const item=finishes.find(item=>item.id===id);
        check(item && typeof cmd.active==='boolean');
        if(type==='buy'){
          if(cmd.offer===gildedSpring.id && !springActive(now))break;
          check(cmd.active && purchaseSkin(wallet,item,now));
        }
        check(!cmd.active||wallet.owned.includes(id));
        equipSkin(wallet,item,cmd.active);
        if(career.gifts?.equipped)delete career.gifts.equipped[item.weapon];
        break;
      }
      case 'initMissions':wallet.missions??=newMissions();break;
      case 'mission':{
        check(typeof id==='string' && Object.hasOwn(missions,id) && Number.isInteger(cmd.amount) &&
          cmd.amount>=1 && cmd.amount<=(id==='spend'?20000:1) && Number.isFinite(cmd.roll) && cmd.roll>=0 && cmd.roll<1);
        const reward=advanceMission(wallet.missions,id,cmd.amount,()=>cmd.roll);
        wallet.coins+=reward;
        if(reward)career.xp+=missionXP;
        break;
      }
      case 'abandon':
        check(validId(cmd.runId));
        state.run=null;
        delete state.finish;
        break;
      case 'checkpoint':{
        const c=cmd.checkpoint,run=state.run;
        check(validCheckpoint(c));
        if(c.id!==run?.id||c.expiresAt<=now)break;
        check(run.mode===c.mode&&ownsAgent(career,c.party[0].hero));
        if(c.mode==='outbreak'||c.mode==='echo')check(run.wave===(c.bestWave??c.wave)&&run.level===c.level);
        else check(run.map===c.map&&c.round>=(run.checkpoint?.round??1));
        if(run.checkpoint)check(run.checkpoint.party.every((p,i)=>p.hero===c.party[i].hero&&p.team===c.party[i].team));
        run.expiresAt=Math.min(c.expiresAt,now+lifetime);
        run.checkpoint={...c,savedAt:run.expiresAt-lifetime,expiresAt:run.expiresAt};
        break;
      }
      case 'match':
        if(cmd.runId){
          const mode=cmd.match.ranked?'ranked':cmd.match.map==='port'?'tdm':'defuse';
          check(state.run.mode===mode&&state.run.map===cmd.match.map);
          state.run=null;
        }else check(!state.run?.id);
        recordBoard(career,settle(save,cmd.match));
        break;
      case 'matchStart':
      case 'campaignStart':{
        const campaign=type==='campaignStart',echo=campaign&&cmd.campaign==='echo';
        if(echo)check(!!cmd.runId);
        if(campaign)check(['normal','hard','nightmare'].includes(level));
        else check(['defuse','ranked','tdm'].includes(cmd.mode)&&Object.hasOwn(maps,cmd.map)&&
          (cmd.mode==='tdm')===(cmd.map==='port'));
        if(!cmd.runId){
          check(campaign&&!state.run?.id);
          state.run={level,wave:0,expiresAt:now+lifetime};
          break;
        }
        check(validId(cmd.runId)&&Number.isSafeInteger(cmd.at));
        if(state.run?.id||state.finish?.id===cmd.runId)break;
        if(campaign){
          if(state.lastStart?.id===cmd.runId||cmd.at<state.lastStart?.at||career.outbreakResult===cmd.runId)break;
          state.lastStart={id:cmd.runId,at:Math.min(cmd.at,now)};
        }
        delete state.finish;
        if(cmd.at+lifetime<=now){
          if(campaign)state.finish={...(echo?{mode:'echo'}:{}),id:cmd.runId,level,wave:0,at:cmd.at,until:cmd.at+lifetime};
          break;
        }
        state.run={id:cmd.runId,expiresAt:Math.min(now,cmd.at)+lifetime,
          ...campaign?{mode:echo?'echo':'outbreak',level,wave:0}:{mode:cmd.mode,map:cmd.map}};
        break;
      }
      case 'wave':{
        const run=state.run;
        check(cmd.runId===run?.id&&cmd.wave<16&&(cmd.wave===1&&!run?.id||
          (run?.level===level&&cmd.wave===run.wave+1)));
        if(run?.mode!=='echo')advanceProgress(save.outbreak??={},level,cmd.wave);
        state.run={...run,level,wave:cmd.wave,expiresAt:now+lifetime};
        if(cmd.runId&&Number.isSafeInteger(cmd.at))state.run.waveAt=Math.min(now,cmd.at);
        break;
      }
      case 'campaignLoss':
      case 'campaign':{
        const won=type==='campaign';
        check(cmd.runId===run?.id);
        check(run && run.level===level && run.wave===(won?15:cmd.wave) &&
          Number.isInteger(cmd.place) && cmd.place>=1 && cmd.place<=4 &&
          Number.isFinite(cmd.damage) && cmd.damage>=0 && cmd.damage<=2000000);
        // Partial payouts use whole maps from the ordered wave journal only.
        const stages=won?4:Math.floor(run.wave/4);
        wallet.coins+=campaignReward(cmd.damage,cmd.place,stages).total;
        if(won&&run.mode!=='echo'){
          advanceProgress(save.outbreak??={},level,16,true);
          const recorded=Number.isSafeInteger(cmd.time)&&cmd.time>0?Math.min(cmd.time,now):now;
          issueGift(career,level,recorded);
          drawDue(state,now);
        }
        career.xp+=campaignXP(cmd.damage,cmd.place,stages);
        if(cmd.runId)career.outbreakResult=cmd.runId;
        delete state.finish;
        state.run=null;
        break;
      }
      default:throw Error('unknown command');
    }
  }
  rememberRun(state);
  state.save=validated(save);
  return state;
}
