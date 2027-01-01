import {frameSteps} from '../../core/frame-steps.js';
import {cardSounds} from './scenario-card-effects.js';
import {weaponVisibility} from '../../core/weapon-visibility.js';
import {prepareGraphics} from '../../core/prepare-graphics.js';
import {monitorRun} from '../../cloud/checkpoints.js';
import {mountGifts} from './gift-account.js';
import {uid,readCache} from '../../cloud/storage.js';
import {readCareer} from '../../core/career-account.js';
import {runRandom} from '../../core/checkpoint.js';
import * as T from 'three';
import {GLTFLoader} from '../../../vendor/GLTFLoader.js';
import {loadModel,armModel} from '../../core/game-assets.js';
import {prepareMatchSkins} from '../../weapons/match-skins.js';
import {bindArsenal} from '../../weapons/armory-models.js';
import {createHandMotion,knifeDamage} from '../../agents/hand-motion.js';
import {createWeaponAudio} from '../../audio/weapon-audio.js';
import {createCasings} from '../../weapons/casings.js';
import {sleeves} from '../../agents/uniforms.js';
import {rewindInspect} from '../../weapons/rewind-inspect.js';
import {strideCycle,swayStrength,swayWeapon} from '../../agents/locomotion.js';
import {approachSpeed} from './station-boarding.js';
import {moveAgent,footsteps,jump,advanceJump} from '../../core/movement.js';
import {pistolScale,squadPrimary} from './scenario-kit.js';
import {currentGun,damageAt} from '../../weapons/loadout.js';
import {fireGun,advanceWeapon,reload} from '../../weapons/inventory.js';
import {Recoil} from '../../weapons/recoil.js';
import {createScope} from '../../ui/scope.js';
import {captureGameShortcuts} from '../../core/game-keyboard.js';
import {campaignName} from '../../core/game-labels.js';
import {actionCode} from '../../core/controls.js';
import {createSettings} from '../../ui/settings.js';
import {chooseRoster} from '../../ui/draft.js';
import {enterParty} from '../../ui/party.js';
import {savedName} from '../../ui/profile.js';
import {createComms} from '../../ui/comms.js';
import {teamBanter} from './scenario-voices.js';
import {createAbilityVoices} from '../../audio/ability-voices.js';
import {supplyShop} from './scenario-supplies.js';
import {scenario,stages,types,shopItems} from './scenario-rules.js';
import {outbreakURL} from './scenario-route.js';
import {scenarioDescription} from './scenario-skills.js';
import {keys as skillKeys,agents} from '../../agents/agents.js';
import {casting,remoteView} from '../../agents/casting.js';
import {hasRemoteView,remoteOperator} from '../../agents/remote-operator.js';
import {skillView} from '../../effects/skill-view.js';
import {createSmokePass} from '../../effects/smoke.js';
import {concussionPass} from '../../core/vision.js';
import {limitedSight,viewKit} from '../../effects/remote-effects.js';
import {sand} from '../../effects/sand.js';
import {handsBusy} from '../../agents/hand-actions.js';
import {showCalm} from '../../agents/amore/amore-motion.js';
import {alloyCoat} from '../../effects/alloy-view.js';
import {alloyAge} from '../../agents/bastion/bastion-motion.js';
import {showAlloyHands,showMythHands,showVitraHands} from '../pvp/case-motion.js';
import {updateGloves} from '../../agents/myth/myth-motion.js';
import {duration} from '../../effects/status-effects.js';
import {createScout} from '../../agents/scout.js';
import {dress} from '../../agents/uniforms.js';
import {releaseRoots} from '../../core/match-cleanup.js';
import {phaseAssets,loadMap,loadFilm} from './phase-assets.js';
import {actors} from './scenario-actors.js';
import {spectatorHands} from './scenario-spectator.js';
import {demolitionModel} from './scenario-grenade.js';
import {ordnanceView} from './scenario-ordnance-view.js';
import {vectorCard} from './scenario-card-view.js';
import {display} from './scenario-hud.js';
import {saveScenario,saveIntermission,previewLoss,settleScenario} from './scenario-rewards.js';

const $=id=>document.getElementById(id),canvas=$('field'),keys=new Set();
const supplies=Object.fromEntries(Object.entries(shopItems).filter(([,it])=>it.key).map(([id,it])=>['Digit'+it.key,id]));
let ordnance,grenade,library,film,cueIndex;
const camera=new T.PerspectiveCamera(68,1,.025,145),viewCamera=new T.PerspectiveCamera(60,1,.02,3);
const weaponDraw=weaponVisibility();
const world=new T.Scene(),view=new T.Scene(),brass=createCasings(view,20),ray=new T.Ray(),recoil=new Recoil();
// An identity scene matrix otherwise forces a second skeleton update
// on every render, even on children with manual world matrices.
world.matrixAutoUpdate=view.matrixAutoUpdate=false;
const scope=createScope(camera,canvas);
let skills,visual,caster,operator,smoke,concussion,voices;
let hero,state='draft',shop,comms,banter,game,me,audio,settings,renderer,cast,hud,hands,observer,inspect,animateMap;
let yaw=0,pitch=0,bob=0,step=0,pressed=false,drag=false,previous=0,locked=false,eye;
function resize(){
  renderer.setSize(innerWidth,innerHeight,false);
  me.aspect=camera.aspect=viewCamera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();viewCamera.updateProjectionMatrix();
}
const assets={},loader=new GLTFLoader();
let scenery,makeFilm,filmBody;
function setStage(stage,difficulty){
  document.body.dataset.map=stage.name;
  document.body.dataset.stage=stage.id;
  document.title='Shortfuse · OUTBREAK · '+stage.name+' · '+difficulty.name;
}
function releaseMap(){
  if(filmBody&&assets[hero]){
    releaseRoots([assets[hero].scene]);
    delete assets[hero];
  }
  if(!scenery)return;
  scenery.removeFromParent();
  releaseRoots([scenery]);
  renderer.renderLists.dispose();
  scenery=animateMap=world.background=world.fog=null;
}
function buildMap(create){
  const next=new T.Group();
  try {animateMap=create(next,game.stage);}
  catch(error){releaseRoots([next]);throw error;}
  scenery=next;world.add(scenery);
  world.background=scenery.background;world.fog=scenery.fog;
}
function squadGuns(){
  return ['usp',...game.bots.map(p=>squadPrimary(game.stage,game.wave,p.slot))];
}
function prepareSounds(phase){
  return audio.prepare(['countdownLast','deploy','boom',...phase.sounds,...cardSounds(game.party)],
    [...squadGuns(),...Object.values(me.guns).filter(Boolean).map(g=>g.id)],game.party.map(p=>p.hero));
}
async function phaseModules(phase){
  const i=game.stage.id-1;
  const [create,exit]=await Promise.all([scenery?null:loadMap[i](),phase.final?loadFilm[i]():null]);
  makeFilm=exit;
  return create;
}
async function loadEnemy(id){
  const a=await loader.loadAsync('./assets/models/outbreak/'+id+'.glb');
  a.userData.speed=a.parser.json.animations.find(c=>c.name==='Run').extras.speedMps;
  // Keep authored attack timing without retaining the parser and GLB cache.
  assets[id]={scene:a.scene,animations:a.animations,userData:a.userData,animationMeta:a.parser.json.animations};
}
export async function deploy({entry,difficulty,requested,singleStage=false,checkpoint=null}){
  const size=4;
  if(!checkpoint)await enterParty({
    size,mode:'outbreak',title:'OUTBREAK',format:difficulty.name,art:'outbreak/'+difficulty.id,
    detail:entry.id>1?'Chơi thử · '+entry.name:'Chiến dịch · 4 màn',
    back:outbreakURL(requested),backLabel:'Đổi độ khó'
  });
  const selection=createWeaponAudio(null,camera);
  let draft;
  try{
    setStage(entry,difficulty);
    document.body.dataset.level=difficulty.id;
    $('levelName').textContent=difficulty.name;
    $('failure').querySelector('a').href=location.href;
    const pick=chooseRoster(savedName(),false,false,selection,{
      size,mode:'OUTBREAK · '+difficulty.name+' · Stage 0'+entry.id,description:scenarioDescription,
      back:singleStage?'index.html':outbreakURL(requested)
    },checkpoint);
    const nav=document.querySelector('#draft .pickMap');
    // The lobby always starts a full campaign. Keep stage selection for test links.
    if(nav&&singleStage){
      nav.innerHTML='<b>'+entry.name+' · '+difficulty.name+'</b><span>Chơi thử · Không nhận xu và XP</span>';
    }else if(nav&&requested){
      nav.innerHTML='<b>'+difficulty.name+(entry.id===1?'':' · Không nhận xu và XP')+'</b>'+stages.map(st=>
        '<a href="'+outbreakURL(st,difficulty)+'" '+(st===entry?'aria-current="page"':'')+'>'+
        '<em>0'+st.id+'</em>'+st.name+'</a>').join('');
    }else if(nav){
      nav.innerHTML='<b>'+entry.name+' · '+difficulty.name+'</b><span>Nhận xu và XP khi kết thúc · Vượt đủ 4 màn để mở hòm</span>';
    }
    draft=await pick;
    selection.dispose();
    state='loading';hero=draft.picks[0][0];
    game=scenario(hero,respond,Math.random,draft.picks[0],entry,difficulty.id,singleStage,checkpoint);
    if(uid&&game.campaignStart===1){
      game.runId??=crypto.randomUUID();
      game.registered=!!checkpoint;
    }
    me=game.me;eye=me;
    game.party.forEach((p,i)=>p.name=draft.names[i]);
    skills=game.skills;
    me.model={scene:new T.Group()};me.model.scene.visible=false;
    audio=createWeaponAudio(null,camera,null,me,o=>skills.separated(camera.position,o));
    comms=createComms($('comms'),me);banter=teamBanter(game.party);
    const settingsHost=document.createElement('div');settingsHost.innerHTML='<details></details>';
    settings=createSettings({menu:settingsHost,reticle:$('cross'),audio});
    audio.start();
    voices=createAbilityVoices(audio,me,()=>eye);
    voices.preload(game.party,{skillsOnly:true});
    renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));renderer.autoClear=false;
    resize();window.addEventListener('resize',resize);
    const waiting=game.phase==='lost'||game.phase==='won';
    const phase=waiting?{models:[]}:phaseAssets(game.stage,game.wave);
    // A local body is only visible on a device, as an echo or in the departure film.
    filmBody=!hasRemoteView(hero)&&hero!=='Suture'&&!game.bots.some(p=>p.hero===hero);
    const list=[...new Set(['Hands','Arsenal','WeaponDriver',armModel(hero),...game.bots.map(p=>p.hero),...phase.models])];
    if((!filmBody||phase.final)&&!list.includes(hero))list.push(hero);
    let loaded=0;draft.progress(3,'Đang tập hợp tổ đội…');
    const [create]=await Promise.all([waiting?null:phaseModules(phase),waiting?null:prepareSounds(phase),...list.map(async id=>{
      if(types[id])await loadEnemy(id);
      else assets[id]=await loadModel(loader,renderer,id);
      draft.progress(3+Math.floor(++loaded/list.length*84),'Đang tải trang bị và nhân vật · '+loaded+' / '+list.length);
    })]);
    if(create)buildMap(create);
    const moon=new T.DirectionalLight(0xbcd9ff,1.65);moon.position.set(-3,4,1);
    view.add(new T.HemisphereLight(0xbfe0ff,0x886857,1.22),moon);
    library=await prepareMatchSkins(loader,assets.Arsenal.scene,me,game.bots,runRandom(game.runId,'skins'),
      {botWeapons:waiting?[]:squadGuns()});
    observer=spectatorHands(assets.Hands,library,h=>loadModel(loader,renderer,armModel(h)));
    view.add(observer.hands);
    hands=assets.Hands.scene;view.add(hands);me.motion=createHandMotion(assets.Hands);
    me.onEject=id=>brass.emit(hands,id);
    sleeves(hands,hero,assets[armModel(hero)]);inspect=rewindInspect(hands);
    bindArsenal(me,library,hands);audio.bind(me.motion);
    operator=remoteOperator(world,me);
    operator.equip(hero,assets.WeaponDriver,assets[hero]);
    cast=actors(world,game,assets,library,audio,!renderer.capabilities.isWebGL2);
    function createEcho(o) {
      const model=createScout(assets.WeaponDriver);
      dress(model.scene,assets.Suture,'Suture');
      o.echoScene=model.scene;
      const copy={motion:model.motion,guns:{[o.slot]:{id:o.weapon,skin:o.weaponSkin}}};
      bindArsenal(copy,library,model.scene);
      model.motion.equip(o.slot,true);model.update(1,0);
      const chest=model.scene.getObjectByName('Chest');
      let fired=false;
      return {scene:model.scene,update(dt) {
        if(o.fired && !fired) {fired=true;model.motion.play(o.slot===1?'AKFire':'Fire');}
        model.update(dt,0);model.scene.rotation.y=o.yaw;chest.rotation.x=o.pitch*.7;
        model.scene.userData.deform.pose(dt,model.motion);
      }};
    }
    smoke=createSmokePass(renderer);concussion=concussionPass(renderer);
    visual=skillView(world,me,game.party,entry.layout,hands,viewCamera,game.arena,!!smoke,createEcho);
    caster=casting(me,skills,visual,game.arena,hands,text=>hud.notify(text),null,assets.Hands.animations,null);
    ordnance=ordnanceView(world,game);grenade=demolitionModel();
    hud=display(game,camera);
    shop=supplyShop(game,()=>{if(state==='shop')game.start();},audio);
    draft.progress(96,entry.name+' · Vượt 4 đợt và hạ '+types[entry.boss].name+'.');
    if(!waiting)await prepareStage();
    await draft.finish();draft.close();
    if(checkpoint)watchCampaign();
    if(game.phase==='lost')showDefeat();
    else if(checkpoint&&game.phase==='shop')openShop();
    else showCards();
    requestAnimationFrame(frame);
    return game;
  }catch(err){
    console.error(err);draft?.close();$('failure').hidden=false;
    $('failure').querySelector('p').textContent='Không tải được sân. '+err.message;
  }
}
let shopping;
function basket(){
  return JSON.stringify([me.cash,me.med,me.grenade,me.armor,me.upgrades,me.guns[1]?.id,me.guns[2]?.id]);
}
function watchCampaign(){
  if(!game.runId)return;
  const leaving=()=>{
    if(game.intermission&&!game.extractionTime)saveCountdown();
    else if(state==='shop'&&shopping!==basket())savePoint();
  };
  window.addEventListener('pagehide',leaving);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&game.intermission)leaving();});
  monitorRun(game.runId,()=>state==='play');
}
function saveCountdown(){
  try{saveIntermission(game);}catch{hud.notify('Chưa lưu được thay đổi giữa hai đợt.');}
}
function savePoint(cleared=false){
  try{saveScenario(game,cleared);}catch{hud.notify('Chưa lưu được tiến trình chiến dịch.');}
}
function openShop(){
  $('cardDraft').hidden=true;$('cardChoices').replaceChildren();
  state='shop';
  if(game.stage.exitScore&&game.wave+1===game.stage.waves.length)
    audio.prepareScore('./assets/sounds/'+game.stage.exitScore);
  shopping=basket();
  shop.open(game.wave+1);
  const call=banter();
  if(call)audio.preloadAnnouncement(call.name);
  game.opening=call;
}
$('again').onclick=()=>location.reload();
const gifts=mountGifts($('giftResult'),cue=>audio.play(cue==='open'?'confirm':'countdownLast'));
function showDefeat(){
  state='decision';
  hud.end(previewLoss(game),true);
  $('over').hidden=false;
  $('over').scrollTop=0;
}
$('retryStage').onclick=()=>{
  if(state!=='decision'||!game.retryStage())return;
  $('over').hidden=true;
  enterStage();
};
$('endRun').onclick=()=>{
  if(state!=='decision'||game.campaignStart!==1)return;
  state='lost';
  finishCampaign();
};
function finishCampaign(){
  const reward=settleScenario(game,{endRun:state==='lost'});
  hud.end(reward);
  if(reward&&game.runId&&reward.balance!==null){
    const status=()=>{
      const awaiting=readCache()?.queue.some(e=>e.runId===game.runId&&['campaign','campaignLoss'].includes(e.type));
      if(!awaiting)window.removeEventListener('shortfuse:status',status);
      const confirmed=readCareer()?.outbreakResult===game.runId;
      $('rewardTitle').textContent=awaiting?'Đã cộng trên máy':confirmed?'Xu đã nhận':'Chưa xác nhận xu';
      $('xpResult').toggleAttribute('data-pending',!!awaiting);
      if(!awaiting&&!confirmed){
        $('xpResult').textContent='Máy chủ chưa xác nhận kết quả chiến dịch.';
        $('scenarioReward').hidden=true;
        $('giftResult').hidden=true;
      }
    };
    window.addEventListener('shortfuse:status',status);
    status();
  }
  $('over').hidden=false;
  gifts.finish(reward,game.difficulty.id,game.runId);
}
$('retryReward').onclick=finishCampaign;
$('nextStage').onclick=()=>{
  if(state==='won'&&game.destination)showCards();
};
function showCards(){
  const offers=game.offerCards();
  const opening=game.phase==='cards';
  $('cardHeading').textContent='Chọn 1 trong 2 thẻ';
  $('cardRoute').textContent=hero+' · '+game.stage.name+(opening?'':' → '+game.destination.name);
  $('cardChoices').replaceChildren(...offers.map((c,i)=>{
    const b=document.createElement('button');
    b.innerHTML=vectorCard(c);b.setAttribute('aria-label',c.title+' · '+c.body);
    b.onclick=()=>{
      if(!opening)return travel(i);
      if(state==='cards'&&game.pickOpeningCard(i)){
        savePoint();watchCampaign();
        // The opening draw determines the squad's first card effects.
        state='loading';
        prepareSounds(phaseAssets(game.stage,game.wave)).then(openShop);
      }
    };
    return b;
  }));
  state='cards';$('over').hidden=true;$('cardDraft').hidden=false;
}
function travel(index){
  if(state!=='cards'||!game.destination||!game.nextStage(index))return;
  enterStage();
}
function prepareStage(){
  return cast.prepare(()=>prepareGraphics(renderer,world,camera,view,viewCamera,smoke));
}
function enterStage(){
  setStage(game.stage,game.difficulty);
  skills=game.skills;
  visual.changeArena(game.layout,game.arena);
  caster.changeArena(game.arena,skills);
  cast.receive('travel');
  savePoint();
  loadPhase();
}
async function loadPhase(){
  state='loading';
  const {stage,wave}=game,phase=phaseAssets(stage,wave);
  $('cardDraft').hidden=true;
  $('cardChoices').replaceChildren();
  const missing=[...phase.models].filter(id=>!assets[id]);
  if(phase.final&&filmBody&&!assets[hero])missing.push(hero);
  // Some consecutive waves use exactly the same models.
  $('phaseLoad').hidden=!!scenery&&!phase.final&&!missing.length;
  $('phaseRoute').textContent=stage.name+' · Đợt '+(wave+1)+' / '+stage.waves.length;
  $('phaseName').textContent=game.wavePlan.name;
  $('phaseRetry').hidden=true;
  $('phaseRetry').disabled=true;
  $('phaseStatus').textContent='Đang chuẩn bị…';
  // Let the browser paint the transition before switching the scene.
  if(!$('phaseLoad').hidden)await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  cast.trim(phase);
  let ready=0;
  try{
    const results=await Promise.allSettled([phaseModules(phase),prepareSounds(phase),
      library.load(undefined,squadGuns()),...missing.map(async id=>{
      if(id===hero)assets[id]=await loadModel(loader,renderer,id);
      else await loadEnemy(id);
      $('phaseStatus').textContent='Đang tải nhân vật · '+(++ready)+' / '+missing.length;
    })]);
    const failure=results.find(task=>task.status==='rejected');
    if(failure)throw failure.reason;
    library.trim(()=>{
      for(const bot of game.bots)bot.motion.clearFirearms();
      observer.clearFirearms();
    });
    const create=results[0].value;
    $('phaseStatus').textContent='Đang chuẩn bị hình ảnh…';
    if(create)buildMap(create);
    await prepareStage();
  }catch(error){
    console.error(error);
    $('phaseLoad').hidden=false;
    $('phaseStatus').textContent='Không tải được đợt này. Tiến trình vẫn được giữ.';
    $('phaseRetry').disabled=false;
    $('phaseRetry').hidden=false;
    return;
  }
  $('phaseLoad').hidden=true;
  openShop();
}
$('phaseRetry').onclick=loadPhase;
function hideBoard(){
  keys.delete('Tab');hud?.scoreboard(false);
  if($('hud').classList.contains('shopping')){
    $('hud').classList.remove('shopping');$('hud').hidden=true;
    $('tabCursor').before($('hud'),$('cardTip'));
  }
}
function release(){
  hideBoard();
  keys.clear();drag=pressed=false;game.interact=false;scope.update(false);
  if(document.pointerLockElement===canvas)document.exitPointerLock();
}
function resume(){
  state='play';previous=performance.now();audio.start();canvas.focus();locked=false;
  // Drag aiming also works inside a preview iframe without Pointer Lock.
  const fallback=()=>{if(state==='play')hud.notify('Giữ chuột phải và kéo để xoay góc nhìn');};
  if(!canvas.requestPointerLock){fallback();return;}
  try{canvas.requestPointerLock()?.catch(fallback);}catch{fallback();}
}
function pause(){
  if(state!=='play')return;
  state='paused';release();audio.pause();settings.open(resume,campaignName+' · '+game.difficulty.name+' · '+game.stage.name+' · Đợt '+(game.wave+1));
}
let nextCardKill=0;
function respond(kind,p,q,amount,zone){
  cast.receive(kind,p,q,zone);
  switch(kind){
    case 'boarding':
      caster.cancel();visual.clear();ordnance.clear();pressed=false;game.interact=false;
      scope.update(false);recoil.reset();me.remote=null;
      hud.notify(me.hp?'Cả đội lên tàu · Đi lên bậc vàng ở cửa giữa':'Đồng đội đang lên tàu');
      audio.play('confirm');
      break;
    case 'nest':
    case 'garden':
    case 'station':
      hud.notify(p);audio.play(q||'confirm');
      break;
    case 'dock':
      if(q==='carry'||q==='connect'){
        pressed=false;scope.update(false);me.motion.equip(q==='carry'?2:1,true);
      }
      hud.notify(p);audio.play(q==='alarm'?'stormWarning':'confirm');
      break;
    case 'start':
      nextCardKill=0;
      if(skills!==game.skills){
        skills=game.skills;
        visual.changeArena(game.layout,game.arena);
        caster.changeArena(game.arena,skills);
      }
      if(shopping!==basket())savePoint();
      hideBoard();
      me.motion.reset();me.motion.equip(1,true);
      yaw=game.layout.yaw??0;bob=step=0;pitch=-.038;eye=me;brass.clear();recoil.reset();
      shop.close();$('hud').hidden=false;
      hud.announce('ĐỢT '+(game.wave+1)+'  /  '+game.stage.waves[game.wave].name.toUpperCase());
      hud.notify(game.stage.waves[game.wave].tip);resume();audio.play('countdownLast');
      sync();
      if(game.opening){
        const {name,p:actor}=game.opening;
        voices.interaction(actor,name,.94);
      }
      break;
    case 'beforeShop':saveCountdown();break;
    case 'waveComplete':
      previous=performance.now();
      // Bank a completed campaign even if the player exits during the countdown.
      if(game.wavePlan.final)settleScenario(game);
      else savePoint(true);
      hud.announce('');
      if(game.extractionTime){
        caster.cancel();visual.clear();ordnance.clear();
        hideBoard();$('hud').hidden=true;$('waveComplete').hidden=true;
        pressed=drag=false;keys.clear();voices.reset();audio.resetRound();audio.hearing(0,0,false,0);
        const legacy=!renderer.capabilities.isWebGL2;
        const survivors=game.party.filter(p=>p.hp);
        const passengers=game.station?[...game.station.boarding.passengers.values()].filter(({p})=>p.hp):survivors;
        film=makeFilm(assets,library,passengers,legacy);
        const next=stages[game.stage.id];
        $('departure').toggleAttribute('data-final',!next);
        $('departure').setAttribute('aria-label',next?'Rời '+game.stage.name:'Hoàn thành OUTBREAK');
        $('departure').querySelector('small').textContent=next?'STAGE 0'+next.id:'OUTBREAK';
        $('departure').querySelector('strong').textContent=next?next.name:'CAMPAIGN COMPLETE';
        cueIndex=0;$('departure').hidden=false;
        previous=performance.now();
        break;
      }
      $('waveResult').textContent='Wave '+game.cleared+' completed!';
      $('waveNext').textContent=game.cleared===game.stage.waves.length?'Xem tổng kết':'Mở cửa hàng';
      $('waveSeconds').textContent=game.intermission;
      $('waveComplete').hidden=false;
      audio.play('confirm');
      break;
    case 'end':
      audio.stopScore();
      if(film){film.dispose();film=null;$('departure').hidden=true;}
      $('waveComplete').hidden=true;
      caster.cancel();visual.clear();ordnance.clear();
      state=game.phase;
      release();$('hud').hidden=true;voices.reset();audio.resetRound();
      if(state!=='shop'){
        cast.trim();releaseMap();makeFilm=null;
      }
      if(state==='shop')loadPhase();
      else if(state==='won'&&game.extractionTime&&game.destination)showCards();
      else if(state==='lost'){
        savePoint();
        showDefeat();
        audio.play('stormWarning');
      }else finishCampaign();
      break;
    case 'spawn':
      if(p.type==='hive'){hud.announce('THE HIVE  /  TRẬN CUỐI');audio.play('hiveDown');}
      else if(types[p.type].boss){hud.announce(types[p.type].name.toUpperCase()+' ĐÃ XUẤT HIỆN');audio.play('stormWarning');}
      break;
    case 'hit':
      if(q===me){
        hud.damage(p,amount,zone);
        if(!p.hp&&(zone!=='card'||game.time>=nextCardKill)){
          if(zone==='card')nextCardKill=game.time+.16;
          audio.play('tap');
        }
      }
      break;
    case 'hurt':
      if(!p.hp)voices.onDeath(p);
      if(p===me){
        hud.hurt();audio.play('cut');
        if(!p.hp){brass.clear();caster.cancel();scope.update(false);pressed=false;keys.clear();recoil.reset();}
      }else if(!p.hp)hud.notify(p.hero+' cần được cứu');
      break;
    case 'save':hud.notify(q.hero+' đã cứu '+p.hero);audio.play('confirm');break;
    case 'used':
      if(q!==me){audio.play(p==='grenade'?'swing':'confirm',0,q);break;}
      if(p==='grenade'){hud.notify('');audio.play('swing');}
      else{hud.notify('Đã dùng '+shopItems[p].name);audio.play('confirm');}
      break;
    case 'landGrenade':audio.play('lock',0,p);break;
    case 'detonate':ordnance.burst(p,amount,true);audio.play('boom',0,p);break;
    case 'splash':ordnance.burst(p,amount,false);break;
    case 'sound':audio.play(p,0,q,amount);break;
    case 'effect':visual.effect(p,q,amount);break;
    case 'notice':hud.notify(p);break;
    case 'skill':if(p===me)hud.notify(agents[hero][q].name);break;
    case 'skillVoice':
      if(q==='invalid')voices.invalid(p);
      else if(p.team===me.team)voices.speak(p,q);
      break;
    case 'brood':hud.notify('The Hive đã gọi đàn tiếp viện');audio.play('zRoar',0,p);break;
    case 'silenced':hud.notify('Đã ngắt tiếng gọi đàn');audio.play('confirm');break;
    case 'quake':case 'crash':audio.play('hiveImpact',0,p);break;
    case 'collapse':hud.announce('THE HIVE ĐÃ GỤC',1.72);audio.play('hiveDown');break;
    case 'scan':hud.notify(game.nest?.lock?'Đã lộ khóa đỏ · Nhắm trụ '+game.nest.towers[game.uv.index].sign:game.garden?.needsLight?'Hoa đã mở · Bắn lõi vàng!':'UV đang bật · Bắn quái vừa hiện hình!');audio.play('uvScan');break;
    case 'landed':audio.play('ground',0,p);break;
    case 'slice':audio.play('cut',0,p);break;
    case 'enrage':hud.announce('ALPHA · LAO KÉP',1.5);audio.play('zRoar',0,p);break;
    case 'act':audio.play(({HiveCall:'hiveCall',Charge:'hiveRush',Quake:'hiveTremor',Leap:'leapRise',Ambush:'ambush',GroundSlam:'stormWarning',AcidSpit:'smokeDrop',Cleave:'blade',
      Shriek:'zShriek',Roar:'zRoar',Rupture:'smokeDrop'})[p.action.name]||'swing',0,p);break;
    case 'warning':audio.play('stormWarning');break;
    case 'power':audio.play('zArc');break;
    case 'acidImpact':audio.play('acidImpact',0,p.point);break;
    case 'rupture':audio.play('boom',0,p);audio.play('acidImpact',0,p);break;
    case 'howl':if(p.enraged)hud.announce('BUTCHER NỔI GIẬN',1.35);break;
    case 'slam':audio.play('boom',0,p);break;
  }
}
function sync(){
  eye=me.hp?me:game.bots.find(b=>b.hp)||me;
  const mine=eye===me;
  scope.update(mine&&!game.station?.boarding&&!caster.active&&!me.remote&&!handsBusy(me)&&currentGun(me)?.id==='m700'&&!me.motion.busy,me.bolt&&me.motion.time>0);
  me.lookYaw=yaw;me.lookPitch=pitch;
  if(mine&&me.remote){remoteView(me.remote,camera);return;}
  camera.position.set(eye.x,eye.height+1.63-.44*eye.duck,eye.z);
  camera.rotation.set(mine?pitch+recoil.pitch:-.06,mine?yaw+recoil.yaw:eye.yaw+Math.PI,0,'YXZ');
  camera.updateMatrixWorld();
}
function trace(strike){
  sync();ray.origin.copy(camera.position);camera.getWorldDirection(ray.direction);
  const gun=currentGun(me);
  if(!strike)recoil.fire(gun.id,scope.active,ray.direction,camera.quaternion,Math.random,me.kit);
  const range=Math.min(strike?.range??75,skills.barrierDistance(ray.origin,ray.direction));
  const hit=cast.trace(ray,range,!!strike,animateMap.waterShot);
  if(!hit)return;
  if(hit.bloom)return gun&&game.objective.shoot(hit.bloom,damageAt(gun,hit.d).body*pistolScale(me,gun.slot),me);
  const value=strike?knifeDamage(strike,me,hit.z,hit.z.yaw+Math.PI):damageAt(gun,hit.d)[hit.zone==='core'?'body':hit.zone];
  if(strike)game.melee(hit.z,me,value);else game.bullet(hit.z,me,value,hit.zone,hit.side);
}
function shoot(heavy,held){
  if(keys.has('KeyF')&&game.objective?.near())return;
  if(game.dock?.filling(me)||keys.has('KeyF')&&game.dock?.near()?.id.startsWith('tank'))return;
  if(game.collapse||!me.hp||game.interact||caster.active||me.remote||me.kit.channel||me.kit.dash||handsBusy(me))return;
  if(me.motion.slot===3){if(!held)me.motion.attack(heavy);return;}
  if(!heavy&&fireGun(me,held))trace();
}
function turn(x,y){
  if(!me.hp)return;
  const f=scope.active?.00055:.0022;
  yaw-=x*f;pitch=T.MathUtils.clamp(pitch-y*f,-1.32,1.32);
}
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===canvas){
    if(state!=='play'){document.exitPointerLock();return;}
    locked=true;
  }else if(locked)pause();
});
document.addEventListener('mousemove',e=>{
  if(film||state!=='play'||keys.has('Tab'))return;
  const dx=e.movementX*settings.mouseScale(),dy=e.movementY*settings.mouseScale();
  if(!caster.turn(dx,dy,e)&&(locked||drag))turn(dx,dy);
});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onmousedown=e=>{
  if(state!=='play'||keys.has('Tab')||![0,2].includes(e.button))return;
  if(film||!me.hp||me.remote)return;
  if(game.station?.boarding){drag=true;return;}
  if(caster.active){if(caster.active.launch)hud.notify('');caster.click(e,yaw,pitch);return;}
  drag=true;if(e.button===0)pressed=true;
  shoot(e.button===2,false);
};
window.addEventListener('mouseup',e=>{drag=false;if(e.button===0)pressed=false;});
window.addEventListener('blur',()=>{hideBoard();pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
captureGameShortcuts(()=>state);
window.addEventListener('keydown',e=>{
  if(e.repeat)return;
  const code=actionCode(e.code);
  if(film&&state==='play'){if(code==='Escape')pause();return;}
  if((state==='play'||state==='shop')&&code==='Tab'){
    e.preventDefault();pressed=drag=false;keys.add(code);
    if(state==='shop'){
      // The modal shop makes all nodes outside it inert, even fixed HUD layers.
      $('shop').append($('hud'),$('cardTip'));
      $('hud').classList.add('shopping');$('hud').hidden=false;
    }
    hud.scoreboard(true);return;
  }
  if(state==='shop'&&code==='KeyB'){game.start();return;}
  if(state!=='play')return;
  if(code==='Escape'){pause();return;}
  keys.add(code);
  if(!me.hp||game.station?.boarding)return;
  if(code==='KeyG'&&game.nest?.orderBot())return;
  if((game.dock?.filling(me)||game.station?.action||game.nest?.action)&&code!=='KeyF')return;
  if(game.dock?.carried){
    if(code==='KeyG'){game.dock.drop(me);return;}
    if(['Digit1','Digit3','Digit4'].includes(code)||skillKeys.includes(code.slice(3))){
      hud.notify('Thả can nhiên liệu để đổi trang bị');return;
    }
  }
  const supply=supplies[code];
  if(supply){
    if(!game[supply])hud.notify('Đã hết '+shopItems[supply].name);
    else if(supply==='grenade'){
      if(caster.equipThrowable(grenade,(y,p)=>game.use('grenade',y,p))){
        pressed=false;scope.update(false);
        if(caster.active&&!caster.active.release){audio.play('unlock');hud.notify('Chuột trái ném · Chuột phải cất');}
      }else hud.notify('Chưa thể dùng lựu đạn');
    }else if(!game.use(supply))hud.notify('Máu đã đầy');
    return;
  }
  if(code==='KeyB')hud.notify('Cửa hàng mở giữa các đợt');
  const key=code.startsWith('Key')?code.slice(3):'';
  if(skillKeys.includes(key)){
    pressed=false;scope.update(false);caster.press(key,yaw,pitch,keys);return;
  }
  if(me.remote)return;
  if(code==='KeyF'&&skills.tetherFor(me)&&!game.nearestDown(me)&&!game.objective?.near()){skills.pull(me);return;}
  if(caster.active&&['Digit1','Digit2','Digit3','KeyR'].includes(code)){
    if(caster.active.time)return;
    caster.cancel();
  }
  if(code==='Space'&&!caster.active?.map)jump(me,audio);
  if(code==='KeyR')reload(me);
  if(code==='KeyY'&&!scope.active&&!caster.active)inspect.begin(me.motion);
  if(['Digit1','Digit2','Digit3'].includes(code))me.motion.equip(Number(code.at(-1)));
});
window.addEventListener('keyup',e=>{
  const code=actionCode(e.code);
  if(code==='Tab')hideBoard();else keys.delete(code);
  if(code==='KeyF'&&game?.dock?.filling(me)){
    game.dock.interrupt(me);game.interact=false;
  }
});
const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
function tick(dt,elapsed){
  const boarding=game.station?.boarding;
  if(me.hp&&!boarding?.committed){
    const {x,z}=me,dx=axis('KeyD','KeyA'),dz=axis('KeyS','KeyW');
    turn(axis('ArrowRight','ArrowLeft')*dt*700,axis('ArrowDown','ArrowUp')*dt*700);
    const vx=dx*Math.cos(yaw)+dz*Math.sin(yaw),vz=dz*Math.cos(yaw)-dx*Math.sin(yaw);
    if(boarding){
      moveAgent(me,game.arena,vx,vz,approachSpeed,dt);
      footsteps(me,Math.hypot(x-me.x,z-me.z),true,audio);
      game.tick(dt,elapsed);return;
    }
    if(me.remote?.kind==='drone')skills.drive(me.remote,dt,dx,dz);
    const speed=game.travelSpeed(me,dt,keys);
    advanceJump(me,dt,audio);
    moveAgent(me,game.arena,vx,vz,speed,dt);
    const travel=Math.hypot(x-me.x,z-me.z);
    bob=swayStrength(bob,me.height?0:travel/dt,me.duck,dt);
    if(!me.height)step+=Math.PI*2*travel/strideCycle(travel/dt,me.duck);
    footsteps(me,travel,!me.height&&speed>3,audio);
    recoil.advance(dt,me.height?6.6:travel/dt);
    game.interact=!!(!caster.active&&!me.remote&&keys.has('KeyF')&&(game.nearestDown(me)||game.objective?.near()));
    const stepTime=game.weaponStep(dt);
    const strike=caster.active||me.remote?null:advanceWeapon(me,stepTime);
    caster.update(dt,yaw,pitch);
    if(strike&&!game.interact)trace(strike);
    if(pressed&&currentGun(me)?.mode==='auto')shoot(false,true);
    inspect.advance(me.motion,dt,scope.active||caster.active||me.remote||handsBusy(me));
    brass.update(dt);
  }
  game.tick(dt,elapsed);
  if(boarding?.committed){
    const a=me.yaw+Math.PI-yaw;
    yaw+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-7*dt));
    pitch=T.MathUtils.damp(pitch,-.08,6,dt);
    footsteps(me,me.travel,false,audio);
  }
  if(state==='play'&&!film)voices.advance(dt);
}
function project(dt){
  const t=game.extractionTime-game.intermission;
  film.render(renderer,t,dt,camera.aspect);
  audio.scoreAt(t);
  while(cueIndex<film.cues.length&&film.cues[cueIndex][0]<=t)audio.play(film.cues[cueIndex++][1]);
  const overlay=$('departure').style;
  overlay.setProperty('--fade',Math.max(0,1-t*5,Math.min(1,(1.87-game.intermission)/1.18)));
  overlay.setProperty('--title',T.MathUtils.clamp((1.77-game.intermission)*2,0,1));
}
function frame(now){
  requestAnimationFrame(frame);
  if(state!=='play')return;
  // Cap physics work on slow frames, but count all unpaused time towards the shop.
  // Use the display timestamp. Callback scheduling jitter would otherwise
  // periodically trigger a second simulation step even on a steady display.
  if(now<=previous)return;
  const elapsed=(now-previous)/1000;previous=now;
  const dt=Math.min(elapsed,.2);
  if(film){
    game.tick(dt,dt);
    if(film)project(dt);
    return;
  }
  const steps=frameSteps(dt);
  for(let i=0;i<steps&&state==='play'&&!film;i++)tick(dt/steps,i===0?elapsed:0);
  if(state!=='play')return;
  if(film){project(0);return;}
  if(game.intermission){
    const seconds=Math.ceil(game.intermission);
    if(Number($('waveSeconds').textContent)!==seconds)$('waveSeconds').textContent=seconds;
  }
  sync();operator.update(dt,caster.active);
  me.model.scene.matrixWorldAutoUpdate=me.model.scene.visible;
  cast.update(dt,eye);
  animateMap(game.time,game.rail,game.uv,game.mobs.find(z=>z.type==='hive'),game.objective);swayWeapon(hands,step,bob);
  if(caster.active?.gesture.lowering)hands.position.y-=.37*caster.active.gesture.dip;
  const effects=viewKit(eye),limit=limitedSight(eye)?sand.sight:0;
  audio.hearing(effects.deaf,effects.jammed,limit>0,effects.cyclone);comms(audio.calls);
  ordnance.update(eye,scope.active?null:camera);
  visual.update(skills,me,camera,dt,caster.active?.launch?null:caster.active,me.remote,false);
  hud.update(eye,camera.rotation.y,scope.active,keys.has('Tab'),!!caster.active?.launch&&!caster.active.release,!!caster.active?.map);
  $('score').toggleAttribute('hidden',!me.hp||!!(caster.active||me.remote));

  renderer.clear();
  for(const b of game.bots)b.model.reaction.apply();
  if(eye!==me)eye.model.scene.visible=false;
  try{
    for(const b of game.bots)weaponDraw.hide(b.model.scene);
    if(smoke)smoke(world,camera,skills.objects,limit,false,me.team,!!(effects.cyclone||effects.mistSight));
    else renderer.render(world,camera);
  }finally{
    weaponDraw.restore();
    if(eye!==me)eye.model.scene.visible=true;
    for(const b of game.bots)b.model.reaction.restore();
  }
  const mine=eye===me;
  hands.visible=mine;
  observer.follow(mine?null:eye,dt);
  hands.matrixWorldAutoUpdate=mine;
  observer.hands.matrixWorldAutoUpdate=!mine;
  if(eye.hp&&!game.nest?.action&&!game.station?.boarding&&!scope.active&&!(mine&&me.remote)){
    renderer.clearDepth();
    const rig=mine?hands:observer.hands,k=eye.kit;
    updateGloves(rig,k,dt);alloyCoat(rig,eye.hero==='Bastion'?k.armor:0,true);
    const restore=k.mythGesture?showMythHands(rig,k.mythGesture):
      eye.hero==='Amore'?showCalm(rig,duration.calm-k.calm):
      eye.hero==='Vitra'&&k.lightKey?showVitraHands(rig,k.lightKey==='Q'?'reflect':'anchor',k.lightAge,k.lightRecall):
      handsBusy(eye)?showAlloyHands(rig,alloyAge(k)):null;
    const grip=mine?inspect.show():null;
    weaponDraw.hide(rig);
    try{renderer.render(view,viewCamera);}finally{weaponDraw.restore();grip?.();restore?.();}
  }
  if(effects.stun)concussion(effects.stun);
}
window.addEventListener('pagehide',e=>{if(!e.persisted){audio?.dispose();renderer?.dispose();}});
