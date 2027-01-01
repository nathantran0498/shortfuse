import {prepareMapRays} from '../../maps/static-raycast.js';
import {actorVisibility} from './actor-visibility.js';
import {frameSteps} from '../../core/frame-steps.js';
import {weaponVisibility} from '../../core/weapon-visibility.js';
import {prepareContacts,prepareGraphics} from '../../core/prepare-graphics.js';
import {uid} from '../../cloud/storage.js';
import {reconnect,saveBoundary,flushRun,monitorRun} from '../../cloud/checkpoints.js';
import {runRandom} from '../../core/checkpoint.js';
import {matchSnapshot,restoreMatch} from './match-checkpoint.js';
import {rewindInspect} from '../../weapons/rewind-inspect.js';
import {noteRelease} from '../../bots/teamplay.js';
import {personality,adjustConfidence,clearMatchAI} from '../../bots/bot-profile.js';
import {prepareBuy,caseRunner,stageAttacker,releaseBuy,guardPost} from './buy-phase.js';
import {signalFor} from '../../bots/radio-strategy.js';
import {avoidDanger} from '../../bots/bot-danger.js';
import {seamPoint} from '../../maps/mount-surface.js';
import {releaseGraphics} from '../../core/match-cleanup.js';
import {prepareMatchSkins} from '../../weapons/match-skins.js';
import {viewKit,limitedSight} from '../../effects/remote-effects.js';
import {createHitZones} from '../../agents/hit-zones.js';
import {suppress} from '../../bots/bot-concealment.js';
import {missionFor,shouldWork,chooseAction} from '../../bots/bot-turn.js';
import {restockBot} from '../../bots/bot-utility.js';
import {engage,retreat,navigate,disengage} from '../../bots/bot-movement.js';
import {createStaff,callRound,directTeam,finishCalls,reportCast,reportAttack} from '../../bots/playbook.js';
import {TeamDeathmatch,stages as portStages} from './tdm.js';
import {createPortHud} from '../../ui/port-hud.js';

import {createRadio,radioMenu} from '../../ui/tactical-radio.js';
import {createComms} from '../../ui/comms.js';
import {showCalm} from '../../agents/amore/amore-motion.js';
import {alloyCoat} from '../../effects/alloy-view.js';
import {alloyAge} from '../../agents/bastion/bastion-motion.js';
import {handsBusy} from '../../agents/hand-actions.js';
import {updateGloves} from '../../agents/myth/myth-motion.js';
import {reportLoss} from '../../bots/squad.js';
import {inspectDevice,navigationMap,aimDevice} from '../../bots/bot-perception.js';
import {createCasings} from '../../weapons/casings.js';
import {localTravel,swayStrength,swayWeapon} from '../../agents/locomotion.js';
import {createDashView} from '../../agents/speare/speare-dash.js';
import {endDash} from '../../agents/speare/speare.js';
import {intersectCover} from '../../maps/wall-box.js';
import {castMotion,gripTransition,usesDevice} from '../../agents/cast-motion.js';
import {sand} from '../../effects/sand.js';
import {thermalPass,concussionPass} from '../../core/vision.js';
import {duration as effectDuration} from '../../effects/status-effects.js';
import {createSmokePass} from '../../effects/smoke.js';
import {enemyMask,enemyFor} from '../../effects/enemy-outline.js';
import {createSkills,metre,kindOf} from '../../agents/skills.js';
import {skillView,holdDevice} from '../../effects/skill-view.js';
import {casting,remoteView} from '../../agents/casting.js';
import {agents,heroes,keys as skillKeys,startKit,full,pointFor,rate} from '../../agents/agents.js';
import {prepareDefense} from '../../bots/tactics.js';
import {chooseRoster,teamSize} from '../../ui/draft.js';
import {enterParty,pvpParty} from '../../ui/party.js';
import {dress,sleeves} from '../../agents/uniforms.js';
import {audibility} from '../../audio/acoustics.js';
import {createRadar} from '../../ui/radar.js';
import {cameraSees,cameraSeesPoint,createSpotting} from '../../bots/spotting.js';
import {trackKey,angleTo,botSees,botShot,moveBot,turnToward,createBrain,hear} from '../../bots/bot-ai.js';
import {createAnnouncer} from '../../audio/announcer.js';
import {plantSounds,showAlloyHands,showMythHands,showVitraHands} from './case-motion.js';
import {savedName} from '../../ui/profile.js';
import {beginRound,recordHit,createBoard} from '../../ui/scoreboard.js';
import {createCombatReport} from '../../ui/combat-report.js';
import {blindMap,currentRank,maps} from '../../core/player-save.js';
import {seedLobby} from './ranked.js';
import {showResults} from '../../ui/results.js';
import {trackMissions} from '../../core/mission-account.js';
import {createKillFeed,createWeaponPanel,createScoreStrip,showClock,showVitals,write} from '../../ui/hud.js';
import {Recoil} from '../../weapons/recoil.js';
import {Objective,fusePulse} from './objective.js';
import {DefuseMatch,gates,roundSeconds,suddenDeathCash,barrierCue} from './rounds.js';
import {createBarriers} from '../../maps/barriers.js';
import {createCase,dockLighting,signs} from '../../maps/quay.js';
import {createBombCamera,spectateTarget} from './bomb-camera.js';
import {gait,moveAgent,footsteps,jump,advanceJump,posture} from '../../core/movement.js';
import {createScope,normalFov,scopeFov} from '../../ui/scope.js';
import {bindArsenal,followArsenal} from '../../weapons/armory-models.js';
import {createShop} from '../../ui/shop.js';
import {createMarks} from '../../effects/surface-marks.js';
import {createWeaponAudio} from '../../audio/weapon-audio.js';
import {createAbilityVoices} from '../../audio/ability-voices.js';
import {createSettings} from '../../ui/settings.js';
import {actionCode,keyLabel} from '../../core/controls.js';
import {captureGameShortcuts} from '../../core/game-keyboard.js';
import {fireGun,advanceWeapon,reload,refillInventory} from '../../weapons/inventory.js';
import {freshGun,currentGun,damageAt,guns,store,money,pistolCash,newAccount,clearArmor,purchase,applyDamage,rewardKill,settleRound} from '../../weapons/loadout.js';
import {createDrops} from '../../weapons/drops.js';
import {loadModel,armModel} from '../../core/game-assets.js';
import {createSparks,incoming} from '../../core/reactions.js';
import * as T from 'three';
import {GLTFLoader} from '../../../vendor/GLTFLoader.js';
import {createHandMotion,knifeDamage} from '../../agents/hand-motion.js';
import {createScout,cloneRig} from '../../agents/scout.js';
import {createArena,distance,feet} from '../../maps/arena.js';

const $=selector=>document.querySelector(selector);
const canvas=$('canvas'), play=$('#play'), keys=new Set();
const showWeapon=createWeaponPanel($('#score'));
let radar,observer,following,bombCamera;
let held=false,drops,marks,architecture,toast='',toastTime=0,round=0,frameId;
function notify(text) {toast=text;toastTime=1.9;}
const weaponDraw=weaponVisibility();
const world=new T.Scene(), view=new T.Scene();
// The view is fixed. Let inactive spectator and dash rigs opt out.
view.matrixAutoUpdate=false;
const visibility=actorVisibility();
const brass=createCasings(world),closeBrass=createCasings(view,16);

// Render the observed shooter's case in the same pass as their weapon.
function eject(p,id) {
  if(p===following) closeBrass.emit(observer.hands,id);
  else if(p===player && !p.model.scene.visible) closeBrass.emit(hands,id);
  else brass.emit(p.model.scene,id);
}
const sparks=createSparks(world), closeSparks=createSparks(view);
let flinch=0,tilt=0,ending=0;
const camera=new T.PerspectiveCamera(normalFov,1,.025,125);
const scope=createScope(camera,canvas);
const recoil=new Recoil();
const remoteLens=new T.PerspectiveCamera(68,16/9,.025,125);
const viewCamera=new T.PerspectiveCamera(60,1,.02,3);

const roster=[];
const defuse=document.body.dataset.mode==='defuse';
const tdm=defuse?null:new TeamDeathmatch();
const score=tdm?.total??[0,0];
let portHud,showScoreStrip;
const size=teamSize(defuse);
const params=new URLSearchParams(location.search);
// Only the standalone tour build skips account rules and the party screen.
const trial=typeof __QUARTERS_TRIAL__!=='undefined' && __QUARTERS_TRIAL__;
const competitive=!trial && defuse && params.get('mode')==='ranked';
const solo=defuse && !competitive && location.hash==='#solo';
const party=pvpParty(defuse,competitive,params.get('map'),size);
if(!trial&&!solo&&!reconnect){
  $('#menu').open=false;
  await enterParty(party);
}
if(competitive) document.body.dataset.ranked='';
// Draw only after leaving the blind lobby. A resumed match keeps its original map.
const mapKey=trial?'quarters':reconnect?.map??(competitive?blindMap():party.art);
const temple=mapKey==='temple',bank=mapKey==='bank',lab=mapKey==='lab',quarters=mapKey==='quarters';
document.body.dataset.mapId=mapKey;
if(defuse && mapKey!=='quay') {
  document.body.dataset[mapKey]='';
  document.body.dataset.map=maps[mapKey];
  document.title='Shortfuse · '+document.body.dataset.map;
  $('#menu h1').textContent=document.body.dataset.map;
}
const staticFog=new T.Fog(0x194c46,.08,.86);
const player={name:'',team:defuse?1:0,slot:0};
const audio=createWeaponAudio($('#menu'),camera,worldSound,player,source=>skills?.separated(listener(),source));
const settings=createSettings({audio,menu:$('#menu'),reticle:$('#cross')});
const {mouseScale}=settings;
const showComms=createComms($('#comms'),player);
const voices=createAbilityVoices(audio,player,()=>following||player);
const radio=createRadio(player,roster,voices,radioMenu($('.loadout'),keyLabel));
const announcer=createAnnouncer($('#hud'),audio,voices.onAnnouncement);
const feed=createKillFeed($('#feed'),player);
const board=createBoard(player,roster,!!tdm);
const report=createCombatReport(player,$('#hud'));
let order,objective,caseView,match,barriers,clickToAim=false;
const tasks=solo?null:trial?{completed:[],add(){},flush(){}}:trackMissions(notify,!!uid);
if(!solo && uid)player.runId=reconnect?.id??crypto.randomUUID();
let registered=!!reconnect,portTimer=0,portDirty=false;
function checkpoint(){
  if(!player.runId||state==='end'||state==='finishing'||tdm?.finished||match?.phase==='over')return;
  clearTimeout(portTimer);portTimer=0;
  try{
    tasks.flush();
    const c=matchSnapshot(player.runId,mapKey,match??tdm,roster,tasks.completed);
    const events=registered?[]:[{type:'matchStart',mode:c.mode,map:c.map,runId:c.id,at:Date.now()}];
    registered=true;
    saveBoundary(player,c,events);
    portDirty=false;
  }catch{notify('Chưa lưu được mốc kết nối lại.');}
}
function markPort(){
  if(!player.runId)return;
  portDirty=true;
  // Coalesce combat activity. A normal page exit flushes the trailing score.
  if(!tdm.live)checkpoint();
  else if(!portTimer)portTimer=setTimeout(checkpoint,12000);
}
let outlines,selection,skills,visual,caster,smokePass,thermal,concussion;
const alive=team=>roster.filter(p=>p.hp && p.team===team);
const remaining=()=>objective?.site?objective.fuse:Math.max(0,roundSeconds-elapsed);
const wallBoxes=[],spotting=createSpotting();
function listener() {
  const pov=following||player;
  return pov.hp?pov.remote||pov:camera.position;
}
function seesCase(p,point) {
  const kit=viewKit(p);
  if(kit.flash || kit.stun || (p.remote && kit.suppressed)) return false;
  if(p.remote) remoteView(p.remote,remoteLens);
  const lens=p.remote?remoteLens:p===player?camera:p.eyes;
  return cameraSeesPoint(lens,!p.remote && (p===player?scope.active:p.scoped),wallBoxes,point,
    (a,b)=>skills.blocked(a,b,p));
}
function canSee(observer,target) {
  if(skills?.separated(observer.remote||observer,target)) return false;
  if(target.kit.reveal>0) return true;
  if(observer.kit.stun || observer.kit.flash) return false;
  const device=observer.remote?.kit;
  if(device && (device.stun || device.flash || device.suppressed)) return false;
  if(observer.remote) {
    remoteView(observer.remote,remoteLens);
    return cameraSees(remoteLens,false,wallBoxes,target,(a,b)=>skills.blocked(a,b,observer));
  }
  return observer===player ? cameraSees(camera,scope.active,wallBoxes,target,(a,b)=>skills.blocked(a,b,observer)) : botSees(observer,target,arena);
}
let arena, renderer, hands, inspect, dashView, state='ready', previous=0, elapsed=0;
let yaw=0,pitch=0,bob=0,drag=false,hit=0,hurt=0;

function worldSound(kind,source,weapon) {
  const emitter=source||player;
  if((emitter===player && player.hp || emitter===following) && state==='play') radar.emit(kind);
  if(state==='play' && (!match || match.phase==='live') && emitter.team!==undefined) {
    skills?.listen(kind,emitter);
    for(const bot of roster) if(bot!==player && !skills?.separated(bot.remote||bot,emitter)) hear(bot,emitter,kind,elapsed,arena,Math.random,weapon);
  }
  if(!source || source===player) return 1;
  return audibility(listener(),source,kind,arena);
}

function setupLights(map) {
  if(lab) {
    map.userData.illuminate(world);
    world.add(map);
  } else {
    setupMapSun(map);
  }
  view.add(new T.HemisphereLight(0xfff8e0,0x91afb1,2.1));
  const key=new T.DirectionalLight(0xfff1d4,2);
  key.position.set(-6,12,7);
  view.add(key);
}

function setupMapSun(map) {
  if(!temple && !bank && !quarters) world.background=new T.Color(0xb4def2);
  if(!temple && !bank && !quarters) world.fog=new T.Fog(0xc6e3ec,tdm?30:21,tdm?91:77);
  const sky=temple?new T.HemisphereLight(0xffe6e1,0x8885af,1.42):new T.HemisphereLight(0xf4fcff,0xc5d0ef,1.63);
  world.add(sky);
  const sun=new T.DirectionalLight(0xffecd2,2.01);
  sun.position.set(-20,32,12);
  if(temple) {
    map.userData.illuminate(sky,sun);
  } else if(bank || quarters) map.userData.illuminate(world,sky,sun);
  else if(defuse) dockLighting(world,sky,sun);
  sun.castShadow=true;
  const extent=defuse?50:44;
  sun.position.multiplyScalar(1.5);
  Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.5,far:125});
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias=.025;
  sun.shadow.bias=-.00016;
  sun.shadow.autoUpdate=false;
  sun.shadow.needsUpdate=true;
  map.traverse(o=>{
    if(!o.isMesh) return;
    o.castShadow=!o.userData.unlit;
    o.receiveShadow=true;
  });
  world.add(sun,map);
}

function addBot(asset,team,slot) {
  const model=createScout(asset);
  const group=new T.Group();
  group.add(model.scene);
  world.add(group);
  const bot={team,slot,chest:model.scene.getObjectByName('Chest'),name:'',group,model,motion:model.motion};
  bot.eyes=new T.PerspectiveCamera(normalFov,camera.aspect,camera.near,camera.far);
  bot.recoil=new Recoil();
  bot.sees=target=>!bot.kit.flash && cameraSees(bot.eyes,bot.scoped,wallBoxes,target,(a,b)=>skills.blocked(a,b,bot));
  bot.onEject=id=>eject(bot,id);
  audio.bind(bot.motion,bot);
  roster.push(bot);
}

function spawn(p,respawning=false) {
  const side=p.team?-1:1;
  const goal=tdm?{x:arena.spawn(p.team,p.slot).x,z:side*24}:{x:side*[4.25,-14.85,14.85,9,-9][p.slot],z:-side*5};
  Object.assign(p,arena.spawn(p.team,p.slot),{
    contributors:new Set(),hp:100,duck:0,duckTime:0,ground:0,headroom:Infinity,height:0,rise:0,stride:0,lastPosition:null,cooldown:0,shield:effectDuration.shield,goal,target:null,waypoint:null,plan:0,dead:0
  });
  p.ground=arena.ground(p.x,p.z);
  if(bank || lab || quarters || tdm) p.headroom=arena.ceiling(p.x,p.z)-p.ground-1.88;
  if(respawning) arena.separate(p);
  p.chest.rotation.x=0;
  p.pulse=null;
  p.disarming=null;
  p.lightGesture=null;
  p.model.reaction.reset();
  p.motion.reset();
  if(tdm) tdm.spawn(p);
  else p.guns[2]??=freshGun('usp');
  p.motion.equip(p.guns[1]!==undefined?1:2,true);
  if(p===player) {
    if(tdm) {report.clear();openPortPicker();}
    following=null;
    bombCamera=null;
    radar.clear();
    recoil.reset();
    yaw=p.team?Math.PI:0;
    pitch=bob=hurt=hit=flinch=tilt=0;
    closeSparks.clear();
    hands.rotation.set(0,0,0);
    syncCamera();
  } else {
    p.brain=createBrain();
    if(tdm) p.style??=personality(agents[p.hero].role);
    p.scoped=p.aimingDevice=false;
    p.pitch=p.bob=0;
    p.recoil.reset();
    p.group.position.set(p.x,feet(p),p.z);
    p.group.rotation.y=p.team?Math.PI:0;
    syncBotEyes(p);
    p.model.update(0,0);
  }
}

function changeTeam(p,team) {
  p.team=team;
}

function reset(restoring=null) {
  radio.reset();
  const aceReply=voices.reset();
  caster.cancel();
  for(const p of roster) p.endCast?.();
  skills.clear();
  const switching=match && (match.round===match.switchRound || match.overtime);
  audio.resetRound(switching?null:aceReply);
  visual.clear();
  spotting.clear();
  objective?.reset();
  if(solo) changeTeam(player,1);
  if(solo) score.fill(0);
  elapsed=toastTime=0;
  drops.clear();
  marks.clear();
  brass.clear();closeBrass.clear();
  sparks.clear();
  ending=0;
  round=tdm?.phase??match?.round??round+1;
  if(match) {
    for(const p of roster) {
      const side=match.sideFor(p.startTeam);
      if(p.team!==side) changeTeam(p,side);
    }
    match.startEconomy(roster);
    arena.setGates(gates);
    barriers.show(true,player,roster);
  }
  for(const p of roster) {
    beginRound(p,solo || (round===1&&!restoring));
    if(restoring&&tdm&&tdm.kills.some(Boolean))p.roundStartKills=restoring.party[roster.indexOf(p)].roundStartKills;
    if(match) match.startAbilities(p);
    else if(defuse) startKit(p,true,true);
  }
  if(defuse) {
    const snapshots=roster.map(p=>({team:p.team,armed:p.startedWithPrimary,startCash:p.startCash}));
    for(const p of roster) if(p!==player) restockBot(p,snapshots.filter(q=>q.team===p.team),match);
  }
  feed.clear();
  for(const p of roster) {
    if(defuse) refillInventory(p);
    spawn(p);
  }
  if(match) {
    match.staff??=createStaff(roster,runRandom(player.runId,'style'));
    order=callRound(objective.layout,roster,arena,match.staff);
  }
  if(match) prepareBuy(order,roster,arena);
  // The first round is fitted under the loader. Wait until the canvas is
  // ready before starting its audio and captions, including on reconnect.
  if(state!=='ready')announceRound();
  hud();
}

function announceRound() {
  announcer.start(player.team,match);
  if(defuse) voices.openRound(roster,round,mapKey,announcer.duration);
}

const eyeHeight=p=>1.63+feet(p)-.44*p.duck;
function syncBotEyes(p) {
  const lens=p.eyes,fov=p.scoped?scopeFov:normalFov;
  if(lens.aspect!==camera.aspect || lens.fov!==fov) {
    lens.aspect=camera.aspect;
    lens.fov=fov;
    lens.updateProjectionMatrix();
  }
  lens.position.set(p.x,eyeHeight(p),p.z);
  lens.rotation.set(p.pitch+p.recoil.pitch,p.group.rotation.y+p.recoil.yaw,0,'YXZ');
  lens.updateMatrixWorld();
}

const eye=new T.Vector3(), focus=new T.Vector3();
function syncCamera() {
  scope.update(state==='play' && !player.kit?.cocoon && !handsBusy(player) && !player.remote && !caster?.active && player.hp && objective?.worker!==player && currentGun(player)?.id==='m700' && !player.motion.busy,player.bolt && player.motion.time>0);
  eye.set(player.x,eyeHeight(player),player.z);
  camera.position.copy(eye);
  // Defuse positions the camera once before the first round creates the kit.
  if((player.hero==='Speare'||player.hero==='Coda') && player.kit?.channel) camera.rotation.set(pitch,yaw,0,'YXZ');
  else camera.rotation.set(pitch+recoil.pitch,yaw+recoil.yaw,0,'YXZ');
  const avatar=player.model.scene;
  avatar.position.set(player.x,feet(player),player.z);
  avatar.rotation.y=yaw;
  const interacting=objective?.worker===player;
  player.chest.rotation.x=interacting?-.58*player.duck:pitch*.7;
  player.lookYaw=yaw;player.lookPitch=pitch;
  avatar.visible=!!player.remote;
  if(player.remote) {remoteView(player.remote,camera);return;}
  camera.updateMatrixWorld();
}

let releaseAssets,portSkins;
function portSounds(weapons,heroes){
  return audio.prepare(['countdown','countdownLast'],weapons,heroes);
}
function releaseMatch() {
  cancelAnimationFrame(frameId);
  window.removeEventListener('resize',resize);
  radio.reset();
  voices.reset();
  showComms(null);
  announcer.start(player.team,null);
  spotting.clear();
  radar.clear();
  feed.clear();
  report.clear();
  skills.clear();
  visual.clear();
  drops.clear();
  marks.clear();
  brass.clear();closeBrass.clear();
  sparks.clear();closeSparks.clear();
  clearMatchAI(roster,match,order);
  releaseAssets();
  releaseAssets=portSkins=null;
  // Only the rendered scoreboard and its announcer remain. In particular,
  // no actor should retain a rig or the match's shared skin library.
  for(const p of roster) {
    delete p.skinLoadout;
    p.model=p.motion=p.group=p.chest=p.hitZones=p.gripTransition=null;
    p.kit=p.remote=p.action=p.brain=p.target=p.plan=null;
    p.endCast=p.castSkills=p.animateCase=p.showCase=null;
    p.contributors?.clear();
  }
  roster.length=wallBoxes.length=0;
  order=objective=caseView=barriers=observer=following=bombCamera=null;
  outlines=skills=visual=caster=smokePass=thermal=concussion=null;
  arena=renderer=hands=inspect=dashView=architecture=drops=marks=radar=null;
}

function pause(end=false) {
  if(state!=='play' && !(state==='finishing' && (end || match))) return;
  scope.update(false);
  board.hide();
  radio.close();
  state=end?'end':'paused';
  keys.clear();
  objective?.interrupt(player);
  stowTerminal(player);
  drag=held=false;
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  if(end) audio.endMatch();
  if(end && solo) for(const p of roster) settleRound(p,score[p.team]-score[1-p.team]);
  if(end && !solo) {
    $('#hud').hidden=true;
    clearTimeout(portTimer);portDirty=false;
    tasks.flush();
    try{flushRun(player);}catch{notify('Chưa lưu được trận đấu.');}
    showResults(player,roster,match?.score??score,match?.round??tdm?.phase??1,resume,audio,match?.profile,tasks.completed,trial);
    releaseMatch();
    return;
  }
  $('#menu h1').textContent=end?(score[0]?'Gỡ thành công!':'Hết giờ!'):'Tạm dừng';
  const scores=match?.score??score;
  const total='Đội bạn '+scores[player.team]+' – '+scores[1-player.team]+' Đối thủ';
  $('#message').textContent=solo?(objective.reason||document.body.dataset.map):
    match?total+' · Ván '+round:total+'. Bạn hạ được '+player.stats.kills+' đối thủ và bị hạ '+player.stats.deaths+' lần.';
  play.textContent=end?'Chơi ván tiếp':'Tiếp tục';
  $('#hud').hidden=true;
  if(!end) {
    audio.pause();
    settings.open(resume,$('#message').textContent);
    return;
  }
  $('#menu').open=true;
  if(end) releaseMatch();
}

// Choose a clear diagonal view, with a higher angle in tight corners.
const deathBoom=new T.Vector3();
function startDeathCamera() {
  scope.update(false);
  player.model.scene.visible=true;
  let best=0;
  for(const offset of [.78,-.78,2.36,-2.36,0,Math.PI,1.57,-1.57]) {
    const x=Math.sin(yaw+offset),z=Math.cos(yaw+offset);
    let d=0;
    while(d<2.6 && arena.clear(player.x+x*(d+.1),player.z+z*(d+.1),feet(player))) d+=.1;
    if(d>best) {
      best=d;
      deathBoom.set(x*d,2.1+(2.6-d)*.55,z*d);
    }
    if(best>=2.6) break;
  }
  deathCamera();
}
function deathCamera(dt=0,step=0) {
  const ally=defuse && spectateTarget(roster,player,following,step);
  following=ally && player.dead<=0 ? ally : null;
  scope.display(!!following?.scoped && !following.bolt);
  if(!bombCamera && !ally && player.team===1 && objective?.site && objective.winner===null) {
    bombCamera=createBombCamera(arena,objective.position);
  }
  if(bombCamera) {
    // Keep the final framing behind the result until spawn restores the player.
    if(objective.winner===null) bombCamera.update(camera,dt);
    return;
  }
  if(following) {
    const p=following;
    if(p.remote) {scope.display(false);remoteView(p.remote,camera);return;}
    camera.position.copy(p.eyes.position);
    camera.quaternion.copy(p.eyes.quaternion);
    camera.updateMatrixWorld();
    if(observer.hero!==p.hero || observer.team!==p.team) {
      observer.hero=p.hero;observer.team=p.team;
      sleeves(observer.hands,p.hero,observer.armAssets.get(p.hero));
    }
    followArsenal(observer,p);
    if(p.action && !p.action.gesture.lowering) {
      observer.showCase(false);
      observer.motion.reset();
      showCast(observer.pose,p,dt);
    } else {
      observer.pose(null);
      observer.motion.mirror(p.motion);
      if(observer.motion.rewind) observer.motion.rewind.follow=p.motion.rewind;
      if(observer.motion.orrery) observer.motion.orrery.follow=p.motion.orrery;
    }
    if(p.motion.slot===4) observer.animateCase(dt,p);
    observer.hands.rotation.z=0;
    observer.hands.rotation.x=0;
    swayGrip(p,observer.hands,p.bob);
    if(p.action?.gesture.lowering) observer.hands.position.y-=.37*p.action.gesture.dip;
    return;
  }
  const t=2.5-player.dead;
  focus.set(player.x,feet(player)+1.02-.68*T.MathUtils.smoothstep(t,.15,.9),player.z);
  camera.position.copy(focus).addScaledVector(deathBoom,.78+.22*T.MathUtils.smoothstep(t,0,.6));
  camera.position.y=Math.min(camera.position.y,arena.ceiling(camera.position.x,camera.position.z)-.1);
  camera.lookAt(focus);
}

function damage(p,by,value,bulletZone=null,contact=null,skill=null) {
  if(p.hp<=0||p.shield>0||match?.phase==='break') return;
  if(tdm && (!tdm.live || arena.inBase(p) || arena.inBase(by))) return;
  p.kit.regen=effectDuration.regen;
  const durability=p.hp+p.armor;
  applyDamage(p,value*(p.kit.armor?.5:1));
  const dealt=durability-p.hp-p.armor;
  if(dealt>0 && !p.team && by.team && match?.phase==='live') reportAttack(order,p,elapsed);
  const assists=player.stats.assists;
  recordHit(p,by,dealt,bulletZone);
  if(!p.hp && (match?.phase==='live' || tdm?.live)) {
    if(by===player && p.team!==player.team) tasks.add('kills');
    if(player.stats.assists>assists) tasks.add('assists');
  }
  if(!solo && !match?.buying) {
    report.record(p,by,dealt,bulletZone,skill);
    if(p===player && !p.hp) report.show(match?.round);
  }
  const zone=bulletZone??'body';
  const facing=p===player?yaw:p.group.rotation.y;
  const angle=Math.atan2(by.x-p.x,by.z-p.z);
  const side=contact ? (contact.x-p.x)*Math.cos(facing)-(contact.z-p.z)*Math.sin(facing)
    : Math.random()<.5?-.14:.14;
  const clip=zone==='legs'?(side>0?'HitLegR':'HitLegL'):zone==='head'?'HitHead':'HitBody';
  p.model.reaction.play(clip,p.hp?null:incoming(p,by,facing));
  if(p===player) {
    hurt=1;
    flinch=zone==='head'?.14:zone==='body'?.072:-.045;
    tilt=Math.sin(angle-facing)*.09;
    if(p.hp && !player.model.scene.visible) {
      const x=Math.sin(angle-facing)*.21*viewCamera.aspect;
      const y=zone==='head'?.21:zone==='body'?-.095:-.24;
      closeSparks.burst(new T.Vector3(x,y,-.55),zone,0,.14);
    }
  }
  if(p!==player || player.model.scene.visible || !p.hp) {
    const leg=zone==='legs'?side:0;
    const offset=zone==='body'?.25:.17;
    const surface=contact || new T.Vector3(
      p.x+offset*Math.sin(angle)+leg*Math.cos(facing),
      feet(p)+(zone==='head'?1.68:zone==='body'?1.25:.47)-p.duck*(zone==='legs'?.21:.44),
      p.z+offset*Math.cos(angle)-leg*Math.sin(facing));
    sparks.burst(surface,zone,angle);
  }
  if(by===player) hit=.19;
  if(p.hp>0) return;
  radio.onDeath(p);
  voices.onDeath(p);
  skills.onDeath(p);
  skills.breakAlloy(p);
  p.endCast?.();
  p.dead=2.5;
  p.kit.mythGesture=null;
  p.kit.flight=0;
  endDash(p);
  p.rise=Math.min(0,p.rise);
  if(p===player) caster.cancel();
  p.remote=null;
  pointFor(p,'death');
  const enemy=by.team!==p.team;
  if(enemy) pointFor(by,'kill');
  else p.stats.deaths++;
  reportLoss(alive(p.team),p,elapsed);
  adjustConfidence(p,-.28);
  if(enemy) adjustConfidence(by,.32);
  if(order?.calls) {
    const opposition=order.calls[1-p.team];
    opposition.enemyCount--;
    opposition.reports.delete(p.slot);
  }
  if(order?.calls && enemy) {
    const seen=by.brain?.tracks.get(p.slot);
    if(seen?.kind==='sight' && elapsed-seen.time<.3)
      disengage(by,seen,elapsed,navigationMap(by,skills,arena),roster);
  }
  spotting.forget(p);
  for(const bot of roster) if(bot.brain) bot.brain.tracks.delete(trackKey(bot,p));
  if(p===player) {
    held=false;
    startDeathCamera();
  }
  if(match?.phase==='live' && objective.winner===null) announcer.onDeath(roster,p,objective);
  objective?.drop(p);
  p.showCase?.(false);
  if(defuse) drops.onDeath(p);
  clearArmor(p);
  if(enemy) {
    if(tdm) by.kills++;
    else {
      const bonus=rewardKill(by);
      if(by===player) notify('Hạ đối thủ  +'+money(bonus));
    }
    voices.elimination(by,bulletZone,match?size:0,skill,p);
  }
  feed.add(by,p,zone,skill);
  if(enemy && tdm) {
    tdm.kill(by.team);
    if(!tdm.finished)markPort();
    if(tdm.live) return;
    held=drag=false;
    keys.clear();
    board.hide();
    portHud.close();
    scope.update(false);
    caster.cancel();
    if(tdm.finished) {
      report.show();
      ending=1.35;
      state='finishing';
    } else {
      report.clear();
      const {weapons}=portStages[tdm.phase];
      portSkins.load(weapons);
      portSounds(weapons,roster.map(p=>p.hero));
      audio.play('countdown');
    }
  }
}

function fire(p,repeat=false) {
  if(!p.hp || p.kit.channel || p.kit.dash || p.remote || (p===player && caster.active) || !fireGun(p,repeat)) return false;
  p.shield=0;
  return true;
}

const surfaceRay=new T.Raycaster(),eyeRay=new T.Raycaster();
surfaceRay.firstHitOnly=eyeRay.firstHitOnly=true;
let firstShotBox=0;
// Temple's render mesh includes tapered pillars and the raised floor. Its
// rectangular navigation bounds would otherwise close visible gaps. Keep
// testing temporary skill walls and the authored cover boxes on GLB maps.
function coverDistance(cast,surface) {
  let closest=surface?.distance??Infinity;
  for(let i=firstShotBox;i<wallBoxes.length;i++) {
    if(intersectCover(cast.ray,wallBoxes[i],point)) closest=Math.min(closest,point.distanceTo(cast.ray.origin));
  }
  return closest;
}
const ray=surfaceRay.ray, point=new T.Vector3();
function melee(p,strike) {
  if(handsBusy(p)) return;
  const angle=p===player?yaw:p.group.rotation.y;
  const steep=p===player && Math.abs(pitch)>.95;
  let closest=strike.range, victim;
  for(const q of roster) {
    if(steep||q.kit.cocoon||q.team===p.team||!q.hp||q.shield||Math.abs(feet(q)-feet(p))>1.6) continue;
    const d=distance(p,q);
    const facing=(p.x-q.x)*Math.sin(angle)+(p.z-q.z)*Math.cos(angle);
    if(d<=closest && facing>=strike.arc*d && arena.open(p,q)) {
      closest=d;
      victim=q;
    }
  }
  if(!steep) for(const shell of skills.objects) {
    if(shell.kind!=='cocoon'||!shell.hp||shell.owner.team===p.team || Math.abs(feet(p)-shell.y)>1.6) continue;
    const d=distance(p,shell),facing=(p.x-shell.x)*Math.sin(angle)+(p.z-shell.z)*Math.cos(angle);
    if(d<=closest+.6 && facing>=strike.arc*d && arena.open(p,shell)) {
      skills.hitObject(shell,knifeDamage(strike,p,shell.target,angle+Math.PI),p.team);
      return;
    }
  }
  if(victim) damage(victim,p,knifeDamage(strike,p,victim,victim===player?yaw:victim.group.rotation.y));
  else if(p===player) {
    syncCamera();
    // Reach is always measured from the player, even in the chase camera.
    ray.origin.copy(eye);
    ray.direction.set(0,0,-1).applyEuler(new T.Euler(pitch,yaw,0,'YXZ'));
    const hit=surfaceRay.intersectObject(architecture,true)[0];
    if(hit && hit.distance<=strike.range) {
      marks.place(hit,strike.kind,camera,p.motion);
      audio.play('cut',3);
    }
  }
}

function shoot(heavy=false,repeat=false) {
  if(state!=='play'||!player.hp||player.kit.cocoon||handsBusy(player)||player.kit.dash||caster.active||player.remote||match?.buying||objective?.worker===player) return;
  if(player.motion.slot===3) {
    if(!player.kit.stun && player.motion.attack(heavy)) player.shield=0;
    return;
  }
  if(heavy||!fire(player,repeat)) return;
  syncCamera();
  traceShot(player,camera,recoil,scope.active);
}

// Bots choose where to aim. The gun, camera ray, cover and hit boxes then
// determine the actual hit in exactly the same way as for a human.
const scatter=new T.Quaternion(),errorRotation=new T.Euler();
function traceShot(shooter,lens,kick,scoped,error,range) {
  ray.origin.copy(lens.position);
  // Bullet dispersion should never jerk a spectator's camera sideways.
  const orientation=error?scatter.setFromEuler(errorRotation.set(
    lens.rotation.x+Math.atan2(error.vertical,range),lens.rotation.y-Math.atan2(error.lateral,range),0,'YXZ')):lens.quaternion;
  ray.direction.set(0,0,-1).applyQuaternion(orientation);
  const gun=currentGun(shooter);
  kick.fire(gun.id,scoped,ray.direction,orientation,Math.random,shooter.kit);
  const surface=surfaceRay.intersectObject(architecture,true)[0];
  let closest=Math.min(coverDistance(surfaceRay,surface),skills.barrierDistance(ray.origin,ray.direction)), victim, zone, contact;
  for(const p of roster) {
    if(p===shooter || !p.hp || p.kit.cocoon || (p.team===shooter.team && !shooter.kit.paranoia)) continue;
    const impact=p.hitZones(ray,closest);
    if(!impact) continue;
    closest=impact.d;
    victim=p;
    zone=impact.zone;
    contact=impact.point;
  }
  const device=skills.intersect(ray,closest);
  // Measure to the impact from the shooter, independent of the chase camera offset.
  const origin=shooter===player?eye:lens.position;
  if(device) {
    if(skills.separated(origin,ray.at(device.d,point))) return;
    const meters=origin.distanceTo(ray.at(device.d,point));
    skills.hitObject(device.o,damageAt(gun,meters).body,shooter.team);
    return;
  }
  // A visible shoulder can be hit even when the target's centre is hidden.
  // A chase camera still needs a clear line from the eyes to that exact hit.
  if(victim && shooter===player && lens.position.distanceToSquared(eye)>.0001) {
    eyeRay.set(eye,point.subVectors(contact,eye).normalize());
    const obstruction=eyeRay.intersectObject(architecture,true)[0];
    if(coverDistance(eyeRay,obstruction)<eye.distanceTo(contact)-.001) return;
  }
  if(victim) {
    if(skills.separated(origin,contact)) return;
    const value=damageAt(gun,origin.distanceTo(contact))[zone];
    damage(victim,shooter,value*(victim.team===shooter.team?.3:1),zone,contact);
  } else if(surface && surface.distance<=closest+.001) marks.place(surface,shooter.motion.slot,lens);
}

function aim(dx,dy) {
  if(bombCamera && objective.winner===null) return bombCamera.turn(dx,dy);
  if(scope.active) {dx*=.25;dy*=.25;}
  if(!player.hp) return;
  if((player.hero==='Scout'||player.hero==='Speare'||player.hero==='Coda') && player.kit?.channel) return;
  yaw-=dx*.0022;
  pitch=T.MathUtils.clamp(pitch-dy*.0022,-1.35,1.35);
}
const axis=(right,left)=>Number(keys.has(right))-Number(keys.has(left));
function restoreWeapon(p) {
  p.motion.equip(p.guns[1]?1:p.guns[2]?2:3,true);
}
function stowTerminal(p) {
  if(!p.disarming) return;
  const {slot}=p.disarming;
  p.disarming=null;
  if(p.hp && p.motion.slot===4) p.motion.equip(slot,true);
}
function operate(p,dt) {
  if(handsBusy(p)) return false;
  const starting=objective.worker!==p;
  const before=starting?0:objective.progress;
  const result=objective.hold(p,dt,p===player?yaw:p.group.rotation.y);
  if(!result) return false;
  if(starting && result==='defuse') {
    p.disarming={slot:p.motion.slot,start:objective.progress-dt};
    p.motion.equip(4,true);
    audio.play(objective.half?'defuseHalf':'defuseStart',0,p===player?null:p);
  }
  if(result==='plant') {
    if(p.motion.slot!==4) p.motion.equip(4,true);
    plantSounds(before,objective.progress,name=>audio.play(name,0,p===player?null:p));
  }
  if(result==='planted') {
    p.combat.plants++;
    if(p===player) tasks?.add('bomb');
    pointFor(p,'plant');
    restoreWeapon(p);
    if(p===player) radar.emit('bomb');
    audio.play('deploy',0,objective.position);
    audio.announce('planted');
    if(solo) {
      changeTeam(player,0);
      keys.delete('Digit4');
      keys.delete('Numpad4');
      notify('Đã chuyển sang đội thủ');
    }
  }
  if(result==='defused') {
    stowTerminal(p);
    p.combat.defuses++;
    if(p===player) tasks?.add('bomb');
    pointFor(p,'defuse');
    if(p===player) radar.emit('bomb');
    audio.play('defused',0,objective.position);
  }
  return true;
}
const usingCase=()=>keys.has('Digit4')||keys.has('Numpad4');
function swayGrip(p,rig,amount) {
  const native=p.model.scene.userData.deform?.viewSway;
  if(native) native(rig,amount);
  else swayWeapon(rig,p.model.phase,amount);
}

function control(dt) {
  advanceJump(player,dt,audio);
  arena.separate(player);
  const disabled=player.kit.channel || player.kit.stun>0 || player.kit.pulling || player.kit.dash;
  if(disabled) objective?.interrupt(player);
  const working=!disabled && !player.remote && !caster.active && defuse && !player.height && !match?.buying && usingCase() && operate(player,dt);
  const speed=gait(player,keys,dt,working);
  const x=player.x,z=player.z;
  const dx=axis('KeyD','KeyA'), dz=axis('KeyS','KeyW');
  if(player.remote?.kind==='drone' && !disabled) skills.drive(player.remote,dt,dx,dz);
  if(!working) moveAgent(player,arena,dx*Math.cos(yaw)+dz*Math.sin(yaw),dz*Math.cos(yaw)-dx*Math.sin(yaw),speed,dt);
  aim(axis('ArrowRight','ArrowLeft')*700*dt,axis('ArrowDown','ArrowUp')*700*dt);
  const travel=Math.hypot(player.x-x,player.z-z);
  bob=swayStrength(bob,player.height?0:travel/dt,player.duck,dt);
  footsteps(player,travel,!player.height && travel>3*dt,audio);
  recoil.advance(dt,player.height?6.6:travel/dt);
  player.model.update(dt,player.height?0:travel/dt,player.duck,!!caster.active || handsBusy(player),localTravel(player.x-x,player.z-z,yaw));
  const strike=caster.active?null:advanceWeapon(player,dt);
  caster.update(dt,yaw,pitch);
  if(!working && held && currentGun(player)?.mode==='auto') shoot(false,true);
  if(strike && !disabled && !working) melee(player,strike);
  inspect.advance(player.motion,dt,scope.active || working || disabled || caster.active || player.remote || handsBusy(player));
  const impulse=Math.max(0,(hurt-.38)/.62);
  hands.rotation.set(flinch*impulse,0,tilt*impulse);
  swayGrip(player,hands,bob);
  if(caster.active?.gesture.lowering) hands.position.y-=.37*caster.active.gesture.dip;
  syncCamera();
}

// TDM patrols continue through lanes and spawn approaches when no one is
// visible or audible. A route never points at an unseen live actor.
function patrolPoint(p) {
  const patrol=arena.patrol;
  const index=(p.brain.patrol+p.slot*3+4*p.team)%patrol.length;
  const [x,z]=patrol[index];
  if(Math.hypot(p.x-x,p.z-z)<.55) p.brain.patrol++;
  return {x,z};
}

function steer(p,point,dt,combat=false) {
  if(!point || distance(p,point)<.001) return;
  turnToward(p,angleTo(p,point),dt,combat);
}

function fight(p,target,plan,dt,map,spray) {
  const shot=spray?suppress(p,spray,dt,arena):engage(p,target,plan,dt,map,arena,elapsed);
  if(!shot || !fire(p,shot.gun.mode==='auto')) return;
  const error=shot.error||botShot(p,target,shot.gun,elapsed,shot.speed);
  syncBotEyes(p);
  p.recoil.speed=shot.speed;
  traceShot(p,p.eyes,p.recoil,p.scoped,error,shot.range);
}

function attackDevice(p,dt,mode,map,rescue) {
  if(!p.guns[p.motion.slot]?.ammo || p.motion.reloading) return false;
  const o=rescue||inspectDevice(p,skills,map,elapsed,dt,mode);
  if(!o) return false;
  moveBot(p,arena,0,0,dt);
  if(aimDevice(p,o,dt) && fire(p,currentGun(p)?.mode==='auto')) {
    syncBotEyes(p);traceShot(p,p.eyes,p.recoil,p.scoped);
  }
  return true;
}

// A bot uses its own hand rig while the ability resolves. Its gun is
// holstered until the wrist and finger release has finished.
function bindBotCast(p) {
  p.pose=holdDevice(p.model.scene);
  p.endCast=()=>{
    if(!p.action) return;
    p.action.gesture.restore();
    p.pose(null);
    p.motion.equip(p.action.slot,true);
    p.action=null;
  };
}
// Bots finish equipping before they throw. Spend the charge and play the
// voice at release only if the bot can still use the skill.
function botSkills(skills) {
  return {...skills,cast(p,key,yaw,pitch,buying=false,target) {
    if(p.hero==='Warden' && key==='Q' && skills.owned(p,'interceptor')) return skills.cast(p,key,yaw,pitch,buying);
    if(p.hero==='Vitra' && key==='E' && skills.owned(p,'anchor')) return skills.cast(p,key,yaw,pitch,buying);
    if(p.hero==='Amore' && key==='E' && skills.owned(p,'perfume')) return skills.cast(p,key,yaw,pitch,buying);
    if(p.action || handsBusy(p) || !p.kit[key] || p.kit.stun || p.kit.suppressed || (key==='X' && p.kit.X<full(p))) return false;
    const kind=kindOf(p,key);
    if(!usesDevice(kind)) return skills.cast(p,key,yaw,pitch,buying,target);
    const gesture=castMotion(kind,p);
    gesture.commit();
    // Lock the aim point at wind-up. Only a self-tether needs a live actor.
    if(target && target!==p) target={x:target.x,z:target.z};
    skills.equipCue(p,kind);
    p.action={kind,key,gesture,yaw,pitch,target,slot:p.motion.slot};
    return true;
  }};
}
function showCast(pose,p,dt) {
  const {kind,gesture}=p.action;
  pose(kind,p.team,dt,gesture.sample());
}
function advanceCast(p,dt) {
  if(!p.action) return false;
  const {kind,gesture,key,yaw,pitch,target}=p.action;
  const lowering=gesture.lowering;
  if((!p.kit.channel && (p.kit.suppressed || p.kit.stun)) ||
     !gesture.advance(dt,()=>skills.cast(p,key,yaw,pitch,match?.buying,target))) {
    p.endCast();
    return false;
  }
  if(kind!=='smoke' && kind!=='coldSmoke' && kind!=='barrage') {
    if(kind==='cocoon'||kind==='surge'||kind==='aftershock') {
      p.group.rotation.y=yaw;
      p.pitch=pitch;
      p.brain.turn=0;
    } else {
      turnToward(p,yaw,dt,true);
      p.pitch=T.MathUtils.damp(p.pitch,pitch,14,dt);
    }
    p.chest.rotation.x=p.pitch*.7;
  }
  if(gesture.lowering) {syncBotEyes(p);return true;}
  if(lowering) {p.motion.reset();p.motion.onEquip(2);}
  p.model.update(dt,0,p.duck);
  showCast(p.pose,p,dt);
  syncBotEyes(p);
  return true;
}
function deployBot(p,dt,runner) {
  if(advanceCast(p,dt)) return;
  const task=order.assignments.get(p),x=p.x,z=p.z;
  if(p.team) {
    stageAttacker(p,arena,roster,match.seconds,dt,audio,p===runner?objective.position:null);
  } else if(guardPost(p,task,arena,roster,match.seconds,dt)) {
    prepareDefense(p,task,p.castSkills,dt);
  }
  const travel=Math.hypot(p.x-x,p.z-z);
  p.group.position.set(p.x,feet(p),p.z);
  syncBotEyes(p);
  p.bob=swayStrength(p.bob,travel/dt,p.duck,dt);
  advanceWeapon(p,dt,travel/dt,localTravel(p.x-x,p.z-z,p.group.rotation.y));
}
function bot(p,dt) {
  advanceJump(p,dt,audio,p);
  arena.separate(p);
  p.group.position.set(p.x,feet(p),p.z);
  if(advanceCast(p,dt)) return;
  if(p.kit.stun || p.kit.pulling) objective?.interrupt(p);
  if(p.kit.pulling || p.kit.dash) {
    p.group.position.set(p.x,feet(p),p.z);
    syncBotEyes(p);advanceWeapon(p,dt);return;
  }
  const map=navigationMap(p,skills,arena);
  const mission=defuse?missionFor(p,order,objective,player,roster,map,elapsed,remaining()):signalFor(p,null,elapsed)?.goal;
  avoidDanger(p,skills,map,roster,objective,mission,elapsed,remaining());
  if(p.brain.escape && p.motion.slot===4) restoreWeapon(p);
  const working=defuse && shouldWork(p,objective,mission,elapsed,remaining()) && operate(p,dt);
  posture(p,working,dt);
  p.scoped=false;
  if(working) p.pitch=T.MathUtils.damp(p.pitch,-.58,12,dt);
  p.recoil.advance(dt,0);
  p.chest.rotation.x=working?-.58*p.duck:p.pitch*.7;
  if(working) {
    p.plan=0;
    p.target=null;
    p.bob=0;
    p.stride=0;
    syncBotEyes(p);
    advanceWeapon(p,dt);
    return;
  }
  const {target,plan,mode,rushing,clue,push,spray,rescue}=chooseAction(p,order,objective,mission,map,roster,spotting,elapsed,remaining(),dt);
  if(p.action || p.kit.dash || p.kit.pulling) {syncBotEyes(p);return;}
  if(p.remote) {syncBotEyes(p);advanceWeapon(p,dt);return;}
  const oldX=p.x,oldZ=p.z;
  p.aimingDevice=!target && !plan && !rushing && !clue?.sound && !handsBusy(p) && attackDevice(p,dt,mode,map,rescue);
  if(target || spray) fight(p,target,plan,dt,map,spray);
  else if(plan) {
    steer(p,plan.watch,dt,true);
    retreat(p,plan,dt,arena);
  } else if(!p.aimingDevice) navigate(p,push||mission,dt,mode,clue,map,arena,roster,order,objective,elapsed,remaining(),patrolPoint);
  p.target=target?trackKey(p,target):null;
  p.group.position.set(p.x,feet(p),p.z);
  const travel=distance(p,{x:oldX,z:oldZ});
  const speed=travel/dt;
  p.bob=swayStrength(p.bob,p.height?0:speed,p.duck,dt);
  syncBotEyes(p);
  footsteps(p,travel,!p.height && speed>3,audio,p);
  const strike=advanceWeapon(p,dt,speed,localTravel(p.x-oldX,p.z-oldZ,p.group.rotation.y));
  if(strike && !p.kit.stun) melee(p,strike);
}

// Instant skills accent the current grip without delaying firing or changing aim.
const accents={reflect:[-.12,.16],anchor:[.14,-.14],dash:[.16,.12],};
function accent(p,node,direction) {
  if(!p.pulse) return;
  const {age,kind}=p.pulse,[dip,roll]=accents[kind];
  const amount=direction*Math.sin(Math.PI*age/.4)**2;
  node.rotation.x+=dip*amount;
  node.rotation.z+=roll*amount;
}
function animateHits(dt) {
  for(const p of roster) {
    p.model.reaction.update(dt);
    if(p.lightGesture && (!p.hp || p.action || p.remote || (p===player && caster.active) ||
        p.motion.slot===4 || p.motion.lowering || (p.motion.active && !p.motion.active.endsWith('Hold')) ||
        p.kit.lightAge>=.62)) p.lightGesture=null;
    if(p.pulse && (!p.hp || (p.pulse.age+=dt)>.4)) p.pulse=null;
  }
}

function advancePhase(dt) {
  const next=match.advance(dt);
  if(next==='buy') {
    state='play';
    reset();
  } else if(next==='live') {
    report.clear();
    arena.setGates(null);
    for(const p of roster) {releaseBuy(p,order.assignments.get(p));p.endCast?.();}
    barriers.show(false,player,roster);
    announcer.barrierDown();
    if(state==='shop') {
      shop.close();
      state='play';
      $('#hud').hidden=false;
      // The browser may require a new click after the shop releases pointer lock.
      clickToAim=true;
      try {canvas.requestPointerLock()?.catch(()=>{});} catch {}
    }
    keys.delete('Space');
    held=false;
    audio.play('lock',0);
    notify('Rào đã mở!');
    // Receipts can still be refunded until the buy phase ends.
    tasks.add('spend',player.spent);
  }
}

function advancePort(dt) {
  const before=Math.ceil(tdm.seconds);
  if(tdm.advance(dt)) {
    for(const p of roster)p.motion.clearFirearms();
    portSkins.trim();
    reset();
    audio.play('lock',0);
  } else if(Math.ceil(tdm.seconds)<before) audio.play(tdm.seconds<=1?'countdownLast':'countdown');
}
function tick(dt) {
  announcer.advance(dt);
  voices.advance(dt);
  if(tdm?.seconds) {radio.close();advancePort(dt);return;}
  if((state==='play'||state==='shop' && match?.buying) && match?.phase!=='break' && !portHud?.picking)
    radio.tick(dt,order,objective,elapsed,match?.buying,spotting.reports(player.team));
  animateHits(dt);
  // Dead actors skip control and bot AI, but gravity must run even during
  // the end-of-round camera. Bot skeletons live inside a translated group.
  for(const p of roster) if(!p.hp && (p.height || p.rise)) {
    advanceJump(p,dt,p===player?audio:undefined);
    (p.group??p.model.scene).position.y=feet(p);
  }
  marks.update(dt);
  brass.update(dt);closeBrass.update(dt);
  if(state==='finishing') {
    drops.update(dt,player);
    if(!player.hp) player.dead=Math.max(0,player.dead-dt);
    hurt=Math.max(0,hurt-dt*2.2);
    hit-=dt;
    ending-=dt;
    if(ending<=0) pause(true);
    return;
  }
  const intermission=match?.phase==='break';
  if(!match?.buying && !intermission) elapsed+=dt;
  if(intermission) skills.tickHandActions(dt);
  else skills.tick(dt,match?.buying);
  if(state==='finishing' || tdm?.seconds) return;
  const planted=objective?.site;
  const fuse=objective?.fuse;
  if(defuse && !objective.site) {
    for(const p of roster) {
      p.lastPosition??={};
      p.lastPosition.x=p.x;
      p.lastPosition.z=p.z;
    }
  }
  hurt=Math.max(0,hurt-dt*2.2);
  hit-=dt;
  feed.advance(dt);
  toastTime-=dt;
  if(match?.buying && order.stagingChanged) {
    prepareBuy(order,roster,arena);
    order.stagingChanged=false;
  }
  const runner=match?.buying && caseRunner(roster,objective,player,match.seconds);
  const pickup=drops.update(dt,player,state==='play' && objective?.worker!==player);
  if(pickup) notify(pickup);
  for(const p of roster) {
    if(!p.hp) {
      p.dead-=dt;
      if(!defuse && p.dead<=0) {
        skills.onRespawn(p);
        spawn(p,true);
      }
      continue;
    }
    p.cooldown=Math.max(0,p.cooldown)-dt*rate(p);
    p.motion.boltRate=p.model.motion.boltRate=rate(p);
    p.shield=Math.max(0,p.shield-dt);
    if(p.kit.cocoon) {
      objective?.interrupt(p);
      p.scoped=false;
      if(p===player) {
        held=drag=false;
        caster.cancel();scope.update(false);syncCamera();
      } else {
        p.endCast?.();syncBotEyes(p);
      }
      p.model.update(dt,0,p.duck);
    } else if(p===player) {
      if(portHud?.picking && !arena.inBase(p)) portHud.close();
      if(!portHud?.picking) control(dt);
    }
    else if(match?.buying) deployBot(p,dt,runner);
    else if(intermission) {
      posture(p,false,dt);
      p.chest.rotation.x=0;
      p.scoped=false;
      p.recoil.advance(dt,0);
      p.bob=0;
      syncBotEyes(p);
      advanceWeapon(p,dt);
    } else bot(p,dt);

    if(p.disarming && objective.worker!==p) stowTerminal(p);
    if(p.motion.slot===4) p.animateCase?.(dt);
    if(tdm?.seconds || (state!=='play' && state!=='shop')) return;
    if(defuse && !intermission && objective.winner!==null) break;
  }
  spotting.update(roster,canSee,dt,match?.buying);
  if(!defuse) return;
  if(match && !match.buying && !intermission) for(const team of [0,1]) {
    directTeam(order,team,alive(team),spotting.reports(team),objective,elapsed,remaining(),seesCase);
  }
  if(intermission) {advancePhase(dt);return;}
  const taken=objective.pickup(roster);
  if(taken===player) {
    notify('Đã nhặt bom  ·  '+keyLabel('Digit4'));
    audio.play('catch',0);
  }
  if(match?.buying) {
    advancePhase(dt);
    return;
  }
  objective.advance(planted?dt:0,roster,remaining(),solo);
  if(planted && objective.winner===null && fusePulse(fuse,objective.fuse)) audio.play('beep',0,objective.position);
  if(objective.winner!==null) {
    radio.reset();
    if(objective.bombResult==='bomb-detonated') {audio.play('boom',0,objective.position);hurt=1;}
    skills.endRound();
    if(match) {
      report.show(match.round);
      finishCalls(order,objective.winner,objective.site);
      if(match.phase==='live' && objective.winner===player.team) tasks.add('wins');
      match.award(objective.winner,roster,player,objective);
      if(match.phase==='break')checkpoint();
    } else score[objective.winner]=1;
    announcer.finishRound(roster,objective,match?.round,match?.switchRound);
    if(match?.phase==='break') {
      caster.cancel();
      for(const p of roster) {
        endDash(p);
        if(p.action) p.endCast();
      }
      player.remote=null;
      for(const p of roster) if(p.hp && p.motion.slot===4) restoreWeapon(p);
      return;
    }
    scope.update(false);
    state='finishing';
    ending=Math.max(1.35,announcer.duration);
    held=drag=false;
    keys.clear();
  }
}

const zonesActive=()=>match?.phase!=='break' && state!=='finishing' && state!=='end';
const castPoint=new T.Vector3(),castScreen=new T.Vector3();
function visibleCast(o) {
  const pov=following||player;
  if(!pov.hp || pov.kit.flash || pov.remote?.kit?.flash || !skills.detectable(o,pov.team,camera.position)) return false;
  // Test a smoke against other cover, never against its own shell.
  if(o.kind==='rift' && !o.barrier) seamPoint(o,castPoint);
  else if(o.box) o.box.getCenter(castPoint);
  else castPoint.set(o.x,o.y+(o.kind==='smoke'?.45:.08),o.z);
  castScreen.copy(castPoint).project(camera);
  return Math.max(Math.abs(castScreen.x),Math.abs(castScreen.y),Math.abs(castScreen.z))<=1 &&
    !skills.covered(camera.position,castPoint) && !skills.blocked(camera.position,castPoint,pov,o);
}
function hud(preview,dt) {
  board.update(match?.score || score,match?.round??tdm?.phase??1);
  $('#hud').classList.toggle('redLeft',player.team===1);
  if(!solo) showScoreStrip(objective,skills.objects);
  const intermission=match?.phase==='break';
  const clock=match?.buying || intermission?match.seconds:remaining();
  const time=Math.ceil(clock);
  if(tdm) {
    portHud.update(player.hp && arena.inBase(player));
    barriers.update(elapsed);
  } else showClock(time,!!objective?.site && !intermission && state!=='finishing');
  const pov=following||player;
  radar.draw(pov,roster,following?following.group.rotation.y:yaw,objective,match?.buying,spotting.contacts(player.team),zonesActive()?skills.objects:[],skills.pings,skills.blasts,visibleCast,preview,dt);
  const points=t=>match?match.score[t]:defuse?alive(t).length:tdm.kills[t];
  write($('#blue'),points(player.team));
  write($('#orange'),points(1-player.team));
  const roundLabel=intermission?'VÁN TIẾP THEO':match?.buying?'MUA ĐỒ · VÁN '+round:
    match&&(!objective.site||state==='finishing')?'VÁN '+round+(match.overtime?' · OVERTIME':' · ĐẾN '+match.winTarget):null;
  const mission=match&&clickToAim?'Nhấp vào sân để ngắm':match?.buying?
    (player.team && !objective.carrier?'Chạy qua bom để nhặt':'Mua đồ trước khi rào mở'):null;
  caseView?.update(solo,roundLabel,mission);
  if(defuse) {
    $('#task').toggleAttribute('hidden',!!bombCamera);
    $('#hud footer').toggleAttribute('hidden',!!bombCamera);
  }
  if(match) {
    if($('#hud').dataset.phase!==match.phase) $('#hud').dataset.phase=match.phase;
    $('#buyKey').toggleAttribute('hidden',!match.buying);
    if(match.buying) {
      barriers.update(match.seconds);
      if(state==='shop') shop.setTime(time);
    }
    $('#result').toggleAttribute('hidden',!intermission && state!=='finishing');
    if(intermission || state==='finishing') {
      const won=objective.winner===player.team;
      $('#result').dataset.won=won;
      write($('#outcome'),won?'Thắng ván '+round:'Thua ván '+round);
      const bonus=match.nextBonus[player.team];
      let payout=match.reward?'+'+money(match.reward)+(bonus?' · +'+money(bonus)+' ván sau':''):'';
      if(intermission && (match.overtime || match.suddenDeath))
        payout=(match.overtime?'Overtime':'Ván quyết định')+' · '+money(suddenDeathCash)+' · 5 điểm ulti';
      else if(intermission && !match.ranked && match.round+1===match.switchRound)
        payout='Đổi phe · '+money(pistolCash)+' · 3 điểm ulti';
      write($('#why'),objective.reason+(payout?' · '+payout:''));
      write($('#nextRound'),intermission?'Ván tiếp theo sau '+time+' giây':'Kết thúc trận');
    }
  }
  showVitals(pov);
  if(defuse && $('#cash').dataset.value!==String(pov.cash)) {
    $('#cash').dataset.value=pov.cash;
    write($('#cash'),money(pov.cash));
  }
  const item=player.hp && objective?.worker!==player && drops.hovered(player,camera);
  const retrieve=player.hp && match?.buying && skills.recallable(player,camera,item);
  const tether=player.hp && skills.tetherFor(player);
  $('#pickup').classList.toggle('tetherWindow',!!tether);
  if(tether) $('#pickup').style.setProperty('--remaining',Math.max(0,1-tether.age/effectDuration.tether));
  const use='['+keyLabel('KeyF')+'] ';
  write($('#pickup'),tether?use+'Kéo '+(tether.target===player?'về neo':tether.target.name+' về neo')+' · '+Math.ceil(tether.target.kit.tether)+'s':retrieve?use+'Thu hồi '+agents[player.hero][retrieve.key].name:item?use+guns[item.id].name+'  ·  '+item.ammo+' / '+item.reserve:'');
  write($('#toast'),toastTime>0?toast:'');
  showWeapon(pov,!!(caster.active || pov.remote));
  $('#cross').classList.toggle('hit',hit>0);
  $('#cross').toggleAttribute('hidden',!!caster.active?.map||!!pov.kit.cocoon||!pov.hp||scope.active||state==='finishing');
  $('#damage').style.opacity=bombCamera?0:pov.hp?hurt*.55:.28;
  const notice=$('#notice');
  notice.classList.toggle('spectating',!!following || !!bombCamera);
  if(bombCamera) write(notice,objective.winner===null?'Đang xem bom · Rê chuột để xoay':'');
  else if(following) write(notice,'Đang xem · '+following.name+
    (alive(player.team).length>1?'　LMB › Tiếp　RMB ‹ Trước':''));
  else if(player.hp || tdm?.seconds || state==='finishing') write(notice,'');
  else write(notice,defuse?'Bạn đã bị hạ. Chờ ván sau nhé.':'Hồi sinh sau '+Math.ceil(player.dead)+' giây');
}

const animating=()=>state==='play'||state==='finishing'||(state==='shop' && match?.buying);
function frame(now) {
  const raw=Math.max(0,(now-previous)/1000);
  const frameTime=Math.min(raw,.5);
  previous=now;
  if(animating()) {
    const before=match?.buying?match.seconds:0;
    // Don't stretch the shop or break when rendering falls below 2 fps.
    if(raw>frameTime && tdm?.seconds) advancePort(raw-frameTime);
    if(raw>frameTime && (match?.buying || match?.phase==='break')) advancePhase(raw-frameTime);
    const steps=frameSteps(frameTime,30);
    for(let i=0;i<steps && animating();i++) tick(frameTime/steps);
    if(state==='end') return;
    if(match?.buying) {
      const cue=barrierCue(before,match.seconds);
      if(cue) audio.play(cue);
    }
    if(!player.hp) deathCamera(frameTime);
    // Keep a visible impact frame even when several simulation ticks are due.
    if(lab || temple) architecture.userData.animate(now/1000);
    if(quarters) architecture.userData.animate(now/1000,camera);
    sparks.update(Math.min(frameTime,.09));
    closeSparks.update(Math.min(frameTime,.09));
    const pov=following||player;
    const preview=visual.update(skills,pov,camera,frameTime,caster.active,pov.remote,match?.buying,zonesActive());
    hud(preview,frameTime);
  }
  for(const p of roster) {
    // Apply the skill dip before the body locks its weapon to the hand.
    accent(p,p.chest,1);
    const body=p.model.scene.userData.deform;
    body?.pose?.(animating()?frameTime:0,p.motion,p.duck,p.height,p===player?caster?.active:p.action,
      objective?.worker===p && !objective.site?objective.progress:0,p.kit?.calm,p.kit?.dash,p.kit,p.remote);
  }
  renderer.clear();
  for(const p of roster) p.model.reaction.apply();
  const eye=following||player;
  caseView?.connect(view,camera,viewCamera,eye,observer);
  visibility.prepare(camera,roster,following);
  for(const p of roster)if(p.group?.visible)weaponDraw.hide(p.model.scene);
  // Paranoia changes friend/foe recognition for the observer only.
  if(outlines && !match?.buying && !visual?.insideStatic) {
    for(const p of roster) if(enemyFor(eye,p) && p.group?.visible!==false) outlines.add(p.model.scene);
    visual.markUtilities(outlines,eye);
  }
  const effects=viewKit(eye);
  const limit=eye.hp && limitedSight(eye)?sand.sight:0;
  const coldSight=!!(effects?.cyclone||effects?.mistSight);
  const fogBefore=world.fog;
  if(visual?.insideStatic) world.fog=staticFog;
  let sceneDepth;
  try {
    if(smokePass) sceneDepth=smokePass(world,camera,skills.objects,limit,outlines.enabled,eye.team,coldSight);
    else if(limit) {
      const fog=world.fog,background=world.background;
      const tint=new T.Color(coldSight?0x30566b:0x89542c);
      world.fog=new T.Fog(tint,limit*.58,limit);
      world.background=tint;
      renderer.render(world,camera);
      world.fog=fog;world.background=background;
    } else renderer.render(world,camera);
    outlines?.restore();
    world.fog=fogBefore;
    thermal(eye,match?.buying,limit,sceneDepth,skills.separated,caseView?.groundCase);
  } finally {
    outlines?.restore();
    world.fog=fogBefore;
    weaponDraw.restore();
    visibility.restore();
    for(const p of roster) {p.model.reaction.restore();accent(p,p.chest,-1);}
  }
  audio.hearing(eye.hp && effects?.deaf,eye.hp && effects?.jammed && state==='play',limit>0,state==='play' && eye.hp?effects?.cyclone:0);
  showComms(audio.calls);
  if(!eye.kit?.cocoon && !eye.remote && (following || (player.hp && !player.model.scene.visible)) && !scope.active && state!=='ready') {
    updateGloves(following?observer.hands:hands,eye.kit,animating()?frameTime:0);
    const sliding=!!eye.kit?.dash && !!dashView;
    hands.visible=!following && !sliding;
    hands.matrixWorldAutoUpdate=hands.visible;
    if(observer) observer.hands.matrixWorldAutoUpdate=observer.hands.visible=!!following && !sliding;
    if(dashView) dashView.rig.matrixWorldAutoUpdate=sliding;
    if(sliding) dashView.pose(eye.kit.dash,following?eye.group.rotation.y:yaw);
    renderer.clearDepth();
    const rig=following?observer.hands:hands;
    accent(eye,rig,1);
    alloyCoat(rig,eye.hero==='Bastion'?eye.kit.armor:0,true);
    const restore=eye.kit.mythGesture?showMythHands(rig,eye.kit.mythGesture):
      eye.hero==='Amore'?showCalm(rig,effectDuration.calm-eye.kit.calm):
      eye.hero==='Vitra' && handsBusy(eye)?showVitraHands(rig,'reflect',eye.kit.lightAge):
      handsBusy(eye)?showAlloyHands(rig,alloyAge(eye.kit)):
      eye.lightGesture?showVitraHands(rig,eye.lightGesture.kind,eye.kit.lightAge,eye.lightGesture.recall):null;
    const grip=following?null:inspect.show();
    weaponDraw.hide(rig);
    try {renderer.render(view,viewCamera);} finally {weaponDraw.restore();grip?.();restore?.();}
    accent(eye,rig,-1);
    if(sliding) dashView.rig.visible=false;
  }
  if(eye.hp && effects?.stun) concussion(effects.stun);
  if(animating()) frameId=requestAnimationFrame(frame);
}

function resize() {
  renderer.setSize(innerWidth,innerHeight,false);
  player.aspect=remoteLens.aspect=camera.aspect=viewCamera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  viewCamera.updateProjectionMatrix();remoteLens.updateProjectionMatrix();
  if(!animating()) frame(performance.now());
}

function openPortPicker() {
  radio.close();
  held=drag=false;
  keys.clear();
  scope.update(false);
  clickToAim=true;
  portHud.open();
  if(document.pointerLockElement===canvas) document.exitPointerLock();
}
function choosePortGun(id) {
  if(state!=='play' || !portHud.picking || !player.hp || !arena.inBase(player) || !tdm.equip(player,id)) return;
  player.motion.reset();
  restoreWeapon(player);
  portHud.close();
  markPort();
  audio.play('pickLock');
  requestAim();
}
function resume() {
  if(state==='end') {location.reload();return;}
  audio.start();
  if(state==='ready') {
    announceRound();
    monitorRun(player.runId,()=>state==='play'||state==='shop');
    voices.preload(roster);
  }
  $('#menu').open=false;
  $('#hud').hidden=false;
  state='play';
  clickToAim=!!portHud?.picking;
  previous=performance.now();
  cancelAnimationFrame(frameId);
  frameId=requestAnimationFrame(frame);
  if(!portHud?.picking && !tdm?.seconds) requestAim();
}
function requestAim() {
  clickToAim=false;
  const prompt=()=>{clickToAim=true;notify('Nhấp vào sân để ngắm');};
  try{canvas.requestPointerLock()?.catch(prompt);}catch{prompt();}
};
document.addEventListener('pointerlockchange',()=>{
  // A lock requested on entry can arrive after B has already opened the shop.
  if((state==='shop' || state==='paused' || portHud?.picking) && document.pointerLockElement===canvas) {
    document.exitPointerLock();
    return;
  }
  if(document.pointerLockElement===canvas) clickToAim=false;
  else if(!clickToAim && !portHud?.picking && !tdm?.seconds) pause();
});
document.addEventListener('mousemove',e=>{
  if(state!=='play' || portHud?.picking || tdm?.seconds) return;
  const dx=e.movementX*mouseScale(),dy=e.movementY*mouseScale();
  if(caster.turn(dx,dy,e)) return;
  if(document.pointerLockElement===canvas||drag) aim(dx,dy);
});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onmousedown=e=>{
  if(state!=='play' || portHud?.picking || tdm?.seconds) return;
  audio.start();
  if(clickToAim) {
    clickToAim=false;
    try {canvas.requestPointerLock()?.catch(()=>{});} catch {}
    return;
  }
  if(!player.hp) {
    if(following && (e.button===0 || e.button===2)) {
      e.preventDefault();
      deathCamera(0,e.button===0?1:-1);
    }
    return;
  }
  if(player.remote || player.kit.cocoon) return;
  if(caster.active && (e.button===0||e.button===2)) {caster.click(e,yaw,pitch);return;}
  if(e.button===0||e.button===2){drag=true;held=e.button===0;shoot(e.button===2);}
};
window.onmouseup=()=>drag=held=false;
captureGameShortcuts(()=>state);
window.onkeydown=e=>{
  const code=actionCode(e.code);
  // Physical digits select a line even with remapped weapons. Consume them
  // before held keys, equipment, abilities, the bomb and scoreboard.
  if(state==='play' && player.hp && match?.phase!=='break' && !tdm?.seconds && !portHud?.picking &&
      !e.altKey && !e.ctrlKey && !e.metaKey && radio.input(code,e.code,e.repeat)) {
    e.preventDefault();
    return;
  }
  if(!code) return;
  if(code==='Tab' && !e.altKey && !e.ctrlKey && !e.metaKey && (state==='play'||state==='finishing')) {
    e.preventDefault();
    if(!solo && !e.repeat) board.show(match?.score || score,match?.round??tdm?.phase??1);
    return;
  }
  if(state==='shop' && ['KeyB','Escape'].includes(code) && !e.repeat) {
    if(code==='Escape') {shop.close();report.returnToHud();state='play';pause();}
    else closeShop();
    return;
  }
  if(state!=='play') return;
  if(tdm?.seconds || portHud?.picking) {
    if(e.repeat) return;
    if(code==='Escape') {pause();return;}
    if(tdm.seconds) return;
    if(/^(Digit|Numpad)[1234]$/.test(code)) choosePortGun(tdm.stage.weapons[Number(code.at(-1))-1]);
    if(code==='KeyB' || code==='Enter') choosePortGun(player.guns[1]?.id??player.guns[2]?.id);
    return;
  }
  if(e.repeat && !keys.has(code)) return;
  keys.add(code);
  if(e.repeat) return;
  if(code==='Escape') {pause();return;}
  if(!player.hp || player.kit.cocoon || player.kit.channel || player.kit.dash || (player.kit.stun && !player.remote && !['Space','Digit1','Digit2'].includes(code))) return;
  if(handsBusy(player) && code!=='Space') return;
  const key=code.startsWith('Key')?code.slice(3):null;
  if(skillKeys.includes(key)) {
    if(arena.inBase(player) && !player.remote) {notify('Ra khỏi nhà để dùng kỹ năng');return;}
    if(match?.phase==='break' || objective?.worker===player || (defuse && usingCase())) return;
    held=false;scope.update(false);
    const before=caster.active;
    caster.press(key,yaw,pitch,keys);
    if(caster.active!==before && caster.active?.kind==='cyclone') audio.play('brDial');
    return;
  }
  if(player.remote && code!=='KeyF') return;
  if(code==='KeyF' && !match?.buying && skills.tetherFor(player)) {
    if(!skills.pull(player)) notify(player.kit.suppressed?'Đang bị áp chế':'Điểm neo bị chắn');
    return;
  }
  if(player.remote) return;
  if(code==='KeyF' && match?.buying) {
    const o=skills.recallable(player,camera,drops.hovered(player,camera));
    if(o) {
      skills.remove(o,true);audio.play('catch',0);
      notify('Đã thu hồi '+agents[player.hero][o.key].name);return;
    }
  }
  if(caster.active && ['KeyB','Digit1','Digit2','Digit3','Digit4','Numpad4','KeyF','KeyG','KeyR'].includes(code)) {
    if(caster.active.time) return;
    caster.cancel();
  }
  if(code==='Space') {
    if(objective?.worker!==player && !caster.active?.map) jump(player,audio);
    return;
  }
  if(defuse && match?.phase!=='break' && (code==='Digit4'||code==='Numpad4')) {
    if(objective.carrier===player) player.motion.equip(4,true);
    if(!player.height && !player.rise && objective.action(player)) {
      if(objective.worker && objective.worker!==player) {
        const prior=objective.worker;
        objective.interrupt(prior);stowTerminal(prior);
      }
      operate(player,0);
    }
    held=false;
    return;
  }
  if(defuse && code==='KeyG' && objective.carrier===player && player.motion.slot===4) {
    keys.delete('Digit4');
    keys.delete('Numpad4');
    held=false;
    objective.drop(player,yaw);
    restoreWeapon(player);
    notify('Đã thả bom');
    return;
  }
  if(objective?.worker===player) return;
  if(code==='KeyB') {
    if(tdm) {
      if(arena.inBase(player)) openPortPicker();
      else notify('Chờ hồi sinh để đổi súng');
    } else if(match && !match.buying) notify('Đã hết giờ mua đồ');
    else openShop();
  }
  if(code==='KeyY' && !scope.active && !caster.active && match?.phase!=='break') inspect.begin(player.motion);
  if(code==='KeyR') reload(player);
  if(defuse && code==='KeyG') drops.discard(player,yaw);
  if(defuse && code==='KeyF') {
    const result=drops.collect(player,drops.hovered(player,camera),true,yaw);
    if(result) notify(result);
  }
  if(['Digit1','Digit2','Digit3'].includes(code)) {
    const slot=Number(code.at(-1));
    if(slot===3 || player.guns[slot]!==undefined) player.motion.equip(slot);
    else if(defuse) notify(keyLabel('KeyB')+'  ·  Mua '+(slot===1?'súng chính':'Pistol'));
  }
};
window.onkeyup=e=>{
  const code=actionCode(e.code);
  if(code==='Tab') {board.hide();return;}
  keys.delete(code);
  if(!usingCase()) {objective?.interrupt(player);stowTerminal(player);}
};
window.onblur=()=>{board.hide();pause();};
document.onvisibilitychange=()=>{if(document.hidden) pause();};

const shop=defuse && createShop(player,{
  close:closeShop,
  canBuy:()=>state==='shop' && (!match || match.buying) && player.hp>0,
  onRefund(slot) {
    if(slot && slot===player.motion.slot) restoreWeapon(player);
  },
  buy(id) {
    const slot=store[id].slot;
    const previous=player.guns[slot];
    if(!purchase(player,id)) return false;
    if(slot) {
      if(previous) drops.toss(player,previous,yaw,1.4);
      player.motion.equip(slot,true);
    }
    return true;
  }
});
function openShop() {
  radio.close();
  board.hide();
  scope.update(false);
  state='shop';
  held=drag=false;
  keys.clear();
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  $('#hud').hidden=true;
  report.moveToShop($('#shop'));
  shop.open(round);
  if(match) hud();
}
function closeShop() {
  shop.close();
  report.returnToHud();
  hud();
  play.onclick();
}

let stage='webgl';
try {
  player.name=trial?'Hà Nội':savedName();
  $('#menu').open=false;
  selection=await chooseRoster(player.name,defuse,solo,audio,null,reconnect,trial);
  // Paint the reveal before synchronous WebGL initialization.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  player.team=selection.team;
  if(tdm) portHud=createPortHud(tdm,player,choosePortGun);
  if(defuse && !solo) match=new DefuseMatch(competitive);
  const context=canvas.getContext('webgl2',{antialias:true,stencil:true}) ||
    canvas.getContext('webgl2',{antialias:false,stencil:true}) || canvas.getContext('webgl',{stencil:true});
  if(!context) throw new Error('WebGL unavailable');
  renderer=new T.WebGLRenderer({canvas,context});
  if(!renderer.capabilities.floatVertexTextures) throw new Error('Missing float vertex textures');
  stage='models';
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.autoClear=false;
  renderer.shadowMap.enabled=renderer.capabilities.isWebGL2;
  renderer.shadowMap.type=T.PCFShadowMap;
  const loader=new GLTFLoader();
  const map=quarters?'Quarters':lab?'Lab':bank?'Bank':temple?'Temple':defuse?'Quay':'Port';
  function asset(name) {
    if(name==='Quarters')return import('../../maps/quarters.js').then(m=>m.createQuarters());
    if(name==='Lab') return import('../../maps/lab.js').then(m=>m.createLab());
    if(name==='Bank') return import('../../maps/bank.js').then(m=>m.createBank());
    if(name==='Temple') return import('../../maps/temple.js').then(m=>m.createTemple(world));
    return loadModel(loader,renderer,name);
  }
  const selected=new Set(selection.picks.flat());
  const models=[map,'WeaponDriver','Hands','Arsenal',...heroes.filter(hero=>selected.has(hero))];
  if(defuse) models.push('Case');
  const views=(defuse&&!solo?selection.picks[0]:selection.picks[0].slice(0,1)).filter(armModel);
  for(const hero of views) models.push(armModel(hero));
  let complete=0;
  selection.progress(8,'Đang tải bản đồ và trang bị');
  const weapons=tdm?portStages[(reconnect?.round??1)-1].weapons:undefined;
  const sounds=tdm?portSounds(weapons,[...selected]):audio.prepare(
    ['defuseStart','defuseHalf','defused','beep','deploy','boom','countdownLast'],['usp'],[...selected]);
  const assets=await Promise.all(models.map(async name=>{
    const model=await asset(name);
    complete++;
    selection.progress(8+Math.round(70*complete/models.length));
    return model;
  }));
  const [port,scout,grip,arsenal]=assets;
  const device=assets[models.indexOf('Case')];
  const armAssets=new Map(views.map(hero=>[hero,assets[models.indexOf(armModel(hero))]]));
  stage='scene';
  selection.progress(80,'Đang dựng bản đồ');
  architecture=port.scene;
  await prepareMapRays(architecture);
  setupLights(architecture);
  marks=createMarks(world,grip.animations,architecture);
  const layout=port.scene.getObjectByName(map).userData;
  if(tdm) layout.overhead=(x,z)=> {
    let ceiling=Infinity;
    for(const [cx,cz,w,d,,bottom] of layout.canopies)
      if(Math.abs(x-cx)<w/2 && Math.abs(z-cz)<d/2) ceiling=Math.min(ceiling,bottom);
    return ceiling;
  };
  arena=createArena(layout,roster);
  radar=createRadar(layout);
  if(tdm) {
    const lines=[layout.baseLine,-layout.baseLine],width=layout.bounds[0];
    barriers=createBarriers(world,width,null,lines);
    barriers.show(true,player);
    for(const box of barriers.cover()) {
      box.gate=true;
      wallBoxes.push(box);
    }
  }
  if(defuse) {
    // Static texture labels only get painted once.
    await document.fonts.load('800 32px "Be Vietnam"').catch(()=>{});
    if(mapKey==='quay') signs(world,layout);
    objective=new Objective(layout,arena);
    barriers=createBarriers(world,layout.bounds[0],bank||quarters?layout.ground:undefined);
    caseView=createCase(world,device,objective,player,arena);
  }
  for(const b of arena.boxes) wallBoxes.push(new T.Box3(
    new T.Vector3(b.left,b.base,b.near),new T.Vector3(b.right,b.height,b.far)));
  firstShotBox=lab || temple || bank || quarters?wallBoxes.length:0;
  if(models.includes('Speare')) {
    dashView=createDashView(cloneRig(grip.scene),armAssets.get('Speare'));
    view.add(dashView.rig);
  }
  hands=grip.scene;
  inspect=rewindInspect(hands);
  view.add(hands);
  if(defuse) {
    const rig=cloneRig(hands);
    rig.visible=false;
    view.add(rig);
    observer={hands:rig,armAssets,motion:createHandMotion({scene:rig,animations:grip.animations})};
    observer.pose=holdDevice(rig,grip.animations);
    caseView.attach(observer,rig);
  }
  selection.progress(90,solo?'Đang chuẩn bị đặc vụ':'Đang chuẩn bị hai đội');
  await new Promise(resolve=>requestAnimationFrame(resolve));
  player.model=createScout(scout);
  player.chest=player.model.scene.getObjectByName('Chest');
  world.add(player.model.scene);
  player.motion=createHandMotion(grip,player.model.motion);
  player.onEject=id=>eject(player,id);
  audio.bind(player.motion);
  roster.push(player);
  for(let team=0;team<2;team++) for(let slot=0;slot<size;slot++)
    if(!solo && (team!==player.team || slot!==0)) addBot(scout,team,slot);
  for(const p of roster) {
    p.motion.primaryLocked=()=>p.kit?.disarmed;
    p.motion.backupSlot=()=>p.guns[2]?2:3;
  }
  if(competitive) match.profile=seedLobby(currentRank(),roster,player,runRandom(player.runId,'rank'));
  const library=await prepareMatchSkins(loader,arsenal.scene,player,roster.filter(p=>p!==player),runRandom(player.runId,'skins'),{weapons});
  if(tdm)portSkins=library;
  releaseAssets=()=>{
    const roots=new Set([world,view,...assets.map(asset=>asset.scene)]);
    for(const parts of library.variants.values()) {
      for(const model of Object.values(parts.skins)) roots.add(model);
    }
    releaseGraphics(renderer,roots);
    library.variants.clear();
    armAssets.clear();
    assets.length=0;
  };
  drops=createDrops(world,grip.scene,arena,audio.play,library);
  if(observer) bindArsenal(observer,library,observer.hands);
  bindArsenal(player,library,hands,player.model.scene);
  for(const bot of roster) if(bot!==player) bindArsenal(bot,library,bot.model.scene);
  for(const p of roster) {
    Object.assign(p,tdm?{cash:0,guns:{}}:newAccount());
    const enemy=Number(p.team!==player.team);
    p.startTeam=p.team;
    p.hero=selection.picks[enemy][p.slot];
    p.name=selection.names[enemy*size+p.slot];
    dress(p.model.scene,assets[models.indexOf(p.hero)],p.hero);
    p.hitZones=createHitZones(p.model.scene);
    p.gripTransition=gripTransition(p.model.scene,scout.animations);
    if(p===player) sleeves(hands,p.hero,armAssets.get(p.hero));
    else bindBotCast(p);
    if(defuse) {
      if(p===player) caseView.attach(p,hands,p.model.scene);
      else caseView.attach(p,p.model.scene);
      spawn(p);
    }
  }
  if(!solo) showScoreStrip=createScoreStrip(player,roster);
  smokePass=createSmokePass(renderer);
  outlines=enemyMask(!!smokePass);
  thermal=thermalPass(renderer,world,camera,roster);
  concussion=concussionPass(renderer);
  visual=skillView(world,player,roster,layout,hands,viewCamera,arena,!!smokePass,
    p=>p===following?observer?.hands:null);
  skills=createSkills({roster,arena,layout,architecture,objective,walls:wallBoxes,
    damage:(target,source,value,key)=>damage(target,source,value,null,null,key),
    alert:(team,text,o)=>{
      if(team===player.team) notify(text+' · '+Math.round(distance(player,o)/metre)+' m');
      for(const p of alive(team)) if(p.brain) p.brain.tracks.set('alarm',{x:o.x,z:o.z,vx:0,vz:0,time:elapsed,quality:1,kind:'alarm'});
    },
    onDisabled(p) {if(p===player) notify('Thiết bị bị ngắt mạch');},
    onPing(ping) {
      for(const p of alive(ping.team)) p.brain?.tracks.set(ping,{x:ping.x,z:ping.z,vx:0,vz:0,time:elapsed,quality:1,kind:'sonar'});
    },
    onAbility(event,o) {
      if(event!=='control' || o.kind!=='cocoon') return;
      spotting.capture(o,roster,elapsed);
      const call=order?.calls?.[o.owner.team];
      if(call) call.next=elapsed;
      if(o.owner.team===player.team) notify('Suture đã bắt 1 địch · '+Math.round(distance(player,o)/metre)+' m');
    },
    onDetect:voices.speak,onFollowUp:voices.speak,
    onCast(p,key,voiceKey) {
      if(p===player && key==='X' && (match?.phase==='live' || tdm?.live))tasks.add('ultimate');
      if(key==='X'&&tdm?.live)markPort();
      if(match?.phase==='live') {
        noteRelease(order,p,key,elapsed);
        if(alive(1-p.team).some(q=>canSee(q,p))) reportCast(order,1-p.team,p.slot,key,p.hero,elapsed);
      }
      if(handsBusy(p) && p.motion.slot===4) restoreWeapon(p);
      voices.speak(p,voiceKey);
      const kind=kindOf(p,key);
      if(kind==='reflect'||kind==='anchor') p.lightGesture={kind,recall:voiceKey==='e-recast'};
      if(!usesDevice(kind) && kind!=='armor' && kind!=='calm' && p.hero!=='Myth') p.pulse={kind,age:0};
    },onInvalidPlacement:voices.invalid,
    fx:visual.effect,sound:(name,source,id)=>audio.play(name,0,source,id)});
  for(const bot of roster) if(bot!==player) bot.castSkills=botSkills(skills);
  caster=casting(player,skills,visual,arena,hands,notify,match,grip.animations);
  resize();
  window.addEventListener('resize',resize);
  window.addEventListener('pagehide',event=>{
    if(state==='finishing'&&!solo)pause(true);
    else if(portDirty)checkpoint();
    if(!event.persisted) audio.dispose();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&portDirty)checkpoint();});
  selection.progress(97,'Đang hoàn tất');
  await Promise.all([sounds,prepareGraphics(renderer,world,camera,view,viewCamera,smokePass)]);
  selection.progress(98,'Đang chuẩn bị hiển thị đặc vụ');
  await new Promise(resolve=>requestAnimationFrame(resolve));
  if(reconnect){
    restoreMatch(reconnect,match??tdm,roster);
    tasks.completed.push(...reconnect.completed);
  }else checkpoint();
  reset(reconnect);
  const fieldAgents=roster.filter(p=>p!==player);
  for(const p of fieldAgents)p.model.scene.userData.deform?.pose(0,p.motion,p.duck,p.height,null,0,0,null,p.kit);
  prepareContacts(renderer,world,camera,fieldAgents,smokePass,thermal,outlines);
  await selection.finish();
  selection.close();
  selection=null;
  play.disabled=false;
  play.onclick=resume;
  resume();
} catch(error) {
  selection?.close();
  $('#menu').open=true;
  console.error(error);
  const message=stage==='webgl'
    ? 'Không khởi tạo được WebGL. Trong Cốc Cốc, mở Cài đặt → Hệ thống, bật tăng tốc đồ họa rồi khởi động lại trình duyệt.'
    : stage==='models' ? error.message : 'Không dựng được sân. '+error.message;
  $('#message').textContent=message;
  play.textContent='Tải lại';
  play.disabled=false;
  play.onclick=()=>location.reload();
}
