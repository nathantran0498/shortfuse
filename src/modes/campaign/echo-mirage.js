import {courier} from './echo-balance.js';
import {scaled} from './echo-supplies.js';
import {battle} from './breach-combat.js';
import {at,ball,d,raised,clamp,towards,diff} from './breach-path.js';
import {center,enemyAI,canSee} from './breach-ai.js';
import {impacts,juggernaut} from './transit-griffin.js';
import {objectivePressure} from './objective-pressure.js';
import {labPath} from './mirage-path.js';
import {gemini} from './mirage-duo.js';
import {labTeam} from './mirage-team.js';
import {approaches,cart,cols,lanes,labs} from '../../maps/mirage-layout.js';
import {guns} from '../../weapons/loadout.js';
export const chapters=['Lượt vào thứ năm','Ba phòng nói dối','Ai cầm chìa khóa?','Hai nửa một nhịp'];
const alive=e=>e.hp>0;
const slide=(a,b,v)=>a+clamp(Number(b)-a,-v,v);
const marker=(id,x,z,label,time=0,y=0)=>({id,x,z,label,time,y});
const gates=[
  [[-3,3],[11,6],[10,25],[-2,27],[7,13]],
  [[-10,-34],[10,-34],[-10,-14],[10,-14],[5,-51],[-26,-20],[26,-20]],
  [[10,-85],[-10,-85],[-11,-63],[11,-63],[0,-83]],
  [[-12,-109],[12,-109],[0,-129],[7,-124],[-7,-124]]
];
const packs=[
  ['Trooper Trooper Bulwark','Trooper Specter Wasp','Engineer Trooper Trooper','Trooper Marksman Trooper'],
  ['Trooper Specter Trooper Wasp','Bulwark Trooper Engineer','Trooper Trooper Specter Marksman'],
  ['Trooper Trooper Wasp','Bulwark Trooper Specter','Marksman Trooper Trooper'],
  ['Trooper Trooper Bulwark','Trooper Specter Wasp','Trooper Trooper Marksman']
];
export function mirageBattle(blocks,emit=()=>{},seed=301){
  const map={branch:1,t:0,on:0,armour:[0,0,0],closed:[false,false,false],gate:[0,0,0],fog:[-20,-20,-20],
    door:0,post:[0,0],lowered:[false,false],pods:0,descent:0};
  const s={phase:1,map,firstContact:'station',stations:{A:true,B:true},status:'active',hp:100,locked:false,
    cores:labs.map(([id,,label,x,z],i)=>({...marker(id,x,z,label),i,hp:210,max:210,until:0})),
    step:0,plates:0,plateEnd:0,mic:[0,0],dial:0,turn:0,nextGate:[0,0,0],rise:[0,0],
    projectors:[[-8,-73],[0,-74],[8,-73],[1.7,-79]].map(([x,z],i)=>({...marker('lens'+i,x,z,'Máy chiếu',0,4.32),hp:60})),
    copies:[],clues:0,group:0,cleared:0};
  const nav=labPath(s),boss=gemini(),pressure=objectivePressure(),queue=[];
  const stage={state:s,nav,boss,duo:true,setup,signal,interact,trace,through,hit,onHit};
  const points=Object.fromEntries(approaches.map(o=>[o.id,{y:0,time:.38,...o}]));
  Object.assign(points,{
    dish:marker('dish',1.65,-43.55,'Xoay ăng-ten',.49),
    left:marker('left',13.08,-26.48,'Micro 01',0,1.42),
    right:marker('right',14.92,-21.52,'Micro 02',0,1.42),
    rally:marker('rally',0,-140,'Thang NEXUS'),link:marker('link',0,-74,'Kiểm định')
  });
  points.dish.label='Xoay ăng-ten';points.power.time=2;points.route.time=1;points.breaker.time=2.5;
  points.pair.time=1.35;points.card.time=2;points.pair.label='Cắm thẻ kiểm định';
  let g,kit,team,me;
  const active=()=>g.enemies.filter(e=>e.hp&&!e.twin);
  function setup(game,shared){
    g=game;kit=shared;team=g.party;me=g.me;
    Object.assign(g,{mirage:true,rail:true,points,enter,tick,use:interact,say:kit.say,unit,stop,arm,hit,locate,task:null});
    enter(1);
  }
  function signal(id){if(id==='shop-closed')enter(s.phase+1)}
  function unit(type,x,z,extra={}){
    const q=nav.nearest({x,z}),leader=kit.alive()[0]||me;
    const e=g.spawn(type,q.x,q.z,{born:g.time,yaw:towards(q,leader),order:leader,nextLaunch:2.62,...extra});
    if(type==='Marksman'&&!e.perch)e.speed=2.35;
    return e;
  }
  function deploy(specs){for(const args of specs)unit(...args)}
  function enter(n){
    s.phase=n;s.step=0;s.status='active';s.group=0;s.stopped=false;s.local=0;
    g.queue=g.phaseTime=0;g.cleaning=false;g.task=g.warning=g.near=null;queue.length=0;
    g.enemies.length=g.shots.length=g.smoke.length=boss.markers.length=0;
    pressure.reset(g.time+4.3);
    if(n>=2){map.on=map.on||.001;map.t=1}
    if(n===4)map.door=1;
    nav.refresh();
    const starts=[null,[-3.8,21],[0,-14.28],[0,-62.25],[0,-99.67]];
    const [x,z]=starts[n];
    team.forEach((p,i)=>{
      Object.assign(p,at(x+([0,-1.48,1.36,2.61][i]),z+(i===1||i===2?.8:0),0),
        {inv:2,air:0,vy:0,yaw:Math.PI,pitch:0,hold:0,action:null,target:null,saving:null,dest:null,path:[],vx:0,vz:0,mark:0});
    });
    if(n===1){
      deploy([['Trooper',-4,8],['Trooper',5,12],['Trooper',9,21],['Bulwark',-.61,5],['Specter',10,4],
        ['Marksman',8.45,9,{perch:true,y:3.65}],['Trooper',7,27],['Sentry',-4.44,10],['Trooper',11,14]]);
      g.say('SCOUT  /  Khoan. Đã có người dùng thẻ của chúng ta?',4);
    }
    if(n===2){
      deploy([['Trooper',-8,-18],['Trooper',9,-17],['Specter',-9,-22],['Engineer',10,-27],
        ['Marksman',3.6,-34],['Trooper',-20,-21],['Trooper',21,-27],['Wasp',2,-42],['Bulwark',-6,-31]]);
      g.say('MIRO  /  04 người, 05 lượt xác thực. Chọn một trong ba cầu.');
      s.selected=0;s.spoof=g.time+4;
    }
    if(n===3){
      deploy([['Trooper',-5,-65],['Trooper',6,-65],['Bulwark',-8,-75],['Wasp',8,-75],['Specter',-2,-84],['Marksman',11,-84],['Trooper',-9,-85],['Trooper',8,-81],['Trooper',11,-68]]);
      s.realIndex=Math.floor(g.rand()*4);
      s.copies=s.projectors.map((o,i)=>{
        const e={x:o.x,y:0,z:o.z,yaw:0,i,off:0,dir:1,real:i===s.realIndex};
        if(e.real){
          s.courier=unit('Engineer',o.x,o.z,{built:true,carrier:true,...courier,max:courier.hp,i,real:true,dir:1});
          return s.courier;
        }
        return e;
      });
      s.tracks=[];s.lastStep=0;s.found=0;
      g.say('BASTION  /  Chỉ người thật đẩy được rèm. Nhìn xuống chân!');
    }
    if(n===4){
      deploy([['Trooper',-6,-105],['Trooper',7,-106],['Bulwark',0,-109],['Trooper',-8,-115],['Trooper',9,-113],['Specter',1,-122],['Wasp',-3,-124],['Trooper',5,-127],['Marksman',11,-120]]);
      g.say('Dọn lính gác và đưa cả đội vào phòng. Bàn giữa sẽ khóa hai cổng.',4);
    }
    guide();
  }
  function stop(){
    s.stopped=true;queue.length=0;g.warning=null;g.task=null;g.noticeEnd=0;
  }
  function waves(){
    if(s.stopped)return;
    const n=s.phase,count=active().length;
    if(pressure.due(g.time,[0,7.25,7.65,6.8,7.65][n]*(g.rules?.interval||1),{busy:queue.length>0||count>=10})){
      const pool=gates[n-1],list=packs[n-1];
      let atSpawn,best=-Infinity;
      for(const [x,z] of pool){
        const spot=nav.nearest({x,z}),dist=Math.min(...kit.alive().map(p=>d(p,spot)));
        const rating=Math.min(18,dist)-Math.max(0,dist-25)*.65+(dist<5?-35:0)+g.rand()*5-
          (Math.abs(diff(towards(me,spot),me.yaw))<.9&&nav.sight(center(me),raised(spot,1))?8:0);
        if(rating>best){atSpawn=spot;best=rating}
      }
      const group=list[s.group++%list.length].split(' ');
      g.warning=atSpawn;g.emit('bay',{pos:atSpawn});
      scaled(g,group).forEach((type,i)=>queue.push({...atSpawn,type,due:g.time+1.41+i*.41}));
    }
    if(queue.length&&g.time>=queue[0].due&&count<11){
      const q=queue.shift();
      const pad=[0,.9,-.9,1.8,-1.8].map(a=>nav.nearest({x:q.x+a,z:q.z})).find(v=>active().every(e=>d(v,e)>.54)&&kit.alive().every(p=>d(v,p)>2));
      if(pad)unit(q.type,pad.x,pad.z,{cool:1.27});
      if(!queue.length)g.warning=null;
    }
  }
  function arm(i){
    const v=s.cores[i];if(!v.hp)return;
    v.until=i===2?Infinity:g.time+8;s.selected=i;
    g.emit('doors');g.say('Lõi '+v.id+' đã mở · Bắn vào mắt kính giữa trụ!',2.3);
  }
  function locate(e){
    if(!e?.hp)return;
    if(s.found<=g.time)s.clues++;
    s.found=g.time+4;e.visible=4;
  }
  function onHit(e,zone,n,who,pos){
    if(e.twin){boss.hit(g,e,zone,n,who,pos);return true}
    if(e.carrier)locate(e);
    return false;
  }
  function trace(a,b){
    let best=null;
    function test(o,h,r){
      const t=ball(a,b,raised(o,h),r);
      if(t<1&&t<(best?.t??1))best={t,object:o,target:o,zone:'body'};
    }
    if(s.phase===2){
      if(s.cores[1].hp)for(const o of [points.left,points.right])test(o,0,.455);
      for(const v of s.cores)if(v.hp)test(v,2.22,.88);
    }
    if(s.phase===3&&s.courier.hp){
      for(const o of s.projectors)if(o.hp)test(o,0,.61);
    }
    return best;
  }
  // Only physical geometry stops a round. Sample projections up to the real impact.
  function through(a,b){
    if(s.phase!==3||!s.courier.hp)return;
    for(const e of s.copies)if(!e.real&&e.off<=g.time){
      if([.4,1,1.55].some(h=>ball(a,b,raised(e,h),.36)<1)){
        e.off=g.time+2;g.emit('shatter',{pos:raised(e,1.25)});
      }
    }
  }
  function hit(h,n,who){
    const o=h.object;
    g.emit('impact',{who,pos:h.pos,zone:'body'});
    if(o===points.left||o===points.right){
      if(s.cores[1].until>g.time)return;
      s.mic[+(o===points.right)]=g.time+5;
      if(s.mic.every(t=>t>g.time))arm(1);
    }else if(s.cores.includes(o)){
      if(o.until<=g.time){s.selected=o.i;return}
      o.hp=Math.max(0,o.hp-n);
      if(!o.hp){
        g.emit('shatter',{pos:raised(o,2.22)});s.cleared++;
        s.selected=s.cores.findIndex(v=>v.hp);
        if(s.cleared===2){unit('Juggernaut',-7,-32);g.say('Juggernaut ở sảnh · Coi chừng lựu đạn tay trái!')}
        else if(s.cleared===3)stop();
        else g.say('Đã ngắt '+o.label+' · Cầu tắt về sảnh đã mở.');
        if(o.i===2)for(const e of active())if(e.type==='Wasp')e.visible=3;
      }
    }else if(s.projectors.includes(o)){
      o.hp=Math.max(0,o.hp-n);if(!o.hp)g.emit('shatter',{pos:o});
    }
  }
  function interact(id,p){
    if(!p?.hp||s.status!=='active')return false;
    if(id.startsWith('help')){
      const q=team[+id.slice(4)];if(!q||q.hp||d(p,q)>2.14||!nav.sight(center(q),center(p)))return false;
      kit.revive(q,.5);return true;
    }
    const o=points[id];if(!o||d(o,p)>2.16||!actions().includes(o)||g.time<(o.wait||0))return false;
    o.wait=g.time+.58;
    if(id==='power'){s.step=1;g.say('Bám sát xe nguồn trong vòng 3 m. Dùng bảng bên phải để đổi ghi.')}
    if(id==='route'){map.branch*=-1;g.say(map.branch<0?'Ray trái • Hành lang kỹ thuật':'Ray phải • Sảnh chính')}
    if(id==='breaker'){s.step=3;map.on=g.time;stop();g.say('Đã cấp điện · Tiếp viện bị cắt.')}
    if(id==='dish'){s.dial=(s.dial+1)%4;if(s.dial===3)arm(2)}
    if(id.startsWith('mist')){
      const i=+id.at(-1);map.fog[i]=g.time;o.wait=g.time+12;g.emit('mist',{pos:o});
    }
    if(id.startsWith('gate')){
      const i=+id.at(-1);
      if(!map.closed[i]&&[...team,...active()].some(q=>Math.abs(q.z+81)<.84&&Math.abs(q.x-lanes[i])<4.3)){
        g.say('Có người trong khung cửa · Chờ lối trống.',1);return false;
      }
      map.closed[i]=!map.closed[i];g.emit('doors');nav.refresh();
    }
    if(id==='key'){s.key=true;s.step=2;g.say('Mã 001 · Đưa thẻ tới cửa đôi cuối phòng.')}
    if(id==='card'){stop();s.step=3;g.say('Thẻ được quét trước lúc tàu tới. Đó là tên của bạn.')}
    if(id==='pair'){
      stop();g.arenaLocked=s.locked=true;nav.refresh();g.emit('doors');
      g.say('HELIOS  /  Một danh tính. Hai người sử dụng. Đã khóa hai cổng.');
    }
    if(id.startsWith('lift')){
      const i=+id.at(-1);
      if(map.lowered[i])s.rise[i]=g.time+.95;
      else {map.lowered[i]=true;g.emit('lift')}
    }
    g.emit('interact',{id,p});return true;
  }
  function actions(){
    if(s.phase===4&&g.engaged)return [points.lift0,points.lift1].filter((_,i)=>!s.rise[i]);
    if(s.stopped)return [];
    if(s.phase===1)return !s.step?[points.power]:s.step===2?[points.breaker]:map.t<.2?[points.route]:[];
    if(s.phase===2)return s.cores[2].hp&&s.dial!==3?[points.dish]:[];
    if(s.phase===3){
      const out=s.key?[points.card]:s.step===1?[points.key]:[];
      for(let i=0;i<3;i++)out.push(points['mist'+i],points['gate'+i]);
      return out;
    }
    return team.every(p=>p.z< -97.25&&p.z> -130.94)?[points.pair]:[];
  }
  function track(dt){
    if(s.step!==1)return;
    const [x,z,a]=cart(map.t,map.branch);s.vehicle=at(x,z,0);s.vehicle.yaw=a;
    if(!team.some(p=>p.hp&&d(p,s.vehicle)<3.01))return;
    const delta=dt*1.84/[44,32,20,32,7][Math.floor(map.t*5)],next=Math.min(1,map.t+delta);
    const [u,v]=cart(next,map.branch);
    if(Math.hypot(u-me.x,v-me.z)<1.39){s.blocked=true;return}
    s.blocked=false;map.t=next;
    for(const p of [...team.slice(1),...active()])if(Math.hypot(u-p.x,v-p.z)<1.54){
      const goal=[-1,1,2,-2].map(j=>at(u+Math.cos(a)*1.78*Math.sign(j),v-Math.sin(a)*1.78*Math.sign(j),0))
        .find(o=>nav.can(o.x,o.z));
      if(goal)Object.assign(p,goal);
    }
    if(map.t===1){s.step=2;g.say('Xe đã vào bệ. Đóng cầu dao cạnh cổng.')}
  }
  function laboratory(dt){
    if(s.plateEnd<g.time)s.plates=0;
    if(s.cores[0].until<=g.time&&s.plates<3&&s.cores[0].hp){
      if(team.some(p=>p.hp&&Math.abs(p.z+24)<1.72&&Math.abs(p.x+12.68+1.334*s.plates)<.55&&p.y<.29)){
        if(!s.plates)s.plateEnd=g.time+6;
        if(++s.plates===3)arm(0);
        g.emit('step');
      }
    }
    s.cores.forEach((o,i)=>{
      const exposed=!o.hp||o.until>g.time;
      map.armour[i]=slide(map.armour[i],exposed,dt*1.58);
      if(i===0&&!exposed&&s.plates===3)s.plates=0;
    });
    if(g.time>=s.spoof){
      s.spoof=g.time+10;
      if(s.cores[0].hp)g.emit('echo-steps',{pos:raised(me,0)});
      if(s.cores[1].hp&&!s.stopped){g.emit('static');g.say('LOA HELIOS  /  “Trái!”',1.54)}
    }
  }
  function hunt(dt){
    const e=s.courier;
    if(!e.hp){
      if(!s.step){
        s.step=1;const spot=nav.nearest(e);
        points.key=marker('key',spot.x,spot.z,'Nhặt thẻ 001',.58);
        s.fell=g.time;g.emit('shatter',{pos:raised(e,.7)});g.say('Hộp thật đã rơi · Nhặt thẻ màu vàng!');
      }
      return;
    }
    for(const q of s.copies){
      let lane=clamp(Math.round(q.x/8)+1,0,2);
      if(!q.real&&(!s.projectors[q.i].hp||g.time-map.fog[lane]<4)){
        if(q.off<=g.time)g.emit('shatter',{pos:raised(q,1.08)});
        q.off=Math.max(q.off,g.time+.19);
      }
      if(q.real){
        q.age+=dt;q.visible-=dt;q.hit-=dt;q.flash-=dt;
        const sensor=Math.abs(q.z+71.3)<.71&&Math.abs(q.x-lanes[lane])<2.1;
        if(g.time-map.fog[lane]<4||sensor&&team.some(p=>p.hp&&nav.sight(raised(p,1.47),raised(q,.08))))locate(q);
        if(q.flash>0)continue;
      }
      if(!q.destRun||d(q,q.destRun)<.75||q.dir<0&&map.closed[lane]&&q.z< -79.6){
        if(q.dir<0&&q.z< -82&&!q.crossing){
          q.crossing=true;q.destRun=at(lanes[(lane+1)%3],-84.41,0);
        }else{
          q.crossing=false;q.dir*=-1;
          const targetLane=q.dir===1?lane:(lane+(q.z> -67?1:0))%3;
          q.destRun=at(lanes[targetLane]+.46,q.dir<0?-84.41:-64.8,0);
        }
        q.dest=null;
      }
      q.yaw=towards(q,q.destRun);nav.steer(q,q.destRun,3.14,dt,.26);
      if(q.real&&g.time>s.lastStep){
        s.lastStep=g.time+.26;s.tracks.push({x:q.x,z:q.z,yaw:q.yaw,at:g.time});
        if(s.tracks.length>14)s.tracks.shift();
      }
    }
  }
  function guide(){
    const goals=[],foes=active(),station=s.phase===1;
    let title='',hint='',task,add=(id,x,z,text)=>marker(id,x,z,text);
    if(station){
      if(!s.step){
        task=points.power;title='Lấy nguồn điện toa 01';hint='Đến khe hở trên vách kính · Giữ F 2 giây.';
      }else if(s.step===1){
        title='Hộ tống xe nguồn · '+Math.floor(map.t*100)+'%';
        hint=s.blocked?'Đang chắn xe. Di chuyển sang một bên.':map.t<.2?'Đổi ghi ở bảng bên phải hoặc đi cạnh xe.':'Đi cạnh xe trong vòng 3 m để xe chạy.';
        task={...s.vehicle,id:'cart',label:'Xe nguồn'};
        if(map.t<.2)goals.push(points.route);
      }else{task=points.breaker;title='Đóng cầu dao chính';hint='Giữ F 2,5 giây tại trạm cạnh cổng.'}
    }
    if(s.phase===2&&!s.stopped){
      const list=s.cores.filter(v=>v.hp).sort((a,b)=>d(a,me)-d(b,me));
      if(list[0]&&d(list[0],me)<14.5)s.selected=list[0].i;
      const c=s.cores[s.selected];title='Phá máy chủ mô phỏng '+s.cleared+'/3';
      if(c.until>g.time){
        task=c;hint='Bắn vào lõi '+c.id+' • '+(c.i===2?'Đã hạ khiên':Math.ceil(c.until-g.time)+' giây');
      }else if(!c.i){
        task=add('plate',-12.68-1.334*s.plates,-24,'Ô '+(s.plates+1));hint='A · Đi qua 3 ô theo thứ tự trong 6 giây.';
      }else if(c.i===1){
        task=s.mic[0]>g.time?points.right:points.left;
        hint='B · Bắn hai đĩa dưới micro trong 5 giây.';
        if(!s.mic.some(t=>t>g.time))goals.push(points.right);
      }else{task=points.dish;hint='C · Xoay ăng-ten đến khi tia chạm gương.'}
      if(d(c,me)>12)for(const v of list)if(v!==c)goals.push(v);
    }
    if(s.phase===3&&!s.stopped){
      if(!s.step){
        const found=s.found>g.time;
        title=found?'Hạ Engineer viền vàng':'Tìm Engineer mang thẻ';
        hint=found?'Bám theo dấu chân · F để chặn lối chạy.':'Xả sương hoặc nhìn ô sáng và rèm chuyển động.';
        task=found?{...s.courier,id:'hostile',label:'Người mang thẻ'}:points['mist'+clamp(Math.round(me.x/8)+1,0,2)];
      }else{task=s.key?points.card:points.key;title=task.label;hint=s.key?'Giữ F 2 giây tại đầu đọc cạnh cửa đôi.':'Nhặt hộp có viền vàng.'}
    }
    if(s.phase===4){
      if(s.done){
        task=points.rally;title='Tập hợp ở thang NEXUS';hint='Cứu người bị hạ và đưa cả đội lên thang.';
      }else if(g.engaged){
        title=boss.down?'Hạ '+boss.twins.find(alive)?.type+' trong 10 giây':'Hạ cặp Gemini';
        hint=boss.down?'Tập trung bắn boss còn sống trước khi hồi sinh.':boss.twins[1].healing?'Dùng trụ chắn tia hồi máu của Beta.':'Dụ Alpha đâm vào trụ · Né tia ngắm xanh.';
      }else{
        title='Kích hoạt bàn kiểm định';hint='Giữ F ở tâm sân để chặn viện binh.';task=points.pair;
      }
    }
    g.cleaning=s.stopped&&!s.done&&!g.engaged&&foes.length>0;
    if(g.cleaning){
      task=null;title='Dọn lính còn lại · '+foes.length;hint='Đã cắt tiếp viện. Theo dấu đỏ để tìm lính.';
      for(const e of foes){e.visible=.51;goals.push({...e,id:'hostile',label:e.type})}
    }
    if(s.status==='intermission'){
      title='Đã hoàn thành mục tiêu';hint='Tiếp tế sau '+Math.ceil(g.queue)+' giây';task=null;goals.length=0;
    }
    if(task)goals.unshift(task);
    const helps=team.filter(p=>!p.hp).map(p=>marker('help'+p.id,p.x,p.z,'Cứu '+p.hero,g.campaign?2:2.2,p.y));
    goals.push(...helps);
    g.task=task;g.objective=title;g.detail=hint;g.goals=goals;
    g.near=me.hp?[...helps,...actions()].find(o=>d(o,me)<2.05&&Math.abs(me.y-o.y)<1.12&&
      !(o.wait>g.time)&&(o.id!=='power'||Math.abs(me.z-17)<1.29)&&
      (o.id.startsWith('help')?nav.sight(center(me),raised(o,1)):nav.line(raised(me,1.6),raised(o,1.6))>.95))||null:null;
  }
  function next(){
    s.status='intermission';g.queue=5;g.emit('clear',{phase:s.phase});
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
  function arena(dt){
    for(let i=0;i<2;i++){
      const [x,z]=cols[i+2];
      if(s.rise[i]&&g.time>=s.rise[i]&&![...team,...boss.twins].some(e=>Math.hypot(x-e.x,z-e.z)<1.92)){
        map.lowered[i]=false;s.rise[i]=0;g.emit('lift');
      }
      map.post[i]=slide(map.post[i],map.lowered[i],dt*1.23);
    }
    if(g.engaged){map.pods=slide(map.pods,1,dt*1.3);boss.tick(g,dt)}
    else if(s.done){
      for(const e of boss.twins)e.age+=dt;
      if(team.every(p=>p.hp&&p.z< -136.36&&Math.abs(p.x)<4.6)){
        g.mode='ending';g.film=0;g.shots.length=g.smoke.length=0;g.emit('cinema');
      }
    }
  }
  function tick(dt,input={}){
    if(g.mode==='ending'){
      const a=g.film;g.film+=dt;
      for(const [t,type] of [[4.78,'knock'],[8.8,'doors'],[10.75,'knock'],[12.42,'lift']])if(a<t&&g.film>=t)g.emit(type);
      if(g.film>=17){g.mode='won';g.emit('won')}
      return;
    }
    if(g.mode!=='live'||dt<=0)return;
    g.time+=dt;g.phaseTime+=dt;s.local+=dt;
    const prev=team.map(p=>[p.x,p.z]);
    for(const p of team){p.inv=Math.max(0,p.inv-dt);p.mark=Math.max(0,p.mark-dt)}
    for(const l of [g.enemies,g.smoke])for(let i=l.length-1;i>=0;i--){
      const o=l[i];if(l===g.smoke?(o.life-=dt)<=0:!o.twin&&!o.hp&&g.time-o.dead>3.4)l.splice(i,1);
    }
    guide();kit.controls(dt,input);kit.projectiles(dt);
    if(s.status==='active'){
      if(s.phase===1)track(dt);
      if(s.phase===2)laboratory(dt);
      if(s.phase===3){
        map.gate.forEach((v,i)=>map.gate[i]=slide(v,map.closed[i],dt*1.38));
        hunt(dt);
      }
      if(s.phase===4)arena(dt);
      nav.refresh();
      if(g.mode!=='live')return;
      labTeam(g,dt,kit.revive);
      for(const e of g.enemies){
        if(!e.hp||e.twin||e.carrier)continue;
        if(e.type==='Juggernaut'){juggernaut(g,e,dt);continue}
        if(e.order&&!e.order.hp)e.order=kit.alive()[0];
        if(e.perch&&g.cleaning&&e.age>8&&!team.some(p=>p.hp&&canSee(g,e,p))){
          e.perch=false;e.y=0;e.speed=2.3;
        }
        enemyAI(g,e,dt);
        if(g.mode!=='live')return;
      }
      impacts(g,dt);if(g.mode!=='live')return;
      waves();
      if(s.stopped&&!s.done&&!g.engaged&&!active().length&&!boss.markers.length){
        if(s.phase===4)boss.start(g);else next();
      }
    }else if((g.queue-=dt)<=0)shop();
    for(const p of team){const [x,z]=prev[p.id];p.vx=(p.x-x)/dt;p.vz=(p.z-z)/dt}
    guide();
  }
  return battle(emit,seed,stage);
}
