import {cardMark,cardBuff,linked,rescueHint} from './scenario-card-status.js';
import {acidFootprint} from './acid-footprint.js';
import {dockGuidance} from './dock-hud.js';
import {campaignXP} from '../../core/career.js';
import {cardSlots,cardHover} from './scenario-card-view.js';
import {full} from '../../agents/agents.js';
import {campaignName} from '../../core/game-labels.js';
import {showVitals,createWeaponPanel} from '../../ui/hud.js';
import {medicDuration,medicPeriod,dronesLive} from './scenario-drones.js';
import {upgrades} from './scenario-kit.js';
import {itemArt} from './scenario-supplies.js';
import * as T from 'three';
import {concealed,threatened} from './scenario-hunters.js';
import {tracks,uv,attacks,hivePhases,stages} from './scenario-stages.js';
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
const stageMarks=[
  'M4 17l12-4 12 4-5 8H9zM9 15V8h14v7M16 8V3m0 10v8M3 28l6-2 7 2 7-2 6 2',
  'M6 21V8q0-5 10-5t10 5v13l-4 4H10zM6 15h20M16 4v11M10 20h2m8 0h2M11 25l-4 4m14-4 4 4',
  'M16 29V13m0 14Q3 26 3 12q13 0 13 15zm0 0q0-15 13-15 0 14-13 15zM11 11q1-5 5-9 4 4 5 9M9 18l7 8 7-8',
  'M16 2l12 7v14l-12 7-12-7V9zM16 9l6 3.5v7L16 23l-6-3.5v-7zM16 2v7M4 23l6-3.5m12 0 6 3.5'
];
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
function showReward(reward,choosing){
  $('scenarioReward').hidden=!reward;
  $('xpResult').hidden=!reward;
  if(reward){
    const xp=reward.lost?reward.xp:campaignXP(reward.damage,reward.place);
    label('xpResult',reward.balance===null?'Chưa lưu được XP':
      'Hạng #'+reward.place+' · '+(reward.stages??4)+'/4 màn · '+formatCoins(reward.damage)+' sát thương &nbsp; <b>+'+formatCoins(xp)+' XP</b>');
  }
  $('retryReward').hidden=reward?.balance!==null;
  if(!reward)return;
  const {place,damage,base,bonus,total,balance}=reward;
  const saved=balance!=null;
  label('rewardTitle',choosing?'Nếu kết thúc':saved?'Xu đã nhận':'Chưa lưu được xu');
  label('rewardTotal','+'+formatCoins(total));
  label('rewardBase','1% × '+formatCoins(damage)+' sát thương <b>+'+formatCoins(base)+'</b>');
  label('rewardBonus','Hạng #'+place+(reward.lost?' · '+reward.stages*25+'% thưởng hạng':'')+' <b>+'+bonus+'</b>');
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
  const layout=s.layout,[w,d]=layout.bounds;
  c.strokeStyle='#67929f';c.lineWidth=.32;c.strokeRect(-w,-d,2*w,2*d);
  if(s.rail){
    c.fillStyle=s.rail.live?'#39ecffb0':'#ffb13f92';
    c.fillRect(s.rail.x-tracks.half,-tracks.length,2*tracks.half,2*tracks.length);
  }
  for(const [x,z,w,d,,kind] of layout.walls){
    c.fillStyle=kind==='door'?'#ff9450':kind==='locked'?'#080f19cc':'#63788a';
    c.fillRect(x-w/2,z-d/2,w,d);
  }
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
  const port=s.nest?.openVent;
  if(port){
    c.save();c.strokeStyle='#ffad32';c.lineWidth=.36;c.setLineDash([1.15,.62]);
    c.beginPath();c.moveTo(0,0);c.lineTo(port.x,port.z);c.stroke();c.restore();dot(port,1.37,'#ffbf5c');
    if(s.wave>=2)for(const q of s.nest.towers)dot(q,1.35,q.charge<2||q.timer?'#786590':'#d996ff');
  }
  const guide=s.nest?.guide;
  if(guide?.from){
    c.save();c.strokeStyle=guide.locked?'#ff7757':guide.state==='ready'?'#6bffdb':'#ffc762';
    c.lineWidth=.36;c.setLineDash(guide.locked?[]:[.85,.49]);
    c.beginPath();c.moveTo(guide.from.x,guide.from.z);c.lineTo(guide.end.x,guide.end.z);c.stroke();
    if(guide.dodge){
      c.strokeStyle='#71ffde';c.lineWidth=.65;
      c.beginPath();c.moveTo(eye.x,eye.z);c.lineTo(guide.dodge.x,guide.dodge.z);c.stroke();
    }
    c.restore();
  }
  if(s.objective){
    for(const q of s.objective.markers()){
      if(q.icon==='uv')continue;
      if(q.icon==='footprint'){
        dot(q,1.45,'#70ffe0');dot(q,.92,'#062630');continue;
      }
      const f=Math.min(1,25/Math.max(1,distance(q,eye)));
      const mark={x:eye.x+(q.x-eye.x)*f,z:eye.z+(q.z-eye.z)*f};
      c.save();c.translate(mark.x,mark.z);c.rotate(Math.PI/4-yaw);
      c.fillStyle='#0a1927';c.fillRect(-1.72,-1.72,3.44,3.44);
      c.fillStyle=q.id==='repair'?'#ff8e71':'#ffd476';c.fillRect(-1.34,-1.34,2.68,2.68);
      c.fillStyle='#4a3720';c.fillRect(-.64,-.64,1.28,1.28);c.restore();
    }
  }
  for(const ping of s.skills.pings)dot(ping,1.2,'#ffe5ad');
  for(const o of s.skills.objects)if(!o.flying&&!o.disabled&&o.kind!=='gateEnd')dot(o,.58,'#72e9d0');
  for(const p of s.pools){
    c.beginPath();
    for(const poly of acidFootprint(s.arena,p)){
      c.moveTo(poly[0].x,poly[0].z);
      for(let i=1;i<poly.length;i++)c.lineTo(poly[i].x,poly[i].z);
      c.closePath();
    }
    c.fillStyle='#afff5880';c.fill();
  }
  for(const z of s.mobs)if(z.hp&&!concealed(z)&&(z.kit.reveal||distance(z,eye)<6||s.party.some(p=>p.hp&&s.arena.open(p,z)&&!s.skills.blocked(p,z)))){
    dot(z,types[z.type].boss?1.4:.77,types[z.type].cloak?'#f673ff':z.type==='screamer'?'#e4a4ff':['bloater','spitter'].includes(z.type)?'#c4ee3d':'#ff7256');
  }
  for(const p of s.party)if(p!==eye)dot(p,.92,p.hp?'#48b8ff':'#efc768');
  c.restore();
  c.fillStyle='#eafff9';c.beginPath();c.moveTo(180,165);c.lineTo(191,191);c.lineTo(180,187);c.lineTo(169,191);c.fill();
}
export function display(s,camera){
  const {me}=s,v=new T.Vector3(),rows=new Map(),tags=new Map();
  const showWeapon=createWeaponPanel($('score')),dockPanel=dockGuidance(keyLabel);
  for(const {threshold} of hivePhases.slice(1)){
    const mark=document.createElement('em');
    mark.style.left=100*threshold+'%';$('boss').append(mark);
  }
  const pocketIds=Object.keys(shopItems).filter(id=>shopItems[id].key);
  $('pockets').innerHTML=pocketIds.map(id=>'<div data-supply="'+id+'" aria-label="'+shopItems[id].name+'"><kbd></kbd>'+itemArt(id)+'<strong></strong></div>').join('');
  $('kit').before($('rescue'),$('pockets'));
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
  let wave,stage,lastCash,radarEye,lastYaw,lastX,lastZ,lastRadar=-Infinity;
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
    $('hitmark').style.color=!p.hp?'#ff7050':zone==='core'?'#ffe550':zone==='head'?'#ffbe64':zone==='card'?'#6debd9':'#fff';
    $('pop').textContent=(zone==='core'?'LÕI  ':zone==='head'?'ĐẦU  ':zone==='card'?'THẺ  ':'')+num+(!p.hp?'  ×  '+types[p.type].name:'');
  }
  const badges=[];
  function tag(p,eye){
    if(!tags.has(p)){
      const el=document.createElement('small');$('labels').append(el);tags.set(p,el);
    }
    const el=tags.get(p),ally=!p.team;
    v.set(p.x,ally?(p.hp?2.09:.8):p.type==='hive'?3.79:types[p.type].boss?2.79:p.type==='bloater'?2.29:1.99+(p.height||0),p.z).project(camera);
    el.toggleAttribute('hidden',v.z>1||v.z<0||Math.abs(v.x)>1||Math.abs(v.y)>1||eye===p||
      (!ally&&(!p.hp||concealed(p)||(!p.kit.reveal&&(!s.arena.open(eye,p)||s.skills.blocked(eye,p))))));
    if(el.hidden)return;
    const badge=ally?(linked(s,p)?'Sát cánh':''):cardMark(p,s.time);
    if(badge)badges.push({el,badge,ally,x:v.x,y:v.y,order:v.x*v.x+v.y*v.y});
    else if(el.dataset.card)delete el.dataset.card;
    el.style.translate=(50+50*v.x)+'vw '+(50-50*v.y)+'vh';
    el.style.color=ally?(p.hp?'#97deff':'#ffcc75'):p.kit.reveal?'#ffd095':'#ff8666';
    const status=!ally&&(p.burns?.size?'Đang cháy':p.kit.cocoon?'Bị giam':p.kit.stun?'Choáng':p.kit.disarmed?'Tước khí giới':p.kit.flash?'Mù':p.kit.weak?'Suy yếu':p.kit.suppressed?'Áp chế':p.kit.magnet?'Trói chân':p.kit.slow||p.kit.chill||p.kit.gateSlow?'Chậm':p.rage?'Cuồng nộ':'');
    const name=status||(ally?p.hero+(p.hp?'':'  ✚'):p.type==='walker'?'':types[p.type].name);
    set(el,name+'<i style="width:'+Math.round(45*p.hp/p.maxHP)+'px"></i>');
  }
  function update(eye,yaw,scope,board,holdingGrenade=false,usingMap=false){
    // Redraw immediately for view changes, but limit stationary sensor sweeps.
    if(eye!==radarEye||yaw!==lastYaw||eye.x!==lastX||eye.z!==lastZ||wave!==s.wave||stage!==s.stage||
        s.time<lastRadar||s.time-lastRadar>=1/20-1e-7){
      radar(s,eye,yaw);
      radarEye=eye;lastYaw=yaw;lastX=eye.x;lastZ=eye.z;lastRadar=s.time;
    }
    if(s.time>=banner&&$('alert').firstChild)$('alert').textContent='';
    if(s.time>=toast&&$('toast').firstChild)$('toast').textContent='';
    $('hitmark').style.opacity=Math.max(0,Math.min(1,(hit-s.time-.23)*15));
    $('pop').style.opacity=Math.max(0,Math.min(1,(hit-s.time)*7));
    $('ouch').style.opacity=Math.max(0,Math.min(1,(ouch-s.time)*2.7));
    $('cross').toggleAttribute('hidden',scope||usingMap||!me.hp||!!s.station?.boarding);
    if(wave!==s.wave||stage!==s.stage){
      wave=s.wave;stage=s.stage;
      $('stageMark').querySelector('path').setAttribute('d',stageMarks[stage.id-1]);
      label('stageNumber','Màn '+String(stage.id).padStart(2,'0'));
      label('currentStageName',stage.name);
      label('stageTrack',stages.map(st=>'<i class="'+(st===stage?'current':st.id<stage.id?'reached':'')+'"></i>').join(''));
      label('waves','Đợt '+(wave+1)+' <span>/ '+stage.waves.length+'</span>');
      for(const p of s.party)icons.set(p,levelIcons(p));
      label('upgrades',icons.get(me));
    }
    scoreboard(board);
    const final=s.stage.waves[s.wave].final;
    const clearing=s.objective?.done||s.station?.arrived||s.dock?.arrived||s.garden?.powered;
    label('left',String(final?Math.max(0,s.remaining-1):s.remaining));
    label('enemyLabel',final?'Hộ vệ':clearing?'Còn lại':'Hiện có');
    label('clock',showTime(s.time));
    $('clock').classList.toggle('long',s.time>=6000);
    badges.length=0;
    for(const [p,row] of rows){
      set(row.querySelector('strong'),p.hp?String(Math.ceil(p.hp)):'✚');
      const bar=row.querySelector('i');
      bar.style.width=(p.hp?p.hp/p.maxHP:p.revive/2)*100+'%';
      bar.style.background=p.hp?'':'#ffbf5c';tag(p,eye);
    }
    const close=s.rail&&me.hp&&Math.abs(me.x-s.rail.x)<tracks.half+.85;
    $('uv').toggleAttribute('hidden',!s.uv);
    if(s.uv){
      const u=s.uv,indicator=$('uv');
      const state=u.active?'active':u.cooldown?'cooling':'ready';
      if(indicator.dataset.state!==state)indicator.dataset.state=state;
      const progress=u.active?u.active/uv.expose:u.cooldown?1-u.cooldown/uv.recharge:u.progress?u.progress/uv.charge:1;
      indicator.style.setProperty('--scan',progress.toFixed(3));
      const cooling=(Math.ceil(u.cooldown*10-1e-8)/10).toString().replace('.',',');
      label('uv',u.active?'UV · Hiện hình '+Math.ceil(u.active-1e-8)+' s':u.cooldown?'UV · Hồi '+cooling+' s':
        u.progress?'Đang bật UV · '+Math.floor(100*u.progress/uv.charge)+'%':(s.garden&&!s.garden.seekUV?'UV sẵn sàng · ':'Bước lên máy UV ')+(u.index?'B':'A'));
    }
    const aim=me.hp&&s.mobs.find(z=>z.action&&!z.action.fired&&threatened(z.action,me));
    const boss=s.mobs.find(z=>types[z.type].boss&&z.hp);
    const a=boss?.action;
    const shake=a?.name==='Quake'&&!a.fired&&me.hp&&distance(me,boss)<=attacks.Quake.radius&&s.arena.open(me,boss);
    const infected=me.hp&&s.nest?.danger(me);
    const lure=s.nest?.guide;
    const dodge=lure?.state==='dodge';
    const danger=$('danger');
    const aligned=lure?.state==='ready'&&!aim&&!infected&&!shake;
    danger.toggleAttribute('hidden',!close&&!aim&&!shake&&!infected&&!dodge&&!aligned);
    danger.classList.toggle('baitReady',aligned);
    if(aligned)label('danger',s.wave===1?'Đúng vị trí · Chờ quạt đỏ':'Đã thẳng hàng · Chờ vệt đỏ');
    danger.classList.toggle('baitDodge',dodge);
    danger.classList.toggle('baitArrow',!!lure?.dodge);
    if(infected)label('danger','Rời dải tổ ong · '+s.nest.storm.left.toFixed(1)+' s');
    if(shake)label('danger',a.impact-a.age>.41?'Dậm đất · Chuẩn bị nhảy':'Nhảy ngay!');
    if(aim)label('danger',aim.type==='leap'?'Rời vòng cam!':'Né ngang!');
    if(dodge){
      label('danger',lure.dodge?'Né ngay!':s.wave===1?'Ra khỏi quạt đỏ!':'Né ngang!');
      if(lure.dodge){
        const {x,z}=lure.dodge;
        danger.style.setProperty('--exit',Math.atan2(x-me.x,me.z-z)+yaw+'rad');
      }
    }
    if(close)label('danger',s.rail.live?'Rời đường ray ngay!':'Sắp có điện · '+(tracks.delay-s.rail.age).toFixed(1)+' s');
    $('hiveState').toggleAttribute('hidden',!final||!boss);
    if(final&&boss){
      const text=a?.name==='HiveCall'&&!a.fired?'Bắn lõi ngắt gọi đàn · '+(a.damage||0)+' / '+Math.ceil(.02*boss.maxHP):
        boss.callAt?'Sắp gọi đàn · Cửa '+s.nest.openVent.side:
        boss.combo?'Né cú lao thứ hai!':boss.coreOpen?'Lõi ×2,5 · '+boss.coreOpen.toFixed(1)+' s':
        a?.name==='Charge'&&!a.fired?'Lao tới':a?.name==='Quake'&&!a.fired?'Dậm đất':'Nhắm vào lõi ngực';
      label('hiveState','Pha '+Math.max(1,boss.phase)+' / '+hivePhases.length+' &nbsp; · &nbsp; '+text);
    }
    $('boss').toggleAttribute('hidden',!boss);
    $('boss').classList.toggle('hive',!!final);
    if(boss){
      set($('boss').querySelector('b'),types[boss.type].name+(concealed(boss)?' · Miễn sát thương':boss.enraged?' · Cuồng nộ':''));
      $('boss').querySelector('i').style.width=boss.hp/boss.maxHP*100+'%';
      set($('boss').querySelector('strong'),boss.hp+' / '+boss.maxHP);
    }
    for(const z of s.mobs)tag(z,eye);
    // Keep the four closest to the reticle, excluding overlapping labels.
    badges.sort((a,b)=>a.order-b.order);
    let shown=0;
    for(const item of badges){
      const {el,badge,ally,x,y}=item;
      let keep=shown<4&&!board;
      for(let i=0;i<shown&&keep;i++){
        if(Math.abs(badges[i].x-x)*innerWidth<156&&Math.abs(badges[i].y-y)*innerHeight<92)keep=false;
      }
      if(keep){
        badges[shown++]=item;
        if(el.dataset.card!==badge)el.dataset.card=badge;
        el.toggleAttribute('data-ally',ally);
      }else if(el.dataset.card)delete el.dataset.card;
    }
    const buff=cardBuff(s);
    $('cardBuff').toggleAttribute('hidden',!buff);
    if(buff)label('cardBuff',buff);
    for(const [p,el] of tags)if(p.team&&!s.mobs.includes(p)){tags.delete(p);el.remove();}
    showVitals(me);showWeapon(me);
    const cycle=me.medicCycle,gunner=me.perk.gunner,active=cycle<medicDuration;
    const status=$('droneStatus'),visible=me.hp&&dronesLive(s)&&!board;
    status.toggleAttribute('hidden',!visible||(!gunner&&cycle==null));
    if(!status.hidden){
      const lines=[];
      if(gunner)lines.push(s.time-gunner.shot?.at<.32?'Khai Hoả · Đang bắn':'Khai Hoả');
      if(cycle!=null)lines.push('Trợ Thủ · '+(active?'Hồi máu ':'')+Math.ceil((active?medicDuration:medicPeriod)-cycle)+'s');
      label('droneStatus',lines.join('    /    '));
      status.classList.toggle('healing',active);
    }
    const aid=me.perk.mending,pulse=$('droneHeal'),age=s.time-aid?.at;
    pulse.toggleAttribute('hidden',!(visible&&age<.48));
    if(!pulse.hidden){
      pulse.style.opacity=1-(age/.48)**2;
      set(pulse.firstElementChild,'+'+Math.ceil(aid.amount)+' HP');
      pulse.firstElementChild.style.transform='translateY('+(-age*22)+'px)';
    }
    const shield=Math.ceil(me.perk.shield+(me.perk.view?.shield||0));
    $('cardShield').toggleAttribute('hidden',!me.hp||!shield);
    if(shield)label('cardShield','Lá chắn +'+shield);
    $('hp').parentElement.style.setProperty('--fill',100*me.hp/me.maxHP+'%');
    if(lastCash!==s.cash){lastCash=s.cash;label('cash',money(s.cash));}
    label('fragCount',me.kills+' mạng');
    for(const slot of $('pockets').children){
      const n=s[slot.dataset.supply];
      set(slot.querySelector('kbd'),keyLabel('Digit'+shopItems[slot.dataset.supply].key));
      set(slot.querySelector('strong'),String(n));
      const active=slot.dataset.supply==='grenade'&&holdingGrenade;
      slot.classList.toggle('empty',!active&&!n);
      slot.classList.toggle('active',active);

    }
    $('pockets').toggleAttribute('hidden',!me.hp||!!me.remote);
    $('abilityStack').toggleAttribute('hidden',!me.hp);
    $('down').toggleAttribute('hidden',!!me.hp);
    if(!me.hp)label('down',s.station?.boarding?'Theo dõi '+eye.hero+' lên tàu':me.revive?'Đang được cứu · '+Math.floor(me.revive*50)+'%':'Chờ đồng đội cứu &nbsp; · &nbsp; Đang theo dõi '+eye.hero);
    const help=!s.station?.boarding&&me.hp&&s.nearestDown(me);
    $('rescue').toggleAttribute('hidden',!help);
    dockPanel(s,camera,eye,help,scope||board||!!me.remote);
    if(help)label('rescue','Giữ '+key('KeyF')+' cứu '+help.hero+' &nbsp; '+Math.floor(help.revive*50)+'%'+rescueHint(s,help));
  }
  function end(reward,choosing=false){
    hit=ouch=toast=banner=0;
    $('over').toggleAttribute('data-decision',choosing);
    $('over').querySelector('footer a').hidden=choosing&&!!reward;
    $('again').hidden=choosing||reward?.balance===null;
    $('endRun').hidden=!choosing||!reward;
    $('retryStage').hidden=!choosing;
    if(choosing)$('retryStage').textContent='Chơi lại màn 0'+s.stage.id;
    const won=s.phase==='won';
    const travel=won&&s.destination;
    if(travel)$('nextStage').textContent='Đến '+travel.name+' →';
    label('stageName',campaignName+' · '+s.difficulty.name+' &nbsp; / &nbsp; Stage 0'+s.stage.id+' &nbsp; / &nbsp; '+s.stage.name);
    label('verdict',won?s.stage.verdict:choosing?'Tổ đội bị hạ':'Chiến dịch kết thúc');
    showReward(reward,choosing);
    const status=s.campaignStart!==1?'Chơi thử · Không nhận xu và XP<br>':reward&&!reward.lost?'Hoàn thành chiến dịch · 4 bản đồ · 16 đợt<br>':'';
    const retry=choosing?'Thua ở đợt '+(s.wave+1)+' / '+s.stage.waves.length+' · '+showTime(s.time)+
      '<br>Chơi lại từ đợt 1 với trang bị đầu màn và <b>'+formatCoins(s.entry.party[0].damage)+' sát thương</b> đã tích lũy.':'';
    label('summary',status+(retry||s.cleared+' / '+s.stage.waves.length+' đợt tại '+s.stage.name+' · Tổng cộng '+s.kills+' zombie'+
      (s.railKills?' ('+s.railKills+' do ray điện)':'')+' · '+showTime(s.time)+
      (travel?'<br>Tiếp tục cùng tổ đội, giữ nguyên máu, trang bị và nâng cấp.':'')));
    $('nextStage').hidden=!travel;
    $('again').classList.toggle('primary',!travel);
    label('stats',table(s));
  }
  return {update,announce,notify,damage,end,scoreboard,hurt(){ouch=s.time+.4;}};
}
