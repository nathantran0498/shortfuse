import {hiveSkins,issueGift,openGift,selectGiftSkin,hasGift} from '../src/core/outbreak-gifts.js';
import {starterLook,equipCosmetic,refreshLook} from '../src/core/cosmetics.js';
import {unlockAgent} from '../src/core/agent-access.js';
import {careerFromSave,recordBoard,campaignXP,missionXP} from '../src/core/career.js';
import {parseSave,matchRecord,matchCoins} from '../src/core/player-save.js';
import {advanceMission,missions,newMissions} from '../src/core/missions.js';
import {advanceProgress} from '../src/core/campaign-progress.js';
import {finishes,newWallet,equipSkin} from '../src/weapons/skin-choice.js';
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
  for(const cmd of commands){
    const {type,id,level}=cmd;
    switch(type){
      case 'unlockAgent':unlockAgent(career,wallet,id);break;
      case 'openGift':{
        // The five slots have identical, independent odds. Only the chosen roll is recorded.
        const rolls=crypto.getRandomValues(new Uint32Array(5));
        openGift(career,wallet,cmd,rolls[cmd.slot-1]/4294967296);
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
      case 'buy':
      case 'equip':{
        const item=finishes.find(item=>item.id===id);
        check(item && typeof cmd.active==='boolean');
        if(type==='buy'){
          check(cmd.active && !wallet.owned.includes(id) && wallet.coins>=item.price);
          wallet.coins-=item.price;
          wallet.owned.push(id);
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
      case 'match':recordBoard(career,settle(save,cmd.match));break;
      case 'campaignStart':
        check(['normal','hard','nightmare'].includes(level));
        state.run={level,wave:0};
        break;
      case 'wave':
        check(cmd.wave<16 && (cmd.wave===1 || (state.run?.level===level && cmd.wave===state.run.wave+1)));
        advanceProgress(save.outbreak??={},level,cmd.wave);
        state.run={level,wave:cmd.wave};
        break;
      case 'campaignLoss':
      case 'campaign':{
        const won=type==='campaign';
        check(state.run && state.run.level===level && state.run.wave===(won?15:cmd.wave) &&
          Number.isInteger(cmd.place) && cmd.place>=1 && cmd.place<=4 &&
          Number.isFinite(cmd.damage) && cmd.damage>=0 && cmd.damage<=2000000);
        if(won){
          advanceProgress(save.outbreak??={},level,16,true);
          issueGift(career,level);
          wallet.coins+=campaignReward(cmd.damage,cmd.place).total;
        }
        career.xp+=campaignXP(cmd.damage,cmd.place,won?4:Math.floor(state.run.wave/4));
        state.run=null;
        break;
      }
      default:throw Error('unknown command');
    }
  }
  state.save=validated(save);
  return state;
}
