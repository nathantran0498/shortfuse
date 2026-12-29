import {mountGifts} from './gift-account.js';
import {recordWave} from '../../core/campaign-progress.js';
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
import {gait,footsteps,jump,advanceJump} from '../../core/movement.js';
import {currentGun,damageAt} from '../../weapons/loadout.js';
import {fireGun,advanceWeapon,reload} from '../../weapons/inventory.js';
import {Recoil} from '../../weapons/recoil.js';
import {createScope} from '../../ui/scope.js';
import {captureGameShortcuts} from '../../core/game-keyboard.js';
import {campaignName} from '../../core/game-labels.js';
import {actionCode} from '../../core/controls.js';
import {createSettings} from '../../ui/settings.js';
import {chooseRoster} from '../../ui/draft.js';
import {savedName} from '../../ui/profile.js';
import {createComms} from '../../ui/comms.js';
import {teamBanter} from './scenario-voices.js';
import {createAbilityVoices} from '../../audio/ability-voices.js';
import {supplyShop} from './scenario-supplies.js';
import {scenario,stages,types,shopItems} from './scenario-rules.js';
import {outbreakURL} from './scenario-route.js';
import {scenarioDescription} from './scenario-skills.js';
import {keys as skillKeys,pace,agents} from '../../agents/agents.js';
import {casting,remoteView} from '../../agents/casting.js';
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
import {yard} from './scenario-yard.js';
import {station} from './scenario-station.js';
import {core} from './scenario-core.js';
import {greenhouse} from './scenario-greenhouse.js';
import {actors} from './scenario-actors.js';
import {demolitionModel} from './scenario-grenade.js';
import {ordnanceView} from './scenario-ordnance-view.js';
import {vectorCard} from './scenario-card-view.js';
import {display} from './scenario-hud.js';
import {beginScenario,settleScenario} from './scenario-rewards.js';

const $=id=>document.getElementById(id),canvas=$('field'),keys=new Set();
const supplies=Object.fromEntries(Object.entries(shopItems).filter(([,it])=>it.key).map(([id,it])=>['Digit'+it.key,id]));
let ordnance,grenade;
const camera=new T.PerspectiveCamera(68,1,.025,145),viewCamera=new T.PerspectiveCamera(60,1,.02,3);
const world=new T.Scene(),view=new T.Scene(),brass=createCasings(view,20),ray=new T.Ray(),recoil=new Recoil();
const scope=createScope(camera,canvas);
let skills,visual,caster,smoke,concussion,voices;
let hero,state='draft',shop,comms,banter,game,me,audio,settings,renderer,cast,hud,hands,inspect,animateMap;
let yaw=0,pitch=0,bob=0,step=0,pressed=false,drag=false,previous=0,locked=false,eye;
function resize(){
  renderer.setSize(innerWidth,innerHeight,false);
  me.aspect=camera.aspect=viewCamera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();viewCamera.updateProjectionMatrix();
}
const assets={},loader=new GLTFLoader();
let scenery;
function setStage(stage,difficulty){
  document.body.dataset.map=stage.name;
  document.body.dataset.stage=stage.id;
  document.title='Shortfuse · OUTBREAK · '+stage.name+' · '+difficulty.name;
}
function buildMap(){
  if(scenery){
    // Only map-owned geometry is released. Weapons, rigs and effects stay bound.
    scenery.removeFromParent();
    const resources=new Set();
    scenery.traverse(o=>{
      if(o.geometry&&!o.isSprite)resources.add(o.geometry);
      if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map);}
    });
    for(const resource of resources)resource.dispose();
  }
  scenery=new T.Group();world.add(scenery);
  animateMap=[yard,station,greenhouse,core][game.stage.id-1](scenery,game.stage);
  world.background=scenery.background;world.fog=scenery.fog;
}
async function loadEnemy(id){
  const a=await loader.loadAsync('./assets/models/outbreak/'+id+'.glb');
  a.userData.speed=a.parser.json.animations.find(c=>c.name==='Run').extras.speedMps;
  assets[id]=a;
}
export async function deploy({entry,difficulty,requested}){
  const selection=createWeaponAudio(null,camera);
  let draft;
  try{
    setStage(entry,difficulty);
    document.body.dataset.level=difficulty.id;
    $('levelName').textContent=difficulty.name;
    $('failure').querySelector('a').href=location.href;
    const pick=chooseRoster(savedName(),false,false,selection,{
      size:4,mode:'OUTBREAK · '+difficulty.name+' · Stage 0'+entry.id,description:scenarioDescription,
      back:outbreakURL(requested)
    });
    const nav=document.querySelector('#draft .pickMap');
    // The lobby always starts a full campaign. Keep stage selection for test links.
    if(requested){
      nav.innerHTML='<b>'+difficulty.name+(entry.id===1?'':' · Không nhận xu và XP')+'</b>'+stages.map(st=>
        '<a href="'+outbreakURL(st,difficulty)+'" '+(st===entry?'aria-current="page"':'')+'>'+
        '<em>0'+st.id+'</em>'+st.name+'</a>').join('');
    }else{
      nav.innerHTML='<b>'+entry.name+' · '+difficulty.name+'</b><span>Vượt đủ 4 màn để nhận xu theo sát thương và thứ hạng</span>';
    }
    draft=await pick;
    selection.dispose();
    state='loading';hero=draft.picks[0][0];
    game=scenario(hero,respond,Math.random,draft.picks[0],entry,difficulty.id);me=game.me;eye=me;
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
    const list=['Hands','Arsenal','WeaponDriver',armModel(hero),...game.bots.map(p=>p.hero),...entry.models];
    if(hero==='Suture')list.push('Suture');
    let loaded=0;draft.progress(3,'Đang tập hợp tổ đội…');
    await Promise.all(list.map(async id=>{
      if(types[id])await loadEnemy(id);
      else assets[id]=await loadModel(loader,renderer,id);
      draft.progress(3+Math.floor(++loaded/list.length*84),'Đang tải trang bị và nhân vật · '+loaded+' / '+list.length);
    }));
    buildMap();
    const moon=new T.DirectionalLight(0xbcd9ff,1.65);moon.position.set(-3,4,1);
    view.add(new T.HemisphereLight(0xbfe0ff,0x886857,1.22),moon);
    const library=await prepareMatchSkins(loader,assets.Arsenal.scene,me,game.bots);
    hands=assets.Hands.scene;view.add(hands);me.motion=createHandMotion(assets.Hands);
    me.onEject=id=>brass.emit(hands,id);
    sleeves(hands,hero,assets[armModel(hero)]);inspect=rewindInspect(hands);
    bindArsenal(me,library,hands);audio.bind(me.motion);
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
    await draft.finish();draft.close();
    showCards();requestAnimationFrame(frame);
  }catch(err){
    console.error(err);draft?.close();$('failure').hidden=false;
    $('failure').querySelector('p').textContent='Không tải được sân. '+err.message;
  }
}
function openShop(){
  $('cardDraft').hidden=true;$('cardChoices').replaceChildren();
  state='shop';
  shop.open(game.wave+1);
  const call=banter();
  if(call)audio.preloadAnnouncement(call.name);
  game.opening=call;
}
$('again').onclick=()=>location.reload();
const gifts=mountGifts($('giftResult'),cue=>audio.play(cue==='open'?'confirm':'countdownLast'));
function finishCampaign(){
  const reward=settleScenario(game);
  hud.end(reward);
  $('over').hidden=false;
  gifts.finish(reward,game.difficulty.id);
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
      if(state==='cards'&&game.pickOpeningCard(i))openShop();
    };
    return b;
  }));
  state='cards';$('over').hidden=true;$('cardDraft').hidden=false;
}
async function travel(index){
  if(state!=='cards'||!game.destination)return;
  const stage=game.destination;
  state='travel';
  $('cardHeading').textContent='Đang tải '+stage.name+'…';
  try{
    await Promise.all(stage.models.filter(id=>!assets[id]).map(loadEnemy));
  }catch(err){
    console.error(err);state='cards';$('cardHeading').textContent='Chọn lại để tải '+stage.name;return;
  }
  if(!game.nextStage(index))return;
  setStage(stage,game.difficulty);buildMap();
  skills=game.skills;
  visual.changeArena(stage.layout,game.arena);
  caster.changeArena(game.arena,skills);
  cast.receive('travel');
  openShop();
}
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
function respond(kind,p,q,amount,zone){
  cast.receive(kind,p,q);
  switch(kind){
    case 'start':
      if(game.stage.id===1 && game.wave===0){
        try{beginScenario(game);}catch{hud.notify('Chưa lưu được lượt chơi chiến dịch.');}
      }
      hideBoard();
      me.motion.reset();me.motion.equip(1,true);
      yaw=bob=step=0;pitch=-.038;eye=me;brass.clear();recoil.reset();
      shop.close();$('hud').hidden=false;
      hud.announce('ĐỢT '+(game.wave+1)+'  /  '+game.stage.waves[game.wave].name.toUpperCase());
      hud.notify(game.stage.waves[game.wave].tip);resume();audio.play('countdownLast');
      sync();
      if(game.opening){
        const {name,p:actor}=game.opening;
        voices.interaction(actor,name,.94);
      }
      break;
    case 'waveComplete':
      previous=performance.now();
      // Bank a completed campaign even if the player exits during the countdown.
      if(game.wavePlan.final)settleScenario(game);
      else try{recordWave(game);}catch{hud.notify('Chưa lưu được tiến trình chiến dịch.');}
      hud.announce('');
      $('waveResult').textContent='Wave '+game.cleared+' completed!';
      $('waveNext').textContent=game.cleared===game.stage.waves.length?'Xem tổng kết':'Mở cửa hàng';
      $('waveSeconds').textContent=game.intermission;
      $('waveComplete').hidden=false;
      audio.play('confirm');
      break;
    case 'end':
      $('waveComplete').hidden=true;
      caster.cancel();visual.clear();ordnance.clear();
      state=game.phase;
      release();$('hud').hidden=true;voices.reset();audio.resetRound();
      if(state==='shop')openShop();
      else{
        finishCampaign();
        if(state==='lost')audio.play('stormWarning');
      }
      break;
    case 'spawn':
      if(p.type==='hive'){hud.announce('THE HIVE  /  TRẬN CUỐI');audio.play('hiveDown');}
      else if(types[p.type].boss){hud.announce(types[p.type].name.toUpperCase()+' ĐÃ XUẤT HIỆN');audio.play('stormWarning');}
      break;
    case 'hit':
      if(q===me){hud.damage(p,amount,zone);if(!p.hp)audio.play('tap');}
      break;
    case 'hurt':
      if(!p.hp)voices.onDeath(p);
      if(p===me){
        hud.hurt();audio.play('cut');
        if(!p.hp){caster.cancel();scope.update(false);pressed=false;keys.clear();recoil.reset();}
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
    case 'scan':hud.notify('UV đã làm lộ Stalker');audio.play('uvScan');break;
    case 'landed':audio.play('ground',0,p);break;
    case 'slice':audio.play('cut',0,p);break;
    case 'enrage':hud.announce('ALPHA · LAO KÉP',1.5);audio.play('zRoar',0,p);break;
    case 'act':audio.play(({HiveCall:'hiveCall',Charge:'hiveRush',Quake:'hiveTremor',Leap:'leapRise',Ambush:'ambush',GroundSlam:'stormWarning',AcidSpit:'smokeDrop',Cleave:'blade',
      Shriek:'zShriek',Roar:'zRoar',Rupture:'smokeDrop'})[p.action.name]||'swing',0,p);break;
    case 'warning':audio.play('stormWarning');break;
    case 'power':audio.play('zArc');break;
    case 'rupture':audio.play('boom',0,p);break;
    case 'howl':if(p.enraged)hud.announce('BUTCHER NỔI GIẬN',1.35);break;
    case 'slam':audio.play('boom',0,p);break;
  }
}
function sync(){
  eye=me.hp?me:game.bots.find(b=>b.hp)||me;
  const mine=eye===me;
  scope.update(mine&&!caster.active&&!me.remote&&!handsBusy(me)&&currentGun(me)?.id==='m700'&&!me.motion.busy,me.bolt&&me.motion.time>0);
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
  const hit=cast.trace(ray,range,!!strike);
  if(!hit)return;
  const value=strike?knifeDamage(strike,me,hit.z,hit.z.yaw+Math.PI):damageAt(gun,hit.d)[hit.zone==='core'?'body':hit.zone];
  if(strike)game.hit(hit.z,me,value);else game.bullet(hit.z,me,value,hit.zone);
}
function shoot(heavy,held){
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
  if(state!=='play'||keys.has('Tab'))return;
  const dx=e.movementX*settings.mouseScale(),dy=e.movementY*settings.mouseScale();
  if(!caster.turn(dx,dy,e)&&(locked||drag))turn(dx,dy);
});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onmousedown=e=>{
  if(state!=='play'||keys.has('Tab')||![0,2].includes(e.button))return;
  if(!me.hp||me.remote)return;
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
  if(!me.hp)return;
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
  if(code==='KeyF'&&skills.tetherFor(me)&&!game.nearestDown(me)){skills.pull(me);return;}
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
});
const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
function tick(dt,elapsed){
  if(me.hp){
    const {x,z}=me,dx=axis('KeyD','KeyA'),dz=axis('KeyS','KeyW');
    turn(axis('ArrowRight','ArrowLeft')*dt*700,axis('ArrowDown','ArrowUp')*dt*700);
    const k=me.kit;
    if(me.remote?.kind==='drone')skills.drive(me.remote,dt,dx,dz);
    const speed=me.remote||k.channel||k.dash||k.pulling?0:gait(me,keys,dt)*pace(me)*(1+game.perks.value(me,'speed'));
    advanceJump(me,dt,audio);
    const scale=speed*dt/Math.max(1,Math.hypot(dx,dz));
    game.arena.move(me,(dx*Math.cos(yaw)+dz*Math.sin(yaw))*scale,(dz*Math.cos(yaw)-dx*Math.sin(yaw))*scale);
    const travel=Math.hypot(x-me.x,z-me.z);
    bob=swayStrength(bob,me.height?0:travel/dt,me.duck,dt);
    if(!me.height)step+=Math.PI*2*travel/strideCycle(travel/dt,me.duck);
    footsteps(me,travel,!me.height&&speed>3,audio);
    recoil.advance(dt,me.height?6.6:travel/dt);
    game.interact=!!(!caster.active&&!me.remote&&keys.has('KeyF')&&game.nearestDown(me));
    const stepTime=game.weaponStep(dt);
    const strike=caster.active||me.remote?null:advanceWeapon(me,stepTime);
    caster.update(dt,yaw,pitch);
    if(strike&&!game.interact)trace(strike);
    if(pressed&&currentGun(me)?.mode==='auto')shoot(false,true);
    inspect.advance(me.motion,dt,scope.active||caster.active||me.remote||handsBusy(me));
    brass.update(dt);
  }
  game.tick(dt,elapsed);
  if(state==='play')voices.advance(dt);
}
function frame(){
  requestAnimationFrame(frame);
  if(state!=='play')return;
  // Cap physics work on slow frames, but count all unpaused time towards the shop.
  const now=performance.now(),elapsed=(now-previous)/1000;previous=now;
  const dt=T.MathUtils.clamp(elapsed,.00001,.2);
  for(let left=dt;left>1e-7&&state==='play';left-=1/60){
    const step=Math.min(left,1/60);
    tick(step,left===dt?elapsed:0);
  }
  if(state!=='play')return;
  if(game.intermission){
    const seconds=Math.ceil(game.intermission);
    if(Number($('waveSeconds').textContent)!==seconds)$('waveSeconds').textContent=seconds;
  }
  sync();cast.update(dt,eye);animateMap(game.time,game.rail,game.uv,game.mobs.find(z=>z.type==='hive'));swayWeapon(hands,step,bob);
  if(caster.active?.gesture.lowering)hands.position.y-=.37*caster.active.gesture.dip;
  const effects=viewKit(eye),limit=limitedSight(eye)?sand.sight:0;
  audio.hearing(effects.deaf,effects.jammed,limit>0,effects.cyclone);comms(audio.calls);
  ordnance.update();
  visual.update(skills,me,camera,dt,caster.active?.launch?null:caster.active,me.remote,false);
  hud.update(eye,camera.rotation.y,scope.active,keys.has('Tab'),!!caster.active?.launch&&!caster.active.release);
  $('score').hidden=!me.hp||!!(caster.active||me.remote);
  $('cross').hidden||=!!caster.active?.map;
  renderer.clear();
  for(const b of game.bots)b.model.reaction.apply();
  if(eye!==me)eye.model.scene.visible=false;
  if(smoke)smoke(world,camera,skills.objects,limit,false,me.team,!!(effects.cyclone||effects.mistSight));
  else renderer.render(world,camera);
  if(eye!==me)eye.model.scene.visible=true;
  for(const b of game.bots)b.model.reaction.restore();
  if(me.hp&&!scope.active&&!me.remote){
    renderer.clearDepth();
    const k=me.kit;
    updateGloves(hands,k,dt);alloyCoat(hands,hero==='Bastion'?k.armor:0,true);
    const restore=k.mythGesture?showMythHands(hands,k.mythGesture):
      hero==='Amore'?showCalm(hands,duration.calm-k.calm):
      hero==='Vitra'&&k.lightKey?showVitraHands(hands,k.lightKey==='Q'?'reflect':'anchor',k.lightAge,k.lightRecall):
      handsBusy(me)?showAlloyHands(hands,alloyAge(k)):null;
    const grip=inspect.show();
    try{renderer.render(view,viewCamera);}finally{grip?.();restore?.();}
  }
  if(effects.stun)concussion(effects.stun);
}
window.addEventListener('pagehide',e=>{if(!e.persisted){audio?.dispose();renderer?.dispose();}});
