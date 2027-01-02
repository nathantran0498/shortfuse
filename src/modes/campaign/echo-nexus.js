import {replica} from './echo-balance.js';
import {scaled} from './echo-supplies.js';
import {battle} from './breach-combat.js';
import {at,ball,d,raised,clamp,towards,diff} from './breach-path.js';
import {center,enemyAI,canSee} from './breach-ai.js';
import {impacts,juggernaut} from './transit-griffin.js';
import {objectivePressure} from './objective-pressure.js';
import {nexusPath} from './nexus-path.js';
import {architect} from './nexus-architect.js';
import {nexusTeam} from './nexus-team.js';
import {copies} from './nexus-replica.js';
import {mapState,stepBlocks} from '../../maps/nexus-layout.js';
import {guns} from '../../weapons/loadout.js';

export const chapters=['Đừng né vội','Không buông bên kia','Người bên kia','The Architect'];
const alive=e=>e.hp>0;
const marker=(id,x,z,label,time=0,y=0)=>({id,x,z,label,time,y});
const gates=[
  [[-7,13],[7,13],[-7,-8],[7,-8],[0,-8]],
  [[-13,-43],[13,-43],[-13,-18],[13,-18],[0,-44]],
  [[-5,-64],[5,-64],[-5,-52],[5,-52]],
  [[-6,-111],[6,-111],[5,-103],[-5,-103]]
];
const packs=[
  ['Trooper Trooper Bulwark','Trooper Wasp Trooper','Engineer Trooper Trooper','Trooper Marksman Trooper'],
  ['Trooper Specter Trooper Wasp','Bulwark Trooper Engineer','Trooper Trooper Specter Marksman'],
  ['Trooper Trooper Wasp','Bulwark Trooper Specter','Marksman Trooper Trooper'],
  ['Trooper Trooper Bulwark','Trooper Specter Wasp','Trooper Trooper Marksman']
];
export function nexusBattle(blocks,emit=()=>{},seed=401,difficulty=0){
  const map={...mapState(),swing:1,show:false,broken:[false,false,false,false],targets:[0,0,0,0]};
  const s={phase:1,step:0,map,difficulty,firstContact:true,stations:{A:true,B:true},status:'active',
    locks:[true,true],misses:0,volley:0,laser:null,stores:[0,0],auto:[0,0],download:0,brake:0,
    habits:{left:0,right:0,stack:0,smoke:0,rescue:0,samples:0},device:null};
  const nav=nexusPath(s),boss=architect(),pressure=objectivePressure(),queue=[];
  const points={
    bridge:marker('bridge',1.92,-8.54,'Xoay cầu',2),brake:marker('brake',2.34,-58.7,'Phanh dây chuyền',1.5),
    cell:{...marker('cell',0,-60.5,'Bộ cấp điện',0,1.88),hp:310},
    print:marker('rally',0,-71,'Phòng in'),erase:marker('erase',-2,-106.1,'Xóa kho huấn luyện',2),
    court:marker('rally',0,-118,'Vòng trắng')
  };
  for(let i=0;i<2;i++){
    const sign=i?1:-1,id=i?'B':'A';
    points['pad'+i]=marker('pad'+i,3*sign,-3.54,'Khóa 0'+(i+1));
    points[id]=marker(id,9*sign,-31,'Kho '+id,2);
    points['relay'+i]=marker('relay'+i,14*sign,-131,'Ngắt trạm '+id,4);
  }
  const stage={state:s,nav,boss,setup,signal,interact,trace,hit,
    multiplier:(e,zone,who)=>e.copy?(e.cast&&zone==='body'?replica.castBody:1)*(who.empRounds?1.35:1):1};
  let g,kit,team,me,echo;
  const active=()=>g.enemies.filter(alive);
  function setup(game,shared){
    g=game;kit=shared;team=g.party;me=g.me;echo=copies(g);
    Object.assign(g,{nexus:true,rail:true,points,enter,tick,use:interact,say:kit.say,unit,stop,hit,echo,task:null});
    enter(1);
  }
  function signal(id){if(id==='shop-closed')enter(s.phase+1)}
  function unit(type,x,z,extra={}){
    const q=nav.nearest({x,z}),leader=kit.alive()[0]||me;
    const e=g.spawn(type,q.x,q.z,{born:g.time,yaw:towards(q,leader),order:leader,nextLaunch:2.62,...extra});
    if(type==='Marksman'&&!e.perch)e.speed=2.35;
    return e;
  }
  function enter(n){
    Object.assign(s,{phase:n,step:0,status:'active',group:0,stopped:false,local:0,laser:null,device:null,wall:null});
    g.queue=g.phaseTime=0;g.cleaning=g.arenaLocked=false;g.task=g.warning=g.near=null;queue.length=0;
    g.enemies.length=g.shots.length=g.smoke.length=boss.markers.length=0;
    pressure.reset(g.time+5.5);map.swing=+(n===1);map.printLock=map.shield=0;map.scan=-1;
    nav.refresh();
    const z=[0,18.91,-15.12,-48.19,-100.48][n];
    team.forEach((p,i)=>{
      Object.assign(p,at([0,-1.48,1.36,2.39][i],z+(i===1||i===2?.87:0),0),
        {previousDamage:p.damage,inv:2,air:0,vy:0,yaw:Math.PI,pitch:0,hold:0,action:null,target:null,saving:null,dest:null,path:[],vx:0,vz:0,mark:0});
    });
    const deployment=[
      [['Trooper',-4,8],['Trooper',5,12],['Trooper',6,-3],['Trooper',-7,1],['Bulwark',-2,4],['Bulwark',2,1],
        ['Marksman',-7,-6.4,{x:-7.05,z:-5,y:1.25,perch:true}],['Wasp',6,7],['Wasp',-5,-3]],
      [['Trooper',-8,-18],['Trooper',9,-18],['Trooper',-9,-23],['Engineer',10,-27],['Marksman',-9,-39,{x:-7.9,z:-41.4,y:1.4,perch:true}],
        ['Trooper',-4,-41],['Trooper',5,-33],['Wasp',2,-42],['Bulwark',6,-31]],
      [['Trooper',-5,-56],['Trooper',6,-56],['Engineer',-5,-63],['Engineer',5,-63],['Wasp',2,-58],
        ['Trooper',-2,-59],['Trooper',2,-62],['Wasp',-3,-62]],
      [['Trooper',-6,-105],['Trooper',6,-106],['Bulwark',0,-109],['Trooper',-5,-111],['Specter',1,-110],
        ['Wasp',-3,-110],['Trooper',5,-107],['Marksman',3,-111]]
    ];
    for(const args of deployment[n-1])unit(...args);
    g.say(['SCOUT  /  Nó bắn vào chỗ cái xe vừa đứng. Dùng tia mở cửa!',
      'MIRO  /  Chọn một kho. Tôi lo đầu bên kia.',
      'BASTION  /  Bắn vào lõi trên ray. Có phanh ở bên phải.',
      'MYTH  /  Xóa kho huấn luyện. Chúng ta cùng vào.'][n-1],4);
    guide();
  }
  function stop(){
    s.stopped=true;queue.length=0;g.warning=null;g.task=null;g.noticeEnd=0;
  }
  function waves(){
    if(s.stopped)return;
    const n=s.phase,count=active().length;
    // Reserve one place for the scripted Specter or Juggernaut.
    const limit=n===2&&s.download<20?11:12;
    if(pressure.due(g.time,7*(g.rules?.interval??[1,.9,.75][difficulty]),{busy:queue.length>0||count>=limit})){
      const pool=gates[n-1],list=packs[n-1];
      let atSpawn,best=-Infinity;
      for(const [x,z] of pool){
        const spot=nav.nearest({x,z}),dist=Math.min(...kit.alive().map(p=>d(p,spot)));
        const rating=Math.min(18,dist)-Math.max(0,dist-25)*.65+(dist<5?-35:0)+g.rand()*5-
          (Math.abs(diff(towards(me,spot),me.yaw))<.9&&nav.sight(center(me),raised(spot,1))?8:0);
        if(rating>best){atSpawn=spot;best=rating}
      }
      const group=list[s.group++%list.length].split(' ');
      if(n===1&&s.locks.includes(false))group[0]='Specter';
      if(!g.campaign&&difficulty===2)group.push('Trooper');
      g.warning=atSpawn;g.emit('bay',{pos:atSpawn});
      scaled(g,group).forEach((type,i)=>queue.push({...atSpawn,type,due:g.time+1.41+i*.41}));
    }
    if(queue.length&&g.time>=queue[0].due&&count<limit){
      const q=queue.shift();
      const pad=[0,.9,-.9,1.8,-1.8].map(a=>nav.nearest({x:q.x+a,z:q.z})).find(v=>active().every(e=>d(v,e)>.54)&&kit.alive().every(p=>d(v,p)>2));
      if(pad)unit(q.type,pad.x,pad.z,{cool:1.27});
      if(!queue.length)g.warning=null;
    }
  }
  function trace(a,b){
    const o=s.phase===3&&!s.step?points.cell:s.device;
    if(!o?.hp)return;
    const t=ball(a,b,o,o===points.cell?.53:.46);
    if(t<1)return {t,object:o,target:o,zone:'body'};
  }
  function hit(h,n,who){
    const o=h.object;if(!o.hp)return;
    g.emit('impact',{who,pos:h.pos,zone:'body'});
    o.hp=Math.max(0,o.hp-n);
    if(o.hp)return;
    g.emit('blast',{pos:o,r:1.2});
    if(o===points.cell){stop();g.say('Đã ngắt nguồn. Dọn sạch lối tới xưởng in.')}
    else g.say('Đã vô hiệu hóa thiết bị Miro.');
  }
  function actions(){
    if(s.status!=='active')return [];
    if(boss.final)return [points.relay0,points.relay1].filter((_,i)=>!map.relay[i]);
    if(s.stopped)return [];
    if(s.phase===1)return s.locks.some(Boolean)?[]:[points.bridge];
    if(s.phase===2)return kit.alive().length===1?[points.A,points.B].filter((_,i)=>s.auto[i]<=g.time):[];
    if(s.phase===3)return s.brake<=g.time?[points.brake]:[];
    return [points.erase];
  }
  function interact(id,p){
    if(!p?.hp||s.status!=='active')return false;
    if(id.startsWith('help')){
      const q=team[+id.slice(4)];if(!q||q.hp||d(p,q)>2.14||!nav.sight(center(q),center(p)))return false;
      kit.revive(q,.5);return true;
    }
    const o=points[id];if(!o||d(o,p)>2.16||!actions().includes(o)||!nav.sight(raised(p,1.68),raised(o,1.68)))return false;
    if(id==='bridge'){stop();g.say('Cầu đã nối. Hai kho ở phía trước.')}
    if(id==='A'||id==='B')s.auto[+(id==='B')]=g.time+45;
    if(id==='brake'){s.brake=g.time+5;g.say('Giữ ray 5 giây. Bắn lõi!')}
    if(id==='erase'){stop();g.say('Đã xóa kho huấn luyện. Tập hợp ở vòng trắng.')}
    if(id.startsWith('relay')){map.relay[+id.at(-1)]=true;boss.choice='relay';g.emit('doors')}
    g.emit('interact',{id,p});return true;
  }
  function bridge(dt){
    if(s.stopped){map.swing=Math.max(0,map.swing-dt*.68);return}
    if(!s.locks.some(Boolean))return;
    if(!s.laser&&s.local>=s.volley){
      const pads=[points.pad0,points.pad1];
      let i=pads.findIndex((p,j)=>s.locks[j]&&d(p,me)<=1.22);
      const manual=i!==-1;
      if(i<0)i=s.locks[+(me.x>0)]?+(me.x>0):+(me.x<=0);
      const pad=pads[i],bot=kit.alive().filter(q=>q.id&&!q.saving).sort((a,b)=>d(a,pad)-d(b,pad))[0];
      const target=(!me.hp||(!manual&&s.misses>=2&&bot))?bot:me;
      if(!target||s.local<5){s.bait=null;return}
      if(target!==me&&d(target,pad)>1.14){s.bait={target,pad};return}
      s.bait=null;
      s.laser={target,i,from:at(pad.x,10.8,3.47),pad,at:g.time};g.emit('tap');
    }
    const q=s.laser;if(!q)return;
    const age=g.time-q.at;
    if(!q.fixed){
      const side=+(q.target.x>0);
      if(s.locks[side]&&side!==q.i){
        q.i=side;q.pad=points['pad'+side];q.from=at(q.pad.x,10.8,3.47);
      }
      q.good=q.target.hp>0&&d(q.target,q.pad)<=1.22;
      q.to=q.good?at(q.pad.x,-6.27,1.36):center(q.target);
      if(age>=1.8){q.fixed=true;q.foot={x:q.target.x,z:q.target.z};g.emit('tap')}
    }
    if(age<2.7)return;
    const t=nav.line(q.from,q.to);
    const end=at(q.from.x+(q.to.x-q.from.x)*t,q.from.z+(q.to.z-q.from.z)*t,q.from.y+(q.to.y-q.from.y)*t);
    g.emit('cannon',{from:q.from,to:end});
    for(const p of kit.alive())if(ball(q.from,end,center(p),.84)<1||d(end,p)<.84)g.damage(p,54,q.from);
    if(q.good&&t>.98){
      s.locks[q.i]=false;s.misses=0;g.emit('doors');g.emit('blast',{pos:end,r:1.87});
      g.say(s.locks.some(Boolean)?'Đã phá một khóa. Đổi bên!':'Hai khóa đã vỡ. Xoay cầu.');
    }else if(++s.misses===2)g.say('Tôi nhận dấu. Yểm trợ cho tôi!');
    s.laser=null;s.volley=s.local+6;
  }
  function archive(dt){
    s.stores=[points.A,points.B].map(o=>kit.alive().filter(p=>d(p,o)<=3.5).length);
    const k=[points.A,points.B].findIndex(o=>me.hp&&d(me,o)<=3.5);
    if(k>=0)s.side=k;
    if(s.stopped||!s.stores.every((n,i)=>n||s.auto[i]>g.time))return;
    const last=s.download;s.download=Math.min(30,s.download+dt);
    if(last<8&&s.download>=8){
      s.flank=s.stores[0]<=s.stores[1]?-1:1;
      g.say('Specter sắp áp sát kho '+(s.flank<0?'A':'B')+'!',2);
    }
    if(last<10&&s.download>=10){map.shutters=[0,1];unit('Specter',s.flank*12,-41)}
    if(last<20&&s.download>=20){
      map.shutters=[1,0];unit('Juggernaut',0,-42);g.say('Juggernaut ở giữa. Bắn vào sườn!');
    }
    if(s.download===30){stop();map.shutters=[1,1];g.say('MIRO  /  Hai lượt 001. Bốn tiến trình vẫn đang chạy.')}
  }
  function room(dt){
    if(s.phase===3){
      if(!s.step){
        if(!s.stopped&&g.time>=s.brake)map.press+=dt*2.65;
        points.cell.x=.52*Math.sin(map.press);
      }else if(s.step===1&&team.every(p=>p.hp&&p.z< -66.1)){
        s.step=2;map.scan=0;map.shield=map.printLock=1;g.arenaLocked=true;
        g.shots.length=g.smoke.length=0;echo.snapshot();g.emit('doors');
      }else if(s.step===2&&(map.scan+=dt)>=2.7){
        s.step=3;map.scan=-1;map.shield=0;nav.refresh();
        echo.deploy(0,4,false);g.say('ECHO  /  “Tôi qua trước.”   •   '+s.read);
      }
    }else if(s.step===1&&team.every(p=>p.hp&&p.z< -114.2)){
      s.step=2;map.lock=1;g.arenaLocked=true;g.shots.length=g.smoke.length=0;
      boss.start(g);g.emit('doors');
    }
  }
  function guide(){
    const goals=[],foes=active(),n=s.phase;
    let title='',hint='',task;
    if(n===1){
      const order=[points.pad0,points.pad1].filter((_,i)=>s.locks[i]).sort((a,b)=>d(me,a)-d(me,b));
      if(order.length){
        const q=s.laser;
        title='Dụ tia phá khóa  '+(2-order.length)+'/2';
        hint=q?.fixed?'Né ngang ngay!':q?.good?'Đợi tiếng gõ thứ hai rồi né.':s.bait?'Yểm trợ người đang dụ tia.':'Đứng trong vòng vàng, chờ hai tiếng gõ.';
        task=q?.pad||s.bait?.pad||order[0];goals.push(...order.filter(o=>o!==task));
      }else{task=points.bridge;title=task.label;hint='Giữ F 2 giây tại bảng điều khiển.'}
    }else if(n===2){
      title='Giữ đồng thời hai kho';
      const empty=[points.A,points.B].filter((o,i)=>!s.stores[i]&&s.auto[i]<=g.time);
      hint=kit.alive().length===1?'Giữ F 2 giây để tự giữ kho trong 45 giây.':empty.length?'Đến '+empty.map(o=>o.label).join(' hoặc ')+'. Tiến độ được giữ.':'Bắn chéo qua khe giữa hai kho.';
      goals.push(points.A,points.B);
    }else if(n===3){
      if(!s.step){
        title='Bắn vỡ bộ cấp điện';task=points.cell;
        hint=s.brake>g.time?'Phanh đang giữ · '+Math.ceil(s.brake-g.time)+' giây':'Giữ F cạnh phanh để dừng ray 5 giây.';
        if(s.brake<=g.time)goals.push(points.brake);
      }else if(s.step===1){task=points.print;title='Tập hợp trong phòng in';hint='Cả đội qua cửa để bắt đầu quét.'}
      else if(s.step===2){title='Đang in ECHO Squad';hint='Kính sắp hạ. Chọn vị trí và chuẩn bị bắn.'}
      else {title='Hạ ECHO Squad  '+(4-foes.length)+'/4';hint='Bắn lõi ngực sáng khi bản sao dùng chiêu.'}
    }else if(!g.engaged){
      task=s.step?points.court:points.erase;title=s.step?'Vào buồng lõi':task.label;
      hint=s.step?'Cứu người bị hạ và cùng qua vòng trắng.':'Giữ F 2 giây để cắt tiếp viện.';
    }else if(boss.final){
      title='Phá lõi hoặc ngắt hai trạm';
      hint=boss.open?'Lõi mở! Bắn vào tâm trắng.':'Giữ F 4 giây mỗi trạm hoặc chờ lõi mở.';
      goals.push(...actions());
    }else{
      title='The Architect · '+boss.state;
      hint=boss.cast?boss.cast.hint:boss.band===3?'Bắn vào lõi đỏ. Né khối chắn nhấp nháy.':'Kéo tia qua tay sáng. Né ở tiếng gõ thứ hai.';
    }
    if(s.phase===1&&s.stopped){task=null;title='Cầu đang xoay';hint='Đợi nhịp cầu vào vị trí.'}
    g.cleaning=s.stopped&&!g.engaged&&!s.step&&foes.length>0;
    if(g.cleaning){
      task=null;goals.length=0;title='Dọn lính còn lại · '+foes.length;hint='Đã cắt tiếp viện. Theo dấu đỏ để tìm lính.';
      for(const e of foes){e.visible=.51;goals.push(marker('hostile',e.x,e.z,e.type,0,e.y))}
    }
    if(s.status==='intermission'){
      title='Đã hoàn thành mục tiêu';hint='Tiếp tế sau '+Math.ceil(g.queue)+' giây';task=null;goals.length=0;
    }
    if(task)goals.unshift(task);
    const helps=team.filter(p=>!p.hp).map(p=>marker('help'+p.id,p.x,p.z,'Cứu '+p.hero,g.campaign?2:2.2,p.y));
    goals.push(...helps);
    g.task=task;g.objective=title;g.detail=hint;g.goals=goals;
    g.near=me.hp?[...helps,...actions()].find(o=>d(o,me)<2.05&&Math.abs(me.y-o.y)<1.12&&
      (o.id.startsWith('help')?nav.sight(center(me),raised(o,1)):nav.line(raised(me,1.68),raised(o,1.68))>.95))||null:null;
  }
  function next(){
    g.arenaLocked=false;map.printLock=0;s.wall=null;nav.refresh();s.status='intermission';g.queue=5;g.emit('clear',{phase:s.phase});
    for(const p of team){p.action=null;p.hold=0}
  }
  function shop(){
    for(const p of team){
      if(!p.hp)kit.revive(p,.48);
      p.load=0;p.mark=0;p.action=null;p.ammo=25;if(!g.campaign)p.money+=kit.phasePay;
    }
    me.mags=[0,guns[me.gun].capacity,12];me.boost=false;me.freeze=0;me.melee=null;
    g.shots.length=g.enemies.length=g.smoke.length=0;me.air=me.vy=0;g.swap(1,true);
    g.mode='shop';g.emit('shop',{phase:s.phase});
  }
  function conclude(branch){
    s.result=branch;s.status='complete';map.lock=0;map.relay.fill(true);boss.hp=0;
    g.arenaLocked=g.engaged=false;g.mode='ending';g.film=0;
    g.shots.length=g.smoke.length=boss.markers.length=0;
    for(const e of active()){e.dead=g.time;e.hp=0}
    g.emit('cinema',{branch});
  }
  function tick(dt,input={}){
    if(g.mode==='ending'){
      const last=g.film;g.film+=dt;
      for(const [t,type] of [[2.2,s.result==='relay'?'knock':'doors'],[6.8,'knock'],[8.5,'third'],[10,'doors'],[23.31,'knock']])
        if(last<t&&g.film>=t)g.emit(type);
      if(g.film>=26){g.mode='won';g.emit('won')}
      return;
    }
    if(g.mode!=='live'||dt<=0)return;
    const n=s.phase;
    // Sample inputs only inside the remaining time. Resolve both win paths together.
    if(boss.final)dt=Math.min(dt,Math.max(1e-9,boss.deadline-g.time));
    g.time+=dt;g.phaseTime+=dt;s.local+=dt;
    const prev=team.map(p=>[p.x,p.z]);
    for(const p of team){p.inv=Math.max(0,p.inv-dt);p.mark=Math.max(0,p.mark-dt)}
    for(const l of [g.enemies,g.smoke])for(let i=l.length-1;i>=0;i--){
      const o=l[i];if(l===g.smoke?(o.life-=dt)<=0:!o.hp&&g.time-o.dead>3.4)l.splice(i,1);
    }
    if(s.wall&&g.time>=s.wall.until){s.wall=null;nav.refresh()}
    if(boss.final)boss.clock(g.time);
    guide();kit.controls(dt,input);kit.projectiles(dt);
    if(s.status==='active'){
      if(n<=2)echo.observe(dt);
      if(n===1)bridge(dt);
      if(n===2)archive(dt);
      if(n>=3)room(dt);
      if(g.engaged){
        boss.tick(g,dt);
        stepBlocks(map,dt,[...team,...active()]);
      }
      nav.refresh();
      if(g.mode!=='live')return;
      nexusTeam(g,dt,kit.revive);
      if(boss.final){
        if(map.relay.every(Boolean)||!boss.hp){conclude(map.relay.every(Boolean)?'relay':'core');return}
        if(g.time>=boss.deadline-1e-8){s.status='timeout';g.mode='failed';g.emit('failed');return}
      }
      for(const e of g.enemies){
        if(!e.hp)continue;
        if(e.copy)echo.tick(e,dt);
        else if(e.type==='Juggernaut')juggernaut(g,e,dt);
        else{
          if(e.order&&!e.order.hp)e.order=kit.alive()[0];
          enemyAI(g,e,dt);
        }
        if(g.mode!=='live')return;
      }
      impacts(g,dt);if(g.mode!=='live')return;
      waves();
      if(s.stopped&&!g.engaged&&!active().length&&!boss.markers.length){
        if(n===1){if(!map.swing)next()}
        else if(n===2)next();
        else if(!s.step){s.step=1;nav.refresh();g.emit('doors')}
        else if(n===3&&s.step===3){next();g.say('THE ARCHITECT  /  Cậu quay lại cứu người đó dù…')}
      }
    }else if((g.queue-=dt)<=1e-8)shop();
    for(const p of team){const [x,z]=prev[p.id];p.vx=(p.x-x)/dt;p.vz=(p.z-z)/dt}
    guide();
  }
  return battle(emit,seed,stage);
}
