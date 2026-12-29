import {campaignXP} from '../../core/career.js';
import {cardSlots,cardHover} from './scenario-card-view.js';
import {full} from '../../agents/agents.js';
import {campaignName} from '../../core/game-labels.js';
import {showVitals,createWeaponPanel} from '../../ui/hud.js';
import {upgrades} from './scenario-kit.js';
import {itemArt} from './scenario-supplies.js';
import * as T from 'three';
import {concealed,threatened} from './scenario-hunters.js';
import {tracks,uv,attacks,hivePhases} from './scenario-stages.js';
import {shopItems,types} from './scenario-rules.js';
import {rankSquad} from './scenario-rewards.js';
import {formatCoins} from '../../weapons/skin-choice.js';
import {agentIcon} from '../../ui/avatars.js';
import {money} from '../../weapons/loadout.js';
import {keyLabel} from '../../core/controls.js';
import {distance} from '../../maps/arena.js';
const $=id=>document.getElementById(id);
const showTime=s=>[Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':');
const key=code=>'<kbd>'+keyLabel(code)+'</kbd>';
const set=(el,html)=>{if(el._last!==html){el._last=html;el.innerHTML=html;}};
const label=(id,html)=>set($(id),html);
function levelIcons(p){
  return upgrades.map(id=>{
    const n=p.upgrades[id],label=shopItems[id].name+' · Cấp '+n+' / '+shopItems[id].prices.length;
    return '<i data-upgrade="'+id+'" data-level="'+n+'" title="'+label+'" aria-label="'+label+'">'+itemArt(id)+'<em>'+n+'</em></i>';
  }).join('');
}
function table(s,icons){
  const row=(cells,self=false)=>'<div class="row'+(self?' self':'')+'">'+cells.map(value=>'<span>'+value+'</span>').join('')+'</div>';
  return row(['Đặc vụ','Hạ gục','Sát thương','Cứu',...(icons?['Chiêu cuối','Nâng cấp','Thẻ']:[])])+rankSquad(s.party).map((p,i)=>row([
    '<b>#'+(i+1)+'</b><img src="'+agentIcon(p.hero)+'">'+p.hero+(p===s.me?' · Bạn':''),
    p.kills,formatCoins(p.damage),p.saves,...(icons?[
      '<b class="ultColumn'+(p.kit.X>=full(p)?' charged':'')+'">'+p.kit.X+'/'+full(p)+'</b>',
      '<span class="levels">'+icons.get(p)+'</span>',cardSlots(p)
    ]:[])
  ],p===s.me)).join('');
}
function showReward(reward){
  $('scenarioReward').hidden=!reward || !!reward.lost;
  $('xpResult').hidden=!reward;
  if(reward){
    const xp=reward.lost?reward.xp:campaignXP(reward.damage,reward.place);
    label('xpResult',reward.balance===null?'Chưa lưu được XP':
      'Hạng #'+reward.place+' · '+(reward.stages??4)+'/4 màn · '+formatCoins(reward.damage)+' sát thương &nbsp; <b>+'+formatCoins(xp)+' XP</b>');
  }
  $('retryReward').hidden=reward?.balance!==null;
  if(!reward||reward.lost)return;
  const {place,damage,base,bonus,total,balance}=reward;
  const saved=balance!==null;
  label('rewardTitle',saved?'Xu đã nhận':'Chưa lưu được xu');
  label('rewardTotal','+'+formatCoins(total));
  label('rewardBase','1% × '+formatCoins(damage)+' sát thương <b>+'+formatCoins(base)+'</b>');
  label('rewardBonus','Hạng #'+place+' <b>+'+bonus+'</b>');
  $('rewardBalance').hidden=!saved;
  if(saved)label('rewardBalance','Số dư <b>'+formatCoins(balance)+' xu</b>');
}
function radar(s,eye,yaw){
  const c=$('radar').getContext('2d');
  c.clearRect(0,0,360,360);c.save();
  c.translate(180,180);c.beginPath();c.arc(0,0,176,0,Math.PI*2);
  c.fillStyle='#08131ede';c.fill();c.lineWidth=3;c.strokeStyle='#b6e3e887';c.stroke();c.clip();
  c.beginPath();c.moveTo(0,0);c.lineTo(-127,-115);c.lineTo(127,-115);c.fillStyle='#bdfbff17';c.fill();
  c.rotate(yaw);c.scale(6.3,6.3);c.translate(-eye.x,-eye.z);
  const layout=s.stage.layout,[w,d]=layout.bounds;
  c.strokeStyle='#67929f';c.lineWidth=.32;c.strokeRect(-w,-d,2*w,2*d);
  if(s.rail){
    c.fillStyle=s.rail.live?'#39ecffb0':'#ffb13f92';
    c.fillRect(s.rail.x-tracks.half,-tracks.length,2*tracks.half,2*tracks.length);
  }
  c.fillStyle='#63788a';
  for(const [x,z,w,d] of layout.walls)c.fillRect(x-w/2,z-d/2,w,d);
  const dot=(p,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(p.x,p.z,r,0,Math.PI*2);c.fill();};
  if(s.uv){
    const lamp=s.uv;
    for(const [i,pad] of uv.pads.entries()){
      const on=i===lamp.index&&!lamp.cooldown;
      dot(pad,2.1,on?'#b6faff':'#9b95c8');
      dot(pad,1.65,on?'#7944df':'#393255');
      c.save();c.translate(pad.x,pad.z);c.rotate(-yaw);
      c.fillStyle='#fff';c.textAlign='center';c.font='900 2.45px sans-serif';c.fillText(i?'B':'A',0,.91);c.restore();
    }
  }
  for(const ping of s.skills.pings)dot(ping,1.2,'#ffe5ad');
  for(const o of s.skills.objects)if(!o.flying&&!o.disabled&&o.kind!=='gateEnd')dot(o,.58,'#72e9d0');
  for(const p of s.pools)dot(p,p.r,'#afff5880');
  for(const z of s.mobs)if(z.hp&&!concealed(z,eye.remote||eye)&&(z.kit.reveal||distance(z,eye)<6||s.party.some(p=>p.hp&&s.arena.open(p,z)&&!s.skills.blocked(p,z)))){
    dot(z,types[z.type].boss?1.4:.77,types[z.type].cloak?'#f673ff':z.type==='screamer'?'#e4a4ff':['bloater','spitter'].includes(z.type)?'#c4ee3d':'#ff7256');
  }
  for(const p of s.party)if(p!==eye)dot(p,.92,p.hp?'#48b8ff':'#efc768');
  c.restore();
  c.fillStyle='#eafff9';c.beginPath();c.moveTo(180,165);c.lineTo(191,191);c.lineTo(180,187);c.lineTo(169,191);c.fill();
}
export function display(s,camera){
  const {me}=s,v=new T.Vector3(),rows=new Map(),tags=new Map();
  const showWeapon=createWeaponPanel($('score'));
  for(const {threshold} of hivePhases.slice(1)){
    const mark=document.createElement('em');
    mark.style.left=100*threshold+'%';$('boss').append(mark);
  }
  const pocketIds=Object.keys(shopItems).filter(id=>shopItems[id].key);
  $('pockets').innerHTML=pocketIds.map(id=>'<div data-supply="'+id+'" aria-label="'+shopItems[id].name+'"><kbd></kbd>'+itemArt(id)+'<strong></strong></div>').join('');
  $('kit').before($('pockets'));
  const icons=new Map();
  const hover=cardHover(s);
  function scoreboard(show){
    const board=$('board');
    if(show){
      if(s.phase==='shop')for(const p of s.party)icons.set(p,levelIcons(p));
      label('board',table(s,icons));
    }
    if(show===board.hidden){
      board.hidden=!show;
      if(show)hover.open();else hover.close();
    }
    if(show)hover.refresh();
  }
  let wave,stage;
  let toast=0,banner=0,hit=0,ouch=0;
  for(const b of s.bots){
    const row=document.createElement('div');
    row.innerHTML='<img alt="" src="'+agentIcon(b.hero)+'"><b>'+b.hero+'</b><strong></strong><div class="meter"><i></i></div>';
    $('roster').append(row);rows.set(b,row);
  }
  function notify(msg){$('toast').textContent=msg;toast=s.time+1.75;}
  function announce(msg,time=2){$('alert').textContent=msg;banner=s.time+time;}
  function damage(p,num,zone){
    hit=s.time+.47;
    $('hitmark').style.color=!p.hp?'#ff7050':zone==='core'?'#ffe550':zone==='head'?'#ffbe64':'#fff';
    $('pop').textContent=(zone==='core'?'LÕI  ':zone==='head'?'ĐẦU  ':'')+num+(!p.hp?'  ×  '+types[p.type].name:'');
  }
  function tag(p,eye){
    if(!tags.has(p)){
      const el=document.createElement('small');$('labels').append(el);tags.set(p,el);
    }
    const el=tags.get(p),ally=!p.team;
    v.set(p.x,ally?(p.hp?2.09:.8):p.type==='hive'?3.79:types[p.type].boss?2.79:p.type==='bloater'?2.29:1.99+(p.height||0),p.z).project(camera);
    el.hidden=v.z>1||v.z<0||Math.abs(v.x)>1||Math.abs(v.y)>1||eye===p||
      (!ally&&(!p.hp||concealed(p,eye.remote||eye)||(!p.kit.reveal&&(!s.arena.open(eye,p)||s.skills.blocked(eye,p)))));
    if(el.hidden)return;
    el.style.left=(50+50*v.x)+'%';el.style.top=(50-50*v.y)+'%';
    el.style.color=ally?(p.hp?'#97deff':'#ffcc75'):p.kit.reveal?'#ffd095':'#ff8666';
    const status=!ally&&(p.burns?.size?'Đang cháy':p.kit.stun?'Choáng':p.kit.disarmed?'Tước khí giới':p.kit.flash?'Mù':p.kit.weak?'Suy yếu':p.kit.suppressed?'Áp chế':p.kit.magnet?'Trói chân':p.kit.slow||p.kit.chill||p.kit.gateSlow?'Chậm':p.rage?'Cuồng nộ':'');
    const name=status||(ally?p.hero+(p.hp?'':'  ✚'):p.type==='walker'?'':types[p.type].name);
    set(el,name+'<i style="width:'+Math.round(45*p.hp/p.maxHP)+'px"></i>');
  }
  function update(eye,yaw,scope,board,holdingGrenade=false){
    radar(s,eye,yaw);
    if(s.time>=banner)$('alert').textContent='';
    if(s.time>=toast)$('toast').textContent='';
    $('hitmark').style.opacity=Math.max(0,Math.min(1,(hit-s.time-.23)*15));
    $('pop').style.opacity=Math.max(0,Math.min(1,(hit-s.time)*7));
    $('ouch').style.opacity=Math.max(0,Math.min(1,(ouch-s.time)*2.7));
    $('cross').hidden=scope||!me.hp;
    if(wave!==s.wave||stage!==s.stage){
      wave=s.wave;stage=s.stage;
      for(const p of s.party)icons.set(p,levelIcons(p));
      label('upgrades',icons.get(me));
    }
    scoreboard(board);
    const final=s.stage.waves[s.wave].final;
    label('left',final?'Hộ vệ · '+Math.max(0,s.remaining-1):s.remaining+' còn lại');label('waves','S0'+s.stage.id+' · Đợt '+(s.wave+1)+' / '+s.stage.waves.length);label('clock',showTime(s.time));
    for(const [p,row] of rows){
      set(row.querySelector('strong'),p.hp?String(Math.ceil(p.hp)):'✚');
      const bar=row.querySelector('i');
      bar.style.width=(p.hp?p.hp/p.maxHP:p.revive/2)*100+'%';
      bar.style.background=p.hp?'':'#ffbf5c';tag(p,eye);
    }
    const close=s.rail&&me.hp&&Math.abs(me.x-s.rail.x)<tracks.half+.85;
    $('uv').hidden=!s.uv;
    if(s.uv){
      const u=s.uv;
      label('uv',u.active?'UV · Lộ diện '+Math.ceil(u.active)+' s':u.cooldown?'UV · Hồi '+Math.ceil(u.cooldown)+' s':
        u.progress?'UV · '+Math.floor(100*u.progress/uv.charge)+'%':'UV  '+(u.index?'B':'A')+' · Sẵn sàng');
    }
    const aim=me.hp&&s.mobs.find(z=>z.action&&!z.action.fired&&threatened(z.action,me));
    const boss=s.mobs.find(z=>types[z.type].boss&&z.hp);
    const a=boss?.action;
    const shake=a?.name==='Quake'&&!a.fired&&me.hp&&distance(me,boss)<=attacks.Quake.radius&&s.arena.open(me,boss);
    $('danger').hidden=!close&&!aim&&!shake;
    if(shake)label('danger',a.impact-a.age>.41?'Dậm đất · Chuẩn bị nhảy':'Nhảy ngay!');
    if(aim)label('danger',aim.type==='leap'?'Rời vòng cam!':'Né ngang!');
    if(close)label('danger',s.rail.live?'Rời đường ray ngay!':'Sắp có điện · '+(tracks.delay-s.rail.age).toFixed(1)+' s');
    $('hiveState').hidden=!final||!boss;
    if(final&&boss){
      const text=a?.name==='HiveCall'&&!a.fired?'Ngắt tiếng gọi đàn':boss.coreOpen?'Bắn lõi vàng ×2,5':
        a?.name==='Charge'&&!a.fired?'Lao tới':a?.name==='Quake'&&!a.fired?'Dậm đất':'Nhắm vào lõi ngực';
      label('hiveState','Pha '+Math.max(1,boss.phase)+' / '+hivePhases.length+' &nbsp; · &nbsp; '+text);
    }
    $('boss').hidden=!boss;
    $('boss').classList.toggle('hive',!!final);
    if(boss){
      set($('boss').querySelector('b'),types[boss.type].name+(boss.enraged?' · Cuồng nộ':''));
      $('boss').querySelector('i').style.width=boss.hp/boss.maxHP*100+'%';
      set($('boss').querySelector('strong'),boss.hp+' / '+boss.maxHP);
    }
    for(const z of s.mobs)tag(z,eye);
    for(const [p,el] of tags)if(p.team&&!s.mobs.includes(p)){tags.delete(p);el.remove();}
    showVitals(me);showWeapon(me);
    const shield=Math.ceil(me.perk.shield+(me.perk.view?.shield||0));
    $('cardShield').hidden=!me.hp||!shield;
    if(shield)label('cardShield','Lá chắn +'+shield);
    $('hp').parentElement.style.setProperty('--fill',100*me.hp/me.maxHP+'%');
    label('cash',money(s.cash));label('fragCount',me.kills+' mạng');
    for(const slot of $('pockets').children){
      const n=s[slot.dataset.supply];
      set(slot.querySelector('kbd'),keyLabel('Digit'+shopItems[slot.dataset.supply].key));
      set(slot.querySelector('strong'),String(n));
      const active=slot.dataset.supply==='grenade'&&holdingGrenade;
      slot.classList.toggle('empty',!active&&!n);
      slot.classList.toggle('active',active);

    }
    $('pockets').hidden=!me.hp||!!me.remote;
    $('abilityStack').hidden=!me.hp;
    $('down').hidden=!!me.hp;
    if(!me.hp)label('down',me.revive?'Đang được cứu · '+Math.floor(me.revive*50)+'%':'Chờ đồng đội cứu &nbsp; · &nbsp; Đang theo dõi '+eye.hero);
    const help=me.hp&&s.nearestDown(me);
    $('rescue').hidden=!help;
    if(help)label('rescue','Giữ '+key('KeyF')+' cứu '+help.hero+' &nbsp; '+Math.floor(help.revive*50)+'%');
  }
  function end(reward){
    const won=s.phase==='won';
    const travel=won&&s.destination;
    if(travel)$('nextStage').textContent='Đến '+travel.name+' →';
    label('stageName',campaignName+' · '+s.difficulty.name+' &nbsp; / &nbsp; Stage 0'+s.stage.id+' &nbsp; / &nbsp; '+s.stage.name);
    label('verdict',won?s.stage.verdict:'Tổ đội bị hạ');
    showReward(reward);
    const status=s.campaignStart!==1?'Chơi thử · Không nhận xu và XP<br>':reward&&!reward.lost?'Hoàn thành chiến dịch · 4 bản đồ · 16 đợt<br>':'';
    label('summary',status+s.cleared+' / '+s.stage.waves.length+' đợt tại '+s.stage.name+' · Tổng cộng '+s.kills+' zombie'+
      (s.railKills?' ('+s.railKills+' do ray điện)':'')+' · '+showTime(s.time)+
      (travel?'<br>Tiếp tục cùng tổ đội, giữ nguyên máu, trang bị và nâng cấp.':''));
    $('nextStage').hidden=!travel;
    $('again').classList.toggle('primary',!travel);
    label('stats',table(s));
  }
  return {update,announce,notify,damage,end,scoreboard,hurt(){ouch=s.time+.4;}};
}
