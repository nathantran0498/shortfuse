import {campaignTable,levelIcons} from '../../../src/modes/campaign/campaign-board.js';
import {cardHover} from '../../../src/modes/campaign/scenario-card-view.js';
import {describe} from '../../../src/modes/campaign/echo-campaign.js';
import {pool} from '../../../src/modes/campaign/echo-supplies.js';
import {medicDuration,medicPeriod,dronesLive} from '../../../src/modes/campaign/scenario-drones.js';
import {upgrades} from '../../../src/modes/campaign/scenario-kit.js';
import {agents} from '../../../src/agents/agents.js';
import {campaignClock,campaignCounter} from '../../../src/modes/campaign/campaign-display.js';
import {dockGuidance} from '../../../src/modes/campaign/dock-hud.js';
import {itemArt} from '../../../src/modes/campaign/supply-icons.js';
import {showVitals,weaponPanel} from '../../../src/ui/combat-panel.js';
import {skillIcon} from '../../../src/ui/agent-symbols.js';
import {d} from '../../../src/modes/campaign/breach-path.js';
import {areas} from '../../../src/modes/campaign/breach-combat.js';

const marks=[
  'M3 26h26V12L16 4 3 12zM11 26V15h10v11M6 14v5m20-5v5',
  'M6 21V8q0-5 10-5t10 5v13l-4 4H10zM6 15h20M16 4v11M10 20h2m8 0h2M11 25l-4 4m14-4 4 4',
  'M2 16Q16-5 30 16 16 37 2 16zM10 16a6 6 0 1 0 12 0 6 6 0 1 0-12 0M16 3v4m0 18v4',
  'M16 2 29 9v14l-13 7-13-7V9zM3 9l13 8 13-8M16 17v13M10 13l12-7M10 6l12 7v7'
];
const key=code=>code.replace(/^(Key|Digit)/,'');
const badge={power:'bolt',route:'signal',cart:'train',breaker:'bolt',plate:'footprint',left:'radio',right:'radio',
  dish:'beam',A:'beam',B:'beam',C:'beam',key:'pass',card:'reader',pair:'lock',rally:'defend',hostile:'clear',
  reader:'reader',badge:'pass',switch:'bolt',link:'radio',truck:'defend',tunnel:'pin'};
const icon=(o,fallback)=>badge[o?.id]||fallback;
const status={Flash:'Flash',Dash:'Lướt',Precision:'Ngắm bắn',Hit_Body:'Choáng',Combo:'Liên kích',Shield:'Khiên',Heal:'Hồi máu',Revive:'Hồi sinh',Fall:'Đã gục'};
function objective(g){
  const {s,time:t}=g,task={title:g.objective,hint:g.detail,icon:g.cleaning||g.engaged&&!s.done?'clear':icon(g.task||g.goals[0],'signal')};
  const meter=(name,bar,seconds)=>Object.assign(task,{stat:name,bar,seconds});
  if(g.cleaning)return task;
  if(g.engaged&&g.boss.hp){
    task.danger=true;
    if(!g.mirage)task.gauges='<div class="echoParts">'+Object.entries(g.boss.parts).map(([name,n])=>
      '<span '+(n?'':'class="broken"')+'>'+({Pod_L:'Bệ T',Pod_R:'Bệ P',Engine_L:'Cơ T',Engine_R:'Cơ P',Sensor_L:'CB T',Sensor_R:'CB P',Turret:'Pháo'}[name]||name)+'</span>').join('')+'</div>';
  }else if(g.mirage){
    if(s.phase===1&&s.step===1)meter(s.map.branch<0?'Ray trái':'Ray phải',s.map.t);
    if(s.phase===2&&!s.stopped){
      task.title='Phá lõi mô phỏng';task.count=s.cleared;task.total=3;
      const c=s.cores[s.selected],open=c.until>t;
      const sec=open?c.until-t:c.i===0?s.plateEnd-t:c.i===1?Math.max(...s.mic)-t:0;
      const line=open?'Lõi '+c.id+' · '+Math.ceil(c.hp)+' HP':c.i===0?'Ô cảm áp  '+s.plates+'/3':c.i===1?'Micro  '+s.mic.filter(v=>v>t).length+'/2':'Góc tia  '+s.dial+'/3';
      const progress=open?c.hp/c.max:c.i===0?s.plates/3:c.i===1?s.mic.filter(v=>v>t).length/2:s.dial/3;
      meter(line,progress,sec>0&&isFinite(sec)?Math.ceil(sec):null);
      task.gauges='<div class="echoParts">'+s.cores.map(v=>'<span class="'+(!v.hp?'broken':v===c?'goal':'')+'">'+v.id+' · '+v.label+'</span>').join('')+'</div>';
    }
    if(s.phase===3&&!s.step){
      task.icon='footprint';
      task.gauges='<div class="echoParts">'+s.map.fog.map((a,i)=>'<span>'+['Trái','Giữa','Phải'][i]+' · '+(t-a<4?'Sương':t-a<12?Math.ceil(12-t+a)+'s':'F')+'</span>').join('')+'</div>';
      if(t<s.found)meter('Đã phát hiện',Math.min(1,(s.found-t)/4),Math.ceil(s.found-t));
    }
    if(s.phase===4){
      task.count=g.party.filter(q=>s.done?q.hp&&q.z< -136.36:q.z< -97.25&&q.z> -130.94).length;task.total=4;
      if(task.count<4&&!s.done)task.hint='Tập hợp đủ đội trong sân trước khi cắm thẻ.';
    }
  }else if(s.phase===3&&s.connected&&!s.key){
    meter(s.broken?'Chờ sửa chữa':s.integrity!=null?'Máy chủ · '+Math.ceil(s.integrity)+'%':'Tải dữ liệu',s.download/45,Math.ceil(45-s.download));
    task.danger=!!s.broken;
  }else if(s.assembled!=null){task.count=s.assembled;task.total=4}
  return task;
}
function radar(el,g,visible,stage){
  const c=el.getContext('2d'),p=g.me;
  c.clearRect(0,0,360,360);c.save();c.translate(180,180);
  const circle=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()};
  circle(0,0,176,'#08131ede');c.lineWidth=3;c.strokeStyle='#b6e3e887';c.stroke();c.clip();
  c.beginPath();c.moveTo(0,0);c.lineTo(-127,-115);c.lineTo(127,-115);c.fillStyle='#bdfbff17';c.fill();
  c.rotate(p.yaw-Math.PI);c.scale(6.3,6.3);c.translate(-p.x,-p.z);
  for(const [x,z,w,h,,type] of g.nav.boxes){
    c.fillStyle=type==='gate'?'#ff9450':type==='boss'?'#ff7256':'#63788a';
    c.fillRect(x-w/2,z-h/2,Math.max(w,.36),Math.max(h,.36));
  }
  stage?.radar?.({circle,blue:'#57caff',red:'#ff7256'},g);
  for(const e of visible)circle(e.x,e.z,.77,'#ff7256');
  for(const o of g.party.slice(1))circle(o.x,o.z,.92,o.hp?'#48b8ff':'#efc768');
  for(const o of g.goals){
    const f=Math.min(1,25/d(p,o));
    c.save();c.translate(p.x+(o.x-p.x)*f,p.z+(o.z-p.z)*f);c.rotate(.785-p.yaw);
    c.strokeStyle=o.id==='hostile'?'#ff7256':'#ffcb74';c.lineWidth=.6;c.strokeRect(-1,-1,2,2);c.restore();
  }
  c.restore();c.fillStyle='#eafff9';c.beginPath();c.moveTo(180,165);c.lineTo(191,191);c.lineTo(180,187);c.lineTo(169,191);c.fill();
}
const host=document.getElementById('campaignUI');
let render,hover;
export function clearHUD(){
  hover?.dispose();hover=null;
  host.hidden=true;host.shadowRoot?.replaceChildren();render=null;
}
export function display(g,cam,mode,visible,stage,tab,scope){
  host.hidden=mode!=='live';
  if(host.hidden)return;
  render??=makeHUD(stage,g.party);
  render(g,cam,visible,tab,scope);
}
function makeHUD(stage,party){
  const root=host.shadowRoot||host.attachShadow({mode:'open'});
  root.append(document.getElementById('campaignTemplate').content.cloneNode(true));
  const $=id=>root.getElementById(id);
  // The player weapon slot changes often. Card sockets always use party order.
  const members=party.map((p,slot)=>({slot,cards:(p.chips||[]).map(k=>{
    const [title,body,id,tint]=describe(p.hero,k);
    return {family:'ECHO',style:'Chiến dịch',...pool(p.hero)[k],id,tint,title,body};
  })}));
  hover=cardHover({party:members},root);
  const badges=new Map();
  const text=(el,v)=>{if(el.textContent!==String(v))el.textContent=v};
  const html=(el,v)=>{if(el._value!==v){el.innerHTML=v;el._value=v}};
  $('hud').hidden=false;
  $('levelName').textContent='Thường';
  const stack=document.createElement('div');stack.id='abilityStack';
  const skills=document.createElement('div');skills.id='kit';
  stack.append($('toast'),$('pockets'),skills);$('hud').append(stack);
  const showGun=weaponPanel($('score'),key,id=>MEDIA[id]);
  const guide=dockGuidance(key,root);
  const n=stage?.number||(stage?stage.name==='MIRAGE'?3:2:1);
  const roster=party.slice(1).map(({hero:name})=>{
    const row=document.createElement('div');row.innerHTML='<img alt=""><b>'+name+'</b><strong></strong><div class="meter"><i></i></div>';
    row.querySelector('img').src=MEDIA[name];$('roster').append(row);return row;
  });
  const items=[['grenade',4],['med',5]];
  $('pockets').innerHTML=items.map(([id,k])=>'<div data-supply="'+id+'"><kbd>'+k+'</kbd>'+itemArt(id)+'<strong></strong></div>').join('');
  let phase=0;
  function bossBar(g){
    const {s,boss:b}=g,duo=g.mirage,bar=$('boss'),down=b.down;
    bar.hidden=!g.engaged||!b.hp;
    $('hiveState').hidden=!g.arenaLocked;
    if(!g.arenaLocked)return;
    const urgent=b.final&&b.remaining<=5||down&&b.remaining<=3;
    $('hiveState').classList.toggle('urgent',!!urgent);
    text($('hiveState'),b.final?'Tự hủy   ·   '+b.remaining.toFixed(1).replace('.',',')+' s':down?'Hạ '+b.twins.find(q=>q.hp).type+'   ·   '+b.remaining.toFixed(1).replace('.',',')+' s    /    Cổng khóa':'Đấu trường đã khóa');
    if(bar.hidden)return;
    const bosses=duo?b.twins:[b];
    bar.classList.toggle('duo',!!duo);
    if(duo&&bar.children.length!==2)bar.innerHTML='<div><b></b><strong></strong><i></i></div>'.repeat(2);
    bosses.forEach((o,i)=>{
      const el=duo?bar.children[i]:bar;
      text(el.querySelector('b'),duo?o.type:g.nexus?o.type:n===1?'Sentinel':'Griffin');
      text(el.querySelector('strong'),duo?(status[o.clip]||Math.ceil(o.hp/o.max*100)+'%'):Math.ceil(o.hp)+' / '+o.max);
      el.querySelector('i').style.width=o.hp/o.max*100+'%';
    });
  }
  return (g,cam,visible,tab,scope)=>{
    const {s,me:p,time:t}=g;
    if(g.campaign)text($('levelName'),['Thường','Khó','Ác Mộng'][g.difficulty]);
    else if(stage?.levels)text($('levelName'),stage.levels[s.difficulty]);
    if(phase!==s.phase){
      phase=s.phase;
      campaignCounter(root,{id:n,name:stage?.name||(stage?'TRANSIT':'BREACH'),mark:marks[n-1],wave:phase,waves:4,stages:4});
    }
    const count=g.enemies.filter(e=>e.hp&&!e.twin&&(stage||s.phase!==1||e.z>38)).length;
    campaignClock(root,t,count,g.engaged&&g.boss.hp?'Hộ vệ':g.cleaning?'Còn lại':'Hiện có');
    radar($('radar'),g,visible,stage);
    roster.forEach((row,i)=>{
      const f=g.party[i+1],meter=row.querySelector('i');
      text(row.querySelector('strong'),f.hp?Math.ceil(f.hp):'✚');
      meter.style.width=(f.hp?f.hp/f.max:(f.recovery||0)/2.36)*100+'%';meter.style.background=f.hp?'':'#ffbf5c';
    });
    const task=stage?.task?.(g)||objective(g);
    const intermission=s.status==='intermission'&&!g.cleaning;
    const assignment={area:(stage?.areas||areas)[phase-1],task,near:()=>g.near&&{...g.near,seconds:g.near.time,held:p.hold},
      markers:()=>g.goals.filter(o=>o!==g.near&&d(p,o)>1.98).map(o=>({...o,anchor:o.anchor??o.y+1.92,icon:icon(o,task.icon)}))};
    guide({assignment,me:p,wave:phase-1,intermission},cam,p,false,tab||scope);
    $('waveComplete').hidden=!intermission;
    if(intermission){
      text($('waveResult'),'Wave '+phase+' completed!');text($('waveNext'),'Tiếp tế');text($('waveSeconds'),Math.ceil(g.queue));
    }
    $('uv').hidden=!p.mark;
    if(p.mark)text($('uv'),g.nexus?'Vị trí đã bị đánh dấu':'Đã bị Wasp đánh dấu');
    bossBar(g);
    showVitals(p,root);$('hp').parentElement.style.setProperty('--fill',100*p.hp/p.max+'%');
    showGun({hp:p.hp,motion:{slot:p.slot,reloading:!!p.load},guns:{1:{id:p.gun,ammo:p.mags[1],reserve:Infinity},2:{id:p.sidearm||'usp',ammo:p.mags[2],reserve:Infinity}}});
    text($('cash'),p.money.toLocaleString('en-US')+'$');text($('fragCount'),p.kills+' mạng');
    if(g.campaign)html($('upgrades'),upgrades.map(k=>'<i data-level="'+p.upgrades[k]+'">'+itemArt(k)+'<em>'+p.upgrades[k]+'</em></i>').join(''));
    else html($('upgrades'),'<i data-level="'+p.barrel+'">'+itemArt('damage')+'<em>'+p.barrel+'</em></i>');
    $('abilityStack').hidden=!p.hp;
    for(const [i,v] of [p.frag,p.med].entries()){
      const slot=$('pockets').children[i];slot.classList.toggle('empty',!v);text(slot.querySelector('strong'),v);
    }
    const meta=[...['Q','C','E'].map(k=>Math.ceil(p.cd[k])),p.ultimate,p.boost,...Object.values(p.refills||{}).map(q=>q.length)].join('/');
    if(skills.dataset.state!==meta){
      skills.dataset.state=meta;
      skills.innerHTML=['Q','C','E','X'].map(k=>{
        const x=k==='X',max=x?p.ultMax||7:g.campaign?agents[p.hero][k].max:1,count=x?p.boost?max:p.ultimate:g.campaign?max-p.refills[k].length:+!p.cd[k];
        const cells=Array.from({length:max},(_,i)=>i<count?'<i class="filled"></i>':'<i></i>').join('');
        return '<div class="skillSlot">'+skillIcon(p.hero,k)+'<small>'+(x?p.boost?'MAX':'':p.cd[k]?Math.ceil(p.cd[k])+'s':'')+'</small><div class="'+(x?'ultPoints':'charges')+'">'+cells+'</div><kbd>'+k+'</kbd></div>';
      }).join('');
    }
    text($('toast'),p.armed?'Chuột trái ném  ·  Chuột phải cất':t<g.noticeEnd&&!p.action&&!g.near?g.notice:'');
    $('down').hidden=!!p.hp;if(!p.hp)text($('down'),p.recovery?'Đang được cứu · '+Math.floor(p.recovery/(g.campaign?2:2.36)*100)+'%':'Chờ đồng đội cứu');
    if(g.campaign){
      const cycle=p.medicCycle,gunner=p.perk.gunner,active=cycle<medicDuration;
      const status=$('droneStatus'),visible=p.hp&&dronesLive(g.droneState)&&!tab;
      status.hidden=!visible||(!gunner&&cycle==null);
      if(!status.hidden){
        const lines=[];
        if(gunner)lines.push(t-gunner.shot?.at<.32?'Khai Hoả · Đang bắn':'Khai Hoả');
        if(cycle!=null)lines.push('Trợ Thủ · '+(active?'Hồi máu ':'')+Math.ceil((active?medicDuration:medicPeriod)-cycle)+'s');
        text(status,lines.join('    /    '));status.classList.toggle('healing',active);
      }
      const aid=p.perk.mending,pulse=$('droneHeal'),age=t-aid?.at;
      pulse.hidden=!(visible&&age<.48);
      if(!pulse.hidden){
        pulse.style.opacity=1-(age/.48)**2;
        text(pulse.firstElementChild,'+'+Math.ceil(aid.amount)+' HP');
        pulse.firstElementChild.style.transform='translateY('+(-age*22)+'px)';
      }
      $('cardShield').hidden=!p.hp||!p.shieldHP||t>=p.shieldUntil;
      if(!$('cardShield').hidden)text($('cardShield'),'Lá chắn +'+Math.ceil(p.shieldHP));
      const board=$('board');
      if(board.hidden===!!tab){board.hidden=!tab;if(tab)hover.open();else hover.close()}
      if(tab){
        board.classList.add('squad');
        const stamp=party.map(o=>[Math.round(o.damage),o.kills,o.saves,o.ultimate,...Object.values(o.upgrades)]).join('/');
        if(stamp!==board.dataset.state){
          board.dataset.state=stamp;
          party.forEach((o,i)=>{
            const q=members[i];Object.assign(q,{hero:o.hero,kills:o.kills,saves:o.saves,damage:o.damage,ultimate:o.ultimate});
            badges.set(q,levelIcons(o));
          });
          html(board,campaignTable({party:members,me:members[0]},badges,id=>MEDIA[id],n=>Math.round(n).toLocaleString('vi-VN')));
        }
        hover.refresh();
      }
      return;
    }
    $('board').hidden=!tab;
    if(tab){
      const row=(arr,self=false)=>'<div class="row'+(self?' self':'')+'">'+arr.map(x=>'<span>'+x+'</span>').join('')+'</div>';
      const sorted=[...g.party].sort((a,b)=>b.damage-a.damage);
      const stamp=sorted.map(o=>[o.hero,Math.round(o.damage),o.kills,Math.ceil(o.hp),o.ultimate]).join('/');
      if($('board').dataset.state!==stamp){
        $('board').dataset.state=stamp;
        $('board').innerHTML=row(['Đặc vụ','Hạ gục','Sát thương','Máu'])+sorted.map((o,i)=>row(['<b>#'+(i+1)+'</b><img src="'+MEDIA[o.hero]+'">'+o.hero+(o===p?' · Bạn':'')+(o.ultMax?'　 X '+o.ultimate+'/'+o.ultMax:'')+(o.chipNames?.length?'<small>'+o.chipNames.join(' · ')+'</small><small>'+upgrades.map(k=>'<i>'+itemArt(k)+o.upgrades[k]+'</i>').join('')+'</small>':''),o.kills,Math.round(o.damage),Math.ceil(o.hp)],o===p)).join('');
      }
    }
  };
}
