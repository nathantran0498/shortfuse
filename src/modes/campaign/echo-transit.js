import {scaled} from './echo-supplies.js';
import {battle} from './breach-combat.js';
import {railPath} from './transit-path.js';
import {railSquad,railEnemy} from './transit-ai.js';
import {griffin,impacts} from './transit-griffin.js';
import {missions,ladders,roof,roofAccess} from '../../maps/transit-layout.js';
import {at,d,ball,raised,diff,towards} from './breach-path.js';
import {objectivePressure} from './objective-pressure.js';
import {guns} from '../../weapons/loadout.js';

export const stops=['Bẻ ghi','Cắt đuôi','Mất điện giữa đường','Griffin trên cầu cạn'];
const delays=[2,3,3,0,2,2,2,1.5,1.5,.7,2,0];
const ready=p=>p.hp&&!p.up;
const aboard=p=>ready(p)&&Math.abs(p.x)<1.99&&p.z>=83;
const across=p=>ready(p)&&p.z<=61.26;
const inCab=p=>ready(p)&&p.z<6.7;
const short=(v,n)=>String(Math.max(0,v).toFixed(n)).replace('.',',');
const packs=[
  [['Trooper','Trooper'],['Bulwark','Trooper'],['Engineer','Trooper'],['Wasp','Trooper','Trooper']],
  [['Trooper','Trooper'],['Bulwark','Trooper'],['Trooper','Engineer']],
  [['Trooper','Engineer'],['Specter','Trooper'],['Bulwark','Trooper'],['Specter','Engineer','Trooper']],
  [['Trooper','Trooper'],['Specter','Trooper'],['Bulwark','Trooper']]
];
const doors=[
  [[-26,62],[-7,61],[-25,104],[-14,106]],
  [[0,96],[.3,82],[-.5,79],[0,97]],
  [[.24,28.5],[-.6,61.5],[0,29.5],[0,57]],
  [[0,10.5],[.42,24.5],[0,60],[-.5,11]]
];
export function transitBattle(blocks,emit=()=>{},seed=203){
  const nav=railPath(blocks),boss=griffin(),pressure=objectivePressure(7);
  const s={phase:1,step:0,local:0,dist:0,status:'active',firstContact:'station',stations:{A:true,B:true},
    hp:100,integrity:100,connected:false,download:0,split:0,group:0,broken:false};
  const latches=[at(-2.12,76.34,1.49),at(-2.12,67.8,1.49)];
  const stage={nav,boss,state:s,setup,signal,interact,latches,
    trace(a,b){
      if(s.phase!==2||s.flank||s.split)return;
      const t=Math.min(...latches.map(p=>ball(a,b,p,.28)));
      if(t<1)return {target:latches,zone:'latch',t};
    },
    unlock(pos){
      s.flank=true;nav.refresh(s.step,false,true);
      g.emit('impact',{pos,zone:'body',who:me});g.emit('doors');
      g.say('Đã mở hành lang bên hông 05.');
    }
  };
  let g,kit,team,me,points;
  const pending=[];
  const foes=()=>g.enemies.filter(e=>e.hp);
  const all=rule=>team.every(rule);
  function change(n){
    s.step=n;s.local=0;g.task=null;g.near=null;
    nav.refresh(n===3?2:n,n===10&&boss.hp>0);
    for(const a of team){a.action=null;a.hold=0;a.dest=null}
  }
  function say(line,duration){
    const role=team.slice(1).find(o=>line.startsWith(o.hero.toUpperCase()+' '));
    if(role&&!role.hp){
      const substitute=team.slice(1).find(o=>o.hp);
      if(!substitute)return;
      line=substitute.hero.toUpperCase()+line.slice(role.hero.length);
    }
    kit.say(line,duration);
  }
  function setup(game,common){
    g=game;kit=common;team=g.party;me=g.me;
    Object.assign(g,{rail:true,tick,use:interact,say,mission:stage,enter,points:{}});
    points=g.points;
    for(const [i,[id,x,y,z,label]] of missions.entries())points[id]={id,x,y:i===0?3.2:0,z,label,time:delays[i]};
    points.repair={...points.decode,id:'repair',time:4,label:'Sửa máy chủ'};
    points.link=points.decode;
    points.roof={id:'roof',label:'Lên nóc',time:.52};
    team.forEach((p,i)=>{
      Object.assign(p,at(-12.02-i*1.85,103+i*.66,0),{yaw:Math.PI-.22,up:false,inv:1.8});
    });
    enter(1);
  }
  function unit(type,x,z,extra={}){
    const q=nav.nearest({x,z});
    const e=g.spawn(type,q.x,q.z,{y:nav.floor(q.x,q.z,0),born:g.time,yaw:0,...extra});
    if(type==='Wasp'&&!e.airborne)e.y=nav.floor(e.x,e.z,0)+2.44;
    return e;
  }
  function enter(phase){
    s.phase=phase;g.phaseTime=0;s.status='active';g.cleaning=false;g.queue=0;
    s.group=0;pending.length=0;pressure.reset(g.time+7);
    if(phase===1){
      change(0);
      unit('Trooper',-17,88);unit('Trooper',-15,79);unit('Bulwark',-19.6,93);
      s.guard=unit('Sentry',-20.56,81.76,{load:1.25});
      unit('Engineer',-10.5,72);unit('Marksman',-20,75.6,{perch:true});
    }
    if(phase===2){
      s.dist=0;change(4);
      for(const p of team)if(!nav.can(p.x,p.z))Object.assign(p,nav.nearest(p));
      g.spawn('Wasp',3.63,86,{airborne:true,y:2,cool:1});
      unit('Bulwark',-.35,79);unit('Trooper',.39,77);unit('Engineer',0,67);unit('Trooper',-.5,83.5);
      g.say('SCOUT   /   Lên thang ở đuôi 06 hoặc đẩy thẳng trong khoang.');
    }
    if(phase===3){
      change(6);g.spawn('Wasp',4.3,50,{airborne:true,y:.46,cool:1.8});unit('Trooper',0,29);unit('Engineer',.32,33);unit('Specter',-.35,41.2);
      g.say('HELIOS  /  '+(s.seen==='roof'?'Camera 05 • Ghi nhận đột kích từ nóc':s.seen?'Camera 05 • Ghi nhận đột kích trong khoang':'Mất hình • Tách toa ở giây '+Math.floor(s.cutTime||0)));
    }
    if(phase===4){
      change(10);g.engaged=g.arenaLocked=true;
      for(const p of team)if(!nav.can(p.x,p.z,p.up)){
        Object.assign(p,nav.nearest({x:0,z:36+p.id,y:0}),{air:0,vy:0,up:false});
      }
      unit('Trooper',0,14);unit('Bulwark',-.21,22);
      g.say('SCOUT   /   Phá cả hai động cơ hoặc bắn thẳng vào thân Griffin.',4.5);
    }
    guide();
  }
  function signal(type){
    if(type==='shop-closed')enter(s.phase+1);
  }
  function stop(){
    s.stopped=true;pending.length=0;g.warning=null;
  }
  function task(){
    if(s.status!=='active'||s.stopped||s.step===3)return null;
    if(s.step===2&&s.local<5)return null;
    if(s.step===5&&(s.heavy.hp||!all(across)))return null;
    if(s.broken)return points.repair;
    if(s.step===7&&s.download<10||s.step===8&&(s.power===2||s.download<25))return null;
    if(s.step===10&&boss.hp)return null;
    return points[missions[s.step][0]];
  }
  function interact(id,p){
    if(!p?.hp)return false;
    if(id.startsWith('help')){
      const target=team[+id.at(-1)];
      if(!target||target.hp||d(p,target)>2.1)return false;
      kit.revive(target,.5);
    }else if(id==='roof'){
      if(!roofAccess(p.x,p.z)||s.phase!==2||s.split||s.status!=='active')return false;
      p.up=!p.up;p.y=p.up?roof:0;p.air=p.vy=0;
      p.x=0;p.z=ladders.find(z=>Math.abs(z-p.z)<1.21)-.37;
      s.ladderDelay=1.12;s.ladderHeld=true;
      if(p.up)g.say('Dầm vàng đang tới · Giữ Ctrl hoặc chạm Cúi.');
    }else{
      const work=task();
      if(!work||work.id!==id||d(p,work)>2.22||Math.abs(p.y-work.y)>1.15||p.up)return false;
      switch(id){
        case 'panel':if(s.guard.hp)return false;change(1);g.say('Đã nhả khóa. Gạt cần ghi ở đường 02.');break;
        case 'switch':change(2);g.emit('lift');g.say('Tàu vào ga. Tới tời kéo cạnh toa 06.');break;
        case 'bridge':change(3);g.emit('lift');break;
        case 'safety':
          change(5);s.heavy=unit('Juggernaut',0,60.7,{nextLaunch:1.8,ammo:24});
          g.say('BASTION   /   Tản ra khi giáp tay trái mở!');break;
        case 'uncouple':stop();s.latched=true;g.say('Khớp đã khóa. Dọn sạch quân phía sau rồi về 04.');break;
        case 'decode':
          change(7);s.connected=true;s.power=0;
          g.say('MIRO   /   Dây vàng cuối toa, dây xanh đầu toa.');break;
        case 'reserve':s.power=1;change(8);break;
        case 'main':s.power=2;break;
        case 'repair':s.integrity=100;s.broken=false;pressure.reset(g.time);g.say('Máy đã chạy lại. Canh hai cửa!');break;
        case 'key':stop();s.key=true;g.say('Đích nhận dữ liệu   /   MIRAGE • GA 00');break;
        case 'route':stop();s.routed=true;g.say('Đã chuyển tuyến. Đưa mọi người vào cabin.');break;
      }
    }
    g.emit('interact',{id,p});return true;
  }
  function nextShop(){
    s.status='intermission';g.queue=5;g.cleaning=false;g.emit('clear',{phase:s.phase});
    g.noticeEnd=0;g.task=null;
  }
  function openShop(){
    for(const p of team){
      if(!p.hp)kit.revive(p,.48);
      if(!g.campaign)p.money+=kit.phasePay;p.load=0;p.action=null;p.ammo=25;p.mark=0;p.hold=0;
    }
    me.mags=[0,guns[me.gun].capacity,12];me.boost=false;me.freeze=0;me.melee=null;
    g.shots.length=g.enemies.length=g.smoke.length=0;
    me.air=me.vy=0;g.swap(1,true);g.mode='shop';s.stopped=false;
    g.emit('shop',{phase:s.phase});
  }
  function reinforcements(){
    if(s.stopped||s.status!=='active')return;
    const busy=foes().length>=8;
    const due=pressure.due(g.time,[0,8.4,8,7,10][s.phase]*(g.rules?.interval||1),{repair:s.broken,busy:busy||pending.length>0});
    if(s.broken){pending.length=0;g.warning=null;return}
    if(due){
      const lists=packs[s.phase-1],set=lists[s.group%lists.length];
      const candidates=doors[s.phase-1].slice();
      if(s.phase===4&&s.open)candidates.unshift([0,-3.9]);
      const rating=([x,z])=>{
        const pos=at(x,z,1.42);
        const seen=Math.abs(diff(towards(me,pos),me.yaw))<.98&&nav.sight(raised(me,me.eye),pos);
        const nearest=Math.min(...kit.alive().map(q=>d(pos,q)));
        return Math.min(18,nearest)-(seen?23:0)-(nearest<4?22:0)+g.rand()*4;
      };
      const [x,z]=candidates.map(q=>[q,rating(q)]).sort((a,b)=>b[1]-a[1])[0][0];
      g.warning=at(x,z,nav.floor(x,z));g.emit('bay',{pos:g.warning});
      scaled(g,set).forEach((type,i)=>pending.push({x,z,type,due:g.time+1.34+i*.43}));
      s.group++;
    }
    if(pending.length&&g.time>=pending[0].due&&!busy){
      const {x,z,type}=pending.shift();
      const q=nav.nearest({x,z});
      const e=unit(type,x,z,{yaw:towards(q,me),cool:.95});
      e.order=s.phase===3?points.decode:at(me.x,me.z,0);
      if(!pending.length)g.warning=null;
    }
  }
  function systems(dt,input){
    s.local+=dt;
    if(s.phase>1)s.dist+=dt*13;
    if(s.split)s.split=Math.max(0,s.split-dt/4.7);
    if(!input.use)s.ladderHeld=false;
    if(s.step===2&&s.local>=5&&!s.arrived){s.arrived=true;g.emit('doors')}
    s.ladderDelay=Math.max(0,(s.ladderDelay||0)-dt);
    if(s.status==='intermission'){
      if(s.split&&g.queue>3.8&&g.queue-dt<=3.8)g.say('BASTION   /   Cắt rồi. Còn bốn toa.',1.6);
      if(s.split&&g.queue>1.8&&g.queue-dt<=1.8){g.emit('static');g.say('LOA TRẦN   /   “Còn bốn toa.”',1.72)}
      g.queue-=dt;
      if(g.queue<=0)openShop();
      return;
    }
    if(s.step===3&&s.local>=1.6&&!s.stopped){stop();nav.refresh(3)}
    if(s.phase===2){
      if(me.z<81&&me.z>75&&!me.up&&!s.flank&&!s.tip){
        s.tip=true;g.say('Bắn chốt đỏ bên trái để mở hành lang đánh sườn.');
      }
      const h=me.up?(40+me.z%40-s.dist%40)%40:40;
      if(h<18&&s.beam>=18)g.emit('bay',{pos:me});
      if(h<1.05&&me.hp&&me.eye>1.2&&!(s.bonk>g.time)){
        s.bonk=g.time+.85;g.damage(me,22,at(me.x,me.z-1,4));me.freeze=.52;
      }
      s.beam=h;
      if(!s.seen&&me.z<85&&me.z>66&&me.hp){
        const camera=at(0,73,me.up?5.98:2.97);
        if(nav.sight(camera,raised(me,me.eye)))s.seen=me.up?'roof':'aisle';
      }
      if(s.step===5&&!s.heavy.hp&&s.stopped&&!foes().length&&all(across)){
        s.split=1;s.cutTime=g.time;change(6);g.emit('split');g.emit('lift');nextShop();return;
      }
    }
    if(s.phase===3&&s.connected&&!s.broken&&s.step<9){
      const cap=[15,30,45][s.power];s.download=Math.min(cap,s.download+dt);
      if(s.download>=25&&!s.trick){
        s.trick=g.time;unit('Specter',0,46,{order:points.decode});g.emit('static');g.say('LOA TRẦN   /   “Cuối toa! Gạt cầu dao tròn!”',2.4);
      }
      if(s.trick&&!s.truth&&g.time>s.trick+2.48){
        s.truth=true;g.say('MIRO   /   “Ai vừa nhại giọng tôi đấy? Tam giác, đầu toa!”');
      }
      if(s.download>=45)change(9);
    }
    if(s.phase===4){
      boss.tick(g,dt);
      if(!boss.hp&&!s.open){
        s.open=true;g.arenaLocked=false;nav.refresh(10,false);pressure.reset(g.time);
        unit('Trooper',0,-2);unit('Trooper',.43,4);
      }
    }
    impacts(g,dt);
    reinforcements();
    g.cleaning=!!s.stopped&&foes().length>0;
    if(!s.stopped||g.cleaning||boss.markers.length)return;
    if(s.phase===1&&all(aboard)){
      nav.aboard();s.boarded=true;nextShop();
    }else if(s.phase===3&&team.every(ready))nextShop();
    if(s.phase===4&&all(inCab)){
      g.mode='ending';g.film=0;g.shots.length=g.smoke.length=0;
      g.emit('cinema');
    }
  }
  function guide(){
    const markers=[],todo=g.task=task();
    let title=todo?.label||'',hint=missions[s.step][5];
    const add=(x,z,label,y=0,id='waypoint')=>markers.push({...at(x,z,y),id,label});
    const roster=(rule,text)=>{s.assembled=team.filter(rule).length;title=text+'  '+s.assembled+'/4';hint='Cứu người gục và chờ đủ bốn thành viên.'};
    s.assembled=null;
    if(me.up){
      add(0,68,'Xuống toa 05',roof-.9);hint='Giữ Ctrl khi sắp qua dầm. Xuống thang 05.';
    }else if(todo){
      if(!s.step&&me.y<3.02){
        const a=me.z>=79?1:-1;
        if(me.x<-24&&me.z>66&&me.z<94)add(-25.6,66,'Lối bảo trì');
        else if(Math.abs(me.x+20)<1.56&&Math.abs(me.z-79)<13.1)add(-20,79+4.69*a,'Buồng điều độ',3.2);
        else add(-20,79+13.28*a,'Lên cầu thang');
      }else if(s.step===1&&me.y>.25)add(-20,me.z<79?65.7:92.3,'Xuống sân ga');
      else markers.push(todo);
    }
    if(!s.step&&s.guard.hp){
      title='Phá ụ súng điều độ';hint='Hạ Sentry để mở khóa bảng điều khiển.';
      if(me.y>2.4){markers.length=0;add(s.guard.x,s.guard.z,'Sentry',s.guard.y,'hostile')}
    }
    if(s.step===2&&s.local<5){title='Tàu đang vào ga';hint='Tới tời kéo cạnh toa 06.';add(-6,89.5,'Cầu nối')}
    if(s.step===3){
      if(!s.stopped){title='Đang hạ cầu';hint='Giữ vị trí bên sân ga.'}
      else{roster(aboard,'Lên toa 06');add(-.5,90,'Lên tàu')}
    }
    if(s.step===4){hint=me.up?'Xuống ở cửa sập 05.':'Đi trong khoang hoặc leo thang lên nóc.'}
    if(s.step===5){
      if(s.heavy.hp){title='Hạ Juggernaut';hint='Tránh vòng đỏ khi nắp tay trái mở.';s.heavy.visible=.5;if(d(me,s.heavy)>8)add(s.heavy.x,s.heavy.z,'Juggernaut',s.heavy.y,'hostile')}
      else if(!all(across)){roster(across,'Qua vạch trắng');add(0,59,'Tập hợp • 04')}
    }
    if(s.connected&&s.phase===3&&!s.key){
      if(s.broken){title='Sửa máy chủ';hint='Tạm ngừng tiếp viện · Giữ F trong 4 giây.'}
      else if(!todo){title='Bảo vệ máy chủ';hint='Canh cửa 02 và sân hàng 04.'}
      else if(s.step===7||s.step===8){
        const wait=(s.step===7?15:30)-s.download;
        title=wait>0?'Chuyển nguồn • '+short(wait,1)+' s':'Mất điện • Chuyển nguồn';
        hint=s.step===7?'Dây vàng • Hình tròn ở cuối toa.':'Dây ngọc • Tam giác ở đầu toa.';
      }
    }
    if(s.step===10&&boss.hp){
      title='Hạ Griffin';
      hint=!boss.parts.Pod_L&&!boss.parts.Pod_R?'Hết tên lửa • Đề phòng Wasp!':'Phá 2 động cơ hoặc bắn thân trực thăng.';
      if(![54,18].some(z=>Math.abs(z-me.z)<8.45))add(0,me.z>36?54:18,'Vị trí bắn');
    }
    if(s.routed){roster(inCab,'Vào cabin');add(0,1,'Đầu máy')}
    if(g.cleaning){
      const rest=foes();markers.length=0;title='Dọn địch còn lại • '+rest.length;hint='Tiếp viện đã ngừng.';
      for(const e of rest){e.visible=.6;add(e.x,e.z,e.type,e.y,'hostile')}
    }
    if(s.step===5&&s.latched&&!foes().length&&all(across))title='Tách toa';
    if(s.status==='intermission'){title='Hoàn thành mục tiêu';hint='Tiếp tế sau '+Math.ceil(g.queue)+' giây';markers.length=0}
    const near=[];
    for(const a of team)if(!a.hp){
      const goal={...at(a.x,a.z,a.y),id:'help'+a.id,label:'Cứu '+a.hero,time:g.campaign?2:2.2};
      markers.push(goal);if(a.id&&d(a,me)<1.98&&Math.abs(me.y-a.y)<1.08&&nav.sight(centerOf(me),centerOf(a)))near.push(goal);
    }
    if(!s.ladderDelay&&!s.ladderHeld&&s.phase===2&&s.status==='active'&&roofAccess(me.x,me.z))
      near.push({...points.roof,label:me.up?'Xuống khoang':'Lên nóc'});
    if(todo&&(s.step||!s.guard.hp)&&d(me,todo)<2.03&&Math.abs(me.y-todo.y)<1.03&&!me.up)near.push(todo);
    g.near=me.hp?near[0]:null;g.goals=markers;g.objective=title;g.detail=hint;
  }
  function centerOf(a){return raised(a,1.22)}
  function tick(dt,input={}){
    if(g.mode==='ending'){
      const prev=g.film;g.film+=dt;
      if(prev<9.6&&g.film>=9.6)g.emit('knock');
      if(prev<13&&g.film>=13)g.emit('doors');
      if(g.film>=16){g.mode='won';g.emit('won')}
      return;
    }
    if(g.mode!=='live'||dt<=0)return;
    g.time+=dt;g.phaseTime+=dt;
    const before=team.map(p=>[p.x,p.z]);
    for(const p of team){p.inv=Math.max(0,p.inv-dt);p.mark=Math.max(0,p.mark-dt)}
    for(let j=g.enemies.length-1;j>=0;j--){
      const e=g.enemies[j];if(!e.hp&&g.time-e.dead>3.38)g.enemies.splice(j,1);
    }
    for(let j=g.smoke.length-1;j>=0;j--)if((g.smoke[j].life-=dt)<=0)g.smoke.splice(j,1);
    guide();
    kit.controls(dt,s.bonk>g.time?{...input,duck:true}:input);
    kit.projectiles(dt);
    if(s.status==='active'){
      railSquad(g,dt,kit.revive);
      for(const e of g.enemies)railEnemy(g,e,dt);
    }
    if(g.mode!=='live')return;
    for(const p of team){const [x,z]=before[p.id];p.vx=(p.x-x)/dt;p.vz=(p.z-z)/dt}
    systems(dt,input);guide();
  }
  return battle(emit,seed,stage);
}
