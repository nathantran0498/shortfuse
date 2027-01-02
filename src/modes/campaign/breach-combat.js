// ECHO combat simulation. The session controller owns persistence and payouts.
import {cap,kill,shotEffect} from './echo-supplies.js';
import {demolitionFor} from './scenario-ammo.js';
import {cast,comm,traps} from './echo-kit.js';
import {createBreach,breachTiming as times} from './echo-breach.js';
import {createEnemy,enemyAI,squadAI,canSee,center} from './breach-ai.js';
import {encounters} from './breach-waves.js';
import {sentinel} from './breach-sentinel.js';
import {at,aim,ball,d,raised,lerp,navigation,clamp,diff,towards} from './breach-path.js';
import {level,devices,yard,overhead} from '../../maps/breach-layout.js';
import {guns,damageAt,applyDamage} from '../../weapons/loadout.js';

export const supply=[
  ['med','Túi cứu thương',300,'+55 HP  ·  phím 5'],['frag','Lựu đạn',400,'Nổ trong 3,5 m  ·  phím 4'],
  ['vest','Giáp nặng',450,'Bổ sung tới 50 giáp'],['barrel','Nòng gia cường',850,'+20% sát thương súng'],
  ['acr','Remington ACR',1100,'30 viên  ·  11 phát/s'],['mp5','MP5',550,'30 viên  ·  13 phát/s'],
  ['m700','M700',900,'5 viên  ·  ngắm xa'],['ak','AK-47',0,'25 viên  ·  9,25 phát/s']
];
const phasePay=850;
const wait={m1a:2.5,p228:1.95,deagle:1.95,bm93r:1.95,ak:2.5,acr:2.5,m700:2.75,mp5:2.4,usp:1.95};
const gate=at(-2.6,49),side=at(9.7,49),warehouse=at(5,44),west=at(-8,-11.8),east=at(8,-11.8);
const pointTime={post:times.gate,truck:.22,A:times.relay,B:times.relay,link:1.6,shutter:.3,lift:.45,tunnel:1.1};
export const areas=['Qua cổng','Cắt liên lạc','Phòng máy trống','Sentinel'];
export function battle(emitEvent=()=>{},seed=77,stage=null){
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const nav=stage?.nav??navigation(),boss=stage?.boss??sentinel(),shots=[],smoke=[],party=[],enemies=[];
  const points=Object.fromEntries(devices.map(([id,label,x,z])=>[id,{...at(x,z),label,id,time:pointTime[id]}]));
  Object.assign(points,{gate:{...gate,id:'gate',label:'Qua cổng'},side:{...side,id:'side',label:'Cửa phụ'},
    reader:{...at(6.6,39.5),id:'reader',time:1.4,label:'Quét thẻ'},
    warehouse:{...warehouse,id:'warehouse',label:'Tập hợp'},control:{...at(0,1),id:'control',label:'CONTROL'},
    east:{...east,id:'east',label:'Cửa đông'},west:{...west,id:'west',label:'Cửa tây'},
    exit:{...at(0,-34),id:'exit',label:'Rời thang'}});
  for(const [id,hero] of ['Myth','Scout','Bastion','Miro'].entries()){
    const hp=id?135:120;
    party.push({...at([1.6,-3.6,-2.55,-1.5][id],id?76:77),hero,id,hp,max:hp,money:0,armor:35,eye:1.55,mark:0,damage:0,
      kills:0,yaw:Math.PI,load:0,think:0,cool:0,ammo:25,utility:3+id*2,hold:0,vx:0,vz:0,inv:0});
  }
  const me=party[0];Object.assign(me,{pitch:0,eye:1.64,money:850,barrel:0,med:1,frag:1,ultimate:3,boost:false,
    cd:{Q:0,C:0,E:0},haste:0,air:0,vy:0,gun:'ak',slot:1,mags:[0,25,12],flash:0,hurt:0,freeze:0});
  const mission=stage??createBreach(event);
  const g={party,me,enemies,boss,smoke,shots,nav,rand,points,mission,serial:3,time:0,age:0,mode:'live',
    s:mission.state,drive:false,side:false,boarding:false,lift:0,liftTime:0,engaged:false,queue:0,phaseTime:0,
    backup:false,clean:false,goals:[],notice:'',noticeEnd:0,emit,spawn,damage,harm,throwable,tick,use,skill,fire,swap,reload,leaveShop,buy,trace,available,brief};
  g.bullet=(e,zone,n,p,pos)=>g.campaign?shotEffect(g,e,p,zone,n,pos):e===boss?e.hurt(g,zone,n,p):harm(e,zone,n,p,pos);
  const waves=stage?null:encounters(g,say);
  const alive=()=>party.filter(p=>p.hp);
  function emit(type,info={}){emitEvent({type,...info})}
  function say(text,duration=3.25){text=comm(g,text);g.notice=text;g.noticeEnd=g.time+duration;emit('radio',{text})}
  function spawn(type,x,z,extra={}){
    const e=createEnemy(g,type,x,z,extra);enemies.push(e);emit('spawn',{e});return e;
  }
  function update(){g.s=mission.state}
  function contact(){
    if(stage)return;
    if(g.s.phase<3&&!g.assault&&!g.s.firstContact)mission.signal('confirmed','patrol');
  }
  function event(ev){
    update();emit(ev.type,ev);
    switch(ev.type){
      case 'contact':say('BÁO ĐỘNG  /  '+(ev.radio?'Cắt trạm B để ngăn tiếp viện.':'Địch đã phát hiện đội.'));break;
      case 'reinforcements':if(g.s.phase===2)waves.backup();break;
      case 'relay-off':
        if(g.s.stations.A||g.s.stations.B)waves.relayGuard(ev.id);
        say(ev.id==='A'?'A đã tắt. Camera và đánh dấu từ xa đã ngừng.':'Đã cắt B. Xe tiếp viện không thể vào sân.');break;
      case 'internal-security':waves.connected();say('Giữ vòng xanh 45 giây. Bảng bên phải đổi phía chắn.');break;
      case 'replay':say('HELIOS  /  '+({camera:'Camera cổng · Đã nhận diện',patrol:'Tuần tra · Đã nhận diện',wasp:'Wasp · Đã đánh dấu'}[ev.source]||'Không nhận diện được mục tiêu'));waves.ops(['Bulwark','Trooper','Trooper']);break;
      case 'manifest':say('Phát hiện máy chủ trên đoàn tàu tới TRANSIT.');waves.ops(['Engineer','Wasp','Trooper']);break;
      case 'objective-complete':
        g.queue=5;g.cleaning=local().length>0;g.noticeEnd=0;me.action=null;
        if(g.assault){g.assault.warn=false;g.assault.door=null;g.assault.pending.length=0}
        break;
      case 'enter':enter();break;
      case 'mobile':say('Wasp xuất kích. Tránh vòng đỏ hoặc nấp dưới mái hai bên.');waves.escort(1);break;
      case 'pivot':waves.escort(2);say('Specter áp sát hai sườn! Canh khe tản nhiệt sau xe.');break;
      case 'sentinel-defeated':g.arenaLocked=false;waves.defeated();say('Sentinel đã bị hạ. Nhập mã ở TRANSIT để chặn tiếp viện!');if(!g.campaign)me.money+=600;break;
      case 'transit':g.mode='ending';g.film=0;g.noticeEnd=0;break;
    }
  }
  function local(){
    // Unseen units from earlier zones are retired at the airlock. Everyone
    // actually deployed in the current fight must be cleared, even in cover.
    return enemies.filter(e=>e.hp&&!e.retire);
  }
  function enter(){
    g.phaseTime=0;g.cleaning=false;g.assault=null;
    for(const p of party){p.path=[];p.target=null;p.dest=null;p.action=null;p.hold=0}
    if(g.s.phase===2){
      waves.relayPatrol();
      if(g.s.backup)waves.backup();
      say('SCOUT  /  A là mắt. B gọi quân. Cắt bên nào trước đây?');
    }
    if(g.s.phase===3){
      waves.controlRoom();
      say('ENGINEER  /  Hạ kỹ sư trước khi hắn dựng ụ súng.');
    }
    if(g.s.phase===4)say('Tập hợp tại thang hàng. Giữ F để gọi đội và đi xuống.');
  }
  function available(k,cost){
    if(cost>me.money)return false;
    if(guns[k])return k!==me.gun;
    return k==='med'?me.med<3:k==='frag'?me.frag<1:k==='vest'?me.armor<50:me.barrel<3;
  }
  function buy(id){
    const item=supply.find(o=>o[0]===id);
    if(g.mode!=='shop'||!item||!available(id,item[2]))return false;
    me.money-=item[2];
    if(guns[id]){me.gun=id;me.mags[1]=guns[id].capacity;swap(1,true)}
    else if(id==='vest')me.armor=50;
    else me[id]++;
    return true;
  }
  function leaveShop(arrival=false){
    if(g.mode!=='shop')return;
    // The heavier waves wear down the AI squad. Let each bot spend its own
    // phase stipend on one kit and one vest at most before the next encounter.
    const price=id=>supply.find(item=>item[0]===id)[2];
    if(!g.campaign)for(const p of party.slice(1)){
      if(!p.hp)continue;
      if(p.hp<=p.max-55&&p.money>=price('med')){p.hp+=55;p.money-=price('med')}
      if(p.armor<25&&p.money>=price('vest')){p.armor=50;p.money-=price('vest')}
    }
    if(g.campaign){
      for(const p of party)p.refresh();
      swap(1,true);
    }
    g.mode='live';me.inv=1;me.action=null;if(!arrival)mission.signal('shop-closed');update();if(!stage)structure(0);
  }
  function revive(p,hp){
    p.hp=g.campaign?Math.ceil(p.max/2):Math.round(p.max*hp);p.inv=g.campaign?2.5:3;p.target=null;p.action=null;p.hold=0;p.mark=0;p.load=0;
    if(g.campaign&&g.s.status==='active'){
      const helper=party.find(o=>o.saving===p)||me;
      if(helper!==p)helper.saves++;
    }
    emit('revive',{p});
  }
  function damage(p,n,src){
    if(!p.hp||p.inv>0||g.mode!=='live'||g.s.status==='intermission'&&!g.cleaning)return;
    if(g.time<p.weakUntil)n*=1.35;
    if(p.plating)n*=.88;
    if(g.rules&&!src?.copy)n*=g.nexus&&src===boss?g.rules.hiveDamage:g.rules.damage;
    if(p.shieldHP&&g.time<p.shieldUntil){const guard=Math.min(n,p.shieldHP);n-=guard;p.shieldHP-=guard;if(n<=0)return}
    if(g.campaign)applyDamage(p,n);
    else{
      const absorbed=Math.min(p.armor,n*.68);
      p.armor-=absorbed;p.hp=Math.max(0,p.hp-n+absorbed);
    }
    p.hurt=1.85;
    if(p.failsafe&&p.hp>0&&p.hp<p.max*.25&&!(p.nextShield>g.time)){
      p.nextShield=g.time+45;p.armor=50;p.armorTier='heavy';emit('scan',{pos:center(p)});
    }
    emit('hurt',{p,src});
    if(!p.hp){
      if(stage&&p===me){p.y=nav.floor(p.x,p.z,p.up?4:0);p.air=p.vy=0}
      p.armed=false;p.recovery=0;p.down=g.time;p.action=null;p.hold=0;p.load=0;p.reviver=null;
      emit('down',{p});
      if(!alive().length){mission.signal('squad-wiped');update();g.mode='failed';emit('failed')}
    }
  }
  function harm(e,zone,amount,who,pos){
    if(!e.hp)return;
    if(who.empRounds&&['Wasp','Sentry','Juggernaut'].includes(e.type))amount*=1.35;
    if(g.time<e.weakUntil)amount*=1.5;
    if(stage?.onHit?.(e,zone,amount,who,pos))return;
    if(e.shield>0&&zone!=='legs'&&Math.abs(diff(towards(e,who),e.yaw))<1.08){
      e.shield=Math.max(0,e.shield-amount*(who.piercing?.7:1));emit('impact',{pos,zone:'shield',who});
      if(!who.piercing)return;
      amount*=.3;
    }
    const n=Math.min(amount*(stage?.multiplier?.(e,zone,who)??1),e.hp);e.hp-=n;who.damage+=n;
    e.visible=1.1;e.hit=.19;e.alert=6;e.last=at(who.x,who.z);
    emit('impact',{pos,zone,who,e});
    if(!e.hp){
      e.dead=g.time;who.kills++;
      if(e.captain){
        points.badge={...at(e.x,e.z),id:'badge',label:'Lấy thẻ chỉ huy',time:.65};
        mission.signal('captain-down');update();
        say('MIRO  /  Lấy thẻ và quét ở cửa ra sân để chặn tiếp viện!');
      }
      if(who.feedback&&who.hp&&['Wasp','Sentry','Replica'].includes(e.type))who.hp=Math.min(who.max,who.hp+15);
      if(g.campaign)kill(g,who,e);
      else if(who===me){me.money+=80;if(me.hero==='Myth')me.cd.E=0;me.ultimate=Math.min(me.ultMax||7,me.ultimate+1)}
      emit('kill',{e,who,zone});
    }else if(g.s.phase===1)contact();
  }
  function trace(a,b){
    let t=nav.line(a,b),result={t};
    const latch=stage?.trace(a,b);
    if(latch&&latch.t<t){t=latch.t;result=latch}
    if(g.engaged&&boss.hp){const h=boss.trace(a,b);if(h&&h.t<t){result=h;t=h.t}}
    for(const e of enemies){
      if(!e.hp)continue;
      const parts=e.type==='Wasp'?[[0,.56,'body']]:e.type==='Sentry'?[[.52,.53,'body']]:
        [[e.eye+.18,.234,'head'],[1.20,.365,'body'],[.86,.302,'body'],[.46,.29,'legs'],[.19,.23,'legs']];
      for(const [y,r,zone] of parts){
        const time=ball(a,b,raised(e,y),r);
        if(time<t){t=time;result={target:e,zone,t}}
      }
    }
    result.pos=lerp(a,b,t);return result;
  }
  function swap(slot,force=false){
    if(me.armed)me.armed=false;
    if(!force&&(g.mode!=='live'||!me.hp||me.action||me.freeze>0||slot===me.slot))return;
    me.slot=slot;me.load=0;me.melee=null;me.cool=slot===3?.46:slot===1&&me.gun==='m700'?.73:.64;emit('equip',{slot,id:slot===1?me.gun:me.sidearm||'usp'});
  }
  function weapon(){return guns[me.slot===1?me.gun:me.sidearm||'usp']}
  function reload(){
    if(me.armed){me.armed=false;return}
    const w=weapon();
    if(g.mode!=='live'||!me.hp||me.freeze||me.load||me.action||me.slot===3||me.mags[me.slot]>=cap(me))return;
    me.load=wait[w.id]*(g.time<me.fastLoad?.65:1)*(g.time<me.hasteFire?.75:1);me.fastLoad=0;emit('reload',{who:me});
  }
  function strike(heavy){
    const from=raised(me,me.eye),to=aim(from,me.yaw,me.pitch,heavy?2.13:1.92);
    const h=trace(from,to),e=h.target;
    stage?.through?.(from,h.pos);
    if(h.object)stage.hit(h,heavy?75:50,me);
    else if(h.zone==='latch')stage.unlock(h.pos);
    else if(e===boss)boss.hurt(g,h.zone,heavy?75:50,me);
    else if(e){
      const back=Math.abs(diff(towards(e,me),e.yaw))>Math.PI/2;
      harm(e,'body',(heavy?back?150:75:back?75:50)*(me.card62?1.5:1)*(1+.2*(me.upgrades?.damage||0)),me,h.pos);
      if(!e.hp&&me.card62)me.hp=Math.min(me.max,me.hp+5);
    }
    emit('swing',{from,to:h.pos});
  }
  function fire(press=true,heavy=false,ads=false){
    if(g.mode!=='live'||me.cool>.001||!me.hp||me.load||me.action||g.liftTime||me.freeze)return;
    if(me.slot===3){
      me.melee={heavy,wait:heavy?.30:.14};me.cool=heavy?.94:.55;emit('slash',{heavy});return;
    }
    const w=weapon();
    if(w.mode!=='auto'&&!press)return;
    if(!me.mags[me.slot]){reload();return}
    if(me.slot!==2||!me.card64)me.mags[me.slot]--;
    me.cool=w.delay/(me.boost?1.35:1)/(1+.1*(me.upgrades?.rapid||0))/(me.hasteFire>g.time?1.12:1);
    const spread=ads?.00085:w.id==='m700'?.019:Math.hypot(me.vx,me.vz)>2?.009:.002;
    const a=raised(me,me.eye),b=aim(a,me.yaw+spread*(rand()-.5),me.pitch+spread*(rand()-.5),95);
    const h=trace(a,b),e=h.target;
    stage?.through?.(a,h.pos);
    if(e){
      const n=damageAt(w,d(a,h.pos))[h.zone]??w.damage.body,amount=n*(1+(me.upgrades?.damage??me.barrel)*.2)*(me.slot===2&&me.card64?.6:1);
      if(h.object)stage.hit(h,amount,me);
      else if(h.zone==='latch'){stage.unlock(h.pos)}
      else if(g.campaign){
        shotEffect(g,e,me,h.zone,n*(me.slot===2&&me.card64?.6:1),h.pos);
        if(e===boss)emit('impact',{pos:h.pos,zone:h.zone,who:me,e});
      }
      else if(e===boss){boss.hurt(g,h.zone,amount,me);emit('impact',{pos:h.pos,zone:h.zone,who:me,e})}
      else harm(e,h.zone,amount,me,h.pos);
    }
    if(w.id!=='usp')for(const u of enemies)if(u.hp&&d(u,me)<36){u.alert=6;u.last=at(me.x,me.z);if(canSee(g,u,me))contact()}
    emit('shot',{who:me,from:a,to:h.pos,hit:!!e,id:w.id});
  }
  function throwable(p,kind,target){
    const o=raised(p,p.eye-.06),to=target?center(target):aim(o,p.yaw,p.pitch,23);
    const flight=target?Math.max(.42,d(o,to)/21):1;
    shots.push({...o,kind,p,vx:(to.x-o.x)/flight,vz:(to.z-o.z)/flight,vy:(to.y-o.y)/flight+(target?6.5*flight:3.5),life:0,wait:0});
    if(g.campaign&&kind==='grenade'){
      const q=shots.at(-1);
      Object.assign(q,{spec:demolitionFor(p),yaw:p.yaw,flying:true,angle:0,flightTime:0,velocity:{x:q.vx,y:q.vy,z:q.vz}});
    }
  }
  function burst(q){
    const flash=q.kind==='flash',spec=demolitionFor(q.p);
    emit('blast',{pos:q,r:flash?6:spec.radius,flash});
    if(flash&&d(q,me)<9&&Math.abs(diff(towards(me,q),me.yaw))<1.06&&nav.sight(raised(me,me.eye),q))me.flash=.69;
    for(const e of enemies){
      if(!e.hp||d(q,e)>(flash?8:spec.radius)||!nav.sight(q,center(e)))continue;
      if(flash){if(e.twin)continue;e.flash=3.65;e.wind=0}
      else harm(e,'legs',g.campaign?spec.damage:155,q.p,center(e));
    }
    if(!stage?.duo&&g.engaged&&boss.hp&&d(q,boss)<(g.campaign?spec.radius:6.4)&&!flash)boss.hurt(g,'Hull',g.campaign?spec.damage:360,q.p);
  }
  function projectiles(dt){
    if(g.campaign)traps(g);
    for(let i=shots.length-1;i>=0;i--){
      const q=shots[i];q.life+=dt;
      if(q.spec){q.angle=q.life*8;q.flightTime=q.life;q.velocity.y=q.vy;q.fuse=q.wait}
      if(q.wait>0){q.wait-=dt;if(q.wait>0)continue}
      else{
        q.vy-=13*dt;
        const end=at(q.x+q.vx*dt,q.z+q.vz*dt,q.y+q.vy*dt);
        if(boss.intercept(g,q)){shots.splice(i,1);continue}
        const h=nav.line(q,end,.06);
        const floor=(stage?nav.floor(end.x,end.z,q.y):level(end.x,end.z,g.lift))+.11;
        if(h<1||end.y<floor||q.life>2.5){
          Object.assign(q,lerp(q,end,Math.max(0,h-.1)));q.y=Math.max(q.y,floor);
          if(g.campaign&&q.kind==='grenade'&&q.y>floor+.02&&q.life<2.5){
            q.vx=q.vz=0;q.vy=Math.min(q.vy,0);q.y=Math.max(floor,q.y+q.vy*dt);
            if(q.y>floor)continue;
          }
          q.wait=q.kind==='flash'?.08:g.campaign?demolitionFor(q.p).fuse:.78;
          if(q.spec){q.flying=false;q.fuse=q.wait;q.y=floor-.04}
          if(!q.wait){burst(q);shots.splice(i,1);continue}
        }else Object.assign(q,end);
        if(q.kind!=='flash'||q.life<.8)continue;
      }
      burst(q);shots.splice(i,1);
    }
  }
  function skill(k){
    if(g.mode!=='live'||!me.hp||me.action||me.freeze||g.liftTime||me.cd[k]>0)return;
    if(g.campaign&&k==='4'){
      if(!me.frag)return;
      me.load=0;me.melee=null;me.armed=!me.armed;
      emit('skill',{key:k});return;
    }
    if(g.campaign)me.armed=false;
    if(g.campaign&&'QCEX'.includes(k)){cast(g,me,k);return}
    if(k==='Q'){me.haste=6;me.cd.Q=20}
    else if(k==='E'){if(me.air>.01)return;me.vy=9.8;me.cd.E=16}
    else if(k==='C'){throwable(me,'flash');me.cd.C=18}
    else if(k==='X'){if(me.ultimate<7||me.boost)return;me.ultimate=0;me.boost=true}
    else if(k==='4'){if(!me.frag)return;me.frag--;throwable(me,'grenade')}
    else if(k==='5'){if(!me.med||me.hp>=me.max)return;me.med--;me.hp=Math.min(me.max,me.hp+(g.campaign?60:55))}
    else return;
    me.freeze=.36;emit('skill',{key:k});
  }
  function use(id,p){
    if(stage){stage.interact(id,p);return}
    if(id==='truck'){g.drive=true;mission.signal('gate','truck');say('Theo sát đuôi xe để tránh đèn quét.')}
    if(id==='post'){g.side=true;mission.signal('gate','override');say('Đã mở cửa phụ cạnh chòi gác.')}
    if(id==='badge'||id==='reader')mission.signal(id);
    if(id==='A'||id==='B')mission.signal('relay',id);
    if(id==='link')mission.signal('connect');
    if(id==='shutter')mission.signal('close',g.s.shutter==='west'?'east':'west');
    if(id==='lift'){g.boarding=true;say('Đang tập hợp tổ đội trên thang nâng.')}
    if(id==='tunnel'){g.exit=true;say('Đang xác nhận mã. Chờ đồng đội tới cửa hầm.')}
    if(id.startsWith('help'))revive(party[+id.at(-1)],.5);
    update();emit('interact',{id,p});
  }
  function structure(dt){
    const s=g.s;
    if(g.drive)nav.truck[1]=Math.max(45,nav.truck[1]-dt*2.7);
    const wanted={main:s.phase===1&&!g.assault&&g.drive,side:s.phase===1&&!g.assault&&g.side,
      control:s.phase===3,
      west:s.shutter!=='west',east:s.shutter!=='east',front:s.phase===4&&!g.liftTime&&g.lift===0,
      rear:g.lift===yard&&!g.liftTime&&!g.arenaLocked,tunnel:g.film>8};
    g.security=clamp((g.security||0)+(s.phase===1?-dt:dt),0,1);
    const security=g.security<.37?[[0,38,11,.44,5.8,'gate',0]]:[];
    // Close collision immediately behind the squad as the airlock seals.
    if(g.assault)security.push([0,52,28,.44,5.8,'gate',0]);
    // The rear shutter blocks movement and shots immediately, including jumps.
    if(g.arenaLocked){
      nav.gates.rear=0;
      security.push([0,-30,11,.55,20,'gate',yard],[0,-74,11,.55,20,'gate',yard]);
    }
    nav.update(wanted,dt,[...party,...enemies],boss,security);
    for(const p of alive()){
      if(g.drive&&Math.abs(p.x+2.6)<1.83&&Math.abs(p.z-nav.truck[1])<4.08)p.z=nav.truck[1]-4.09;
      if(g.engaged&&!nav.can(p.x,p.z,.30)&&d(p,boss)<6){
        const pos=Array.from({length:16},(_,i)=>aim(p,i*.393,0,.65)).find(q=>nav.can(q.x,q.z,.34));
        if(pos){p.x=pos.x;p.z=pos.z}
      }
    }
  }
  function guide(){
    const {phase,route,connected,shutter,travel,stations,hp}=g.s;
    let ids=[],objective='',detail='';
    if(phase===1){
      const a=g.assault;
      if(g.s.warehouse==='reader'||g.s.warehouse==='badge'){
        const scan=g.s.warehouse==='reader';
        ids=[g.s.warehouse];
        objective=scan?'Mở cửa ra sân':'Thu thẻ chỉ huy';
        detail=scan?'Giữ F ở đầu đọc để chặn tiếp viện.':'Giữ F để nhặt thẻ trên sàn.';
      }else if(a){
        objective='Giữ kho   ·   Đợt '+a.wave+'/3';
        const left=enemies.filter(e=>e.hp&&!e.retire&&e.z>38).length;
        detail=a.warn?'Địch sắp vào từ cửa '+(a.door.x<0?'Tây':'Đông')+' · chú ý đèn đỏ':
          a.wave===3&&!points.badge?'Hạ chỉ huy Bulwark để lấy thẻ.':left?'Dọn lính trong kho   ·   Còn '+left:'Canh các cửa bên kho.';
      }else if(!route){
        ids=['truck','post'];objective='Vượt cổng an ninh';detail='Theo xe tải hoặc mở cửa phụ ở chòi gác.';
      }else if(me.z>=51.6){
        ids=g.drive?g.side?['gate','side']:['gate','post']:['side'];
        objective=g.drive?'Theo xe qua cổng':'Qua cửa phụ';detail='Giữ xe giữa đội và camera.';
      }else{ids=['warehouse'];objective='Tập hợp trong kho';detail='Chờ toàn đội qua cửa chống lạnh.'}
    }else if(phase===2){
      ids=['A','B'].filter(k=>stations[k]);objective='Cắt liên lạc   '+(2-ids.length)+'/2';
      detail=(stations.A?'A · Tắt giám sát':'✓ A đã tắt')+'    '+(stations.B?'B · Chặn đoàn xe':'✓ B đã tắt');
    }else if(phase===3){
      if(me.z>2){ids=['control'];objective='Vào phòng điều khiển';detail='Theo cửa CONTROL giữa hai tháp.'}
      else if(me.z> -10.4){ids=[shutter==='east'?'west':'east'];objective='Vòng qua vách kính';detail='Dọn lính gác, tới bàn máy ở phía sau.'}
      else if(!connected){objective=g.clean?'Kết nối máy trạm':'Dọn lính trong phòng';detail=g.clean?'Giữ F tại màn hình giữa phòng.':'Hạ các lính canh để mở quyền truy cập.';ids=['link']}
      else{objective=g.occupied?'Giữ kết nối':'Quay lại vòng xanh';detail=travel?'Đang đổi tấm chắn · Hai cửa đều hở':shutter?'Đã chặn phía '+(shutter==='west'?'tây':'đông'):'F ở bảng phụ để chắn một cửa';ids=['link','shutter']}
    }else if(!g.engaged){
      ids=g.lift===yard?['exit']:['lift'];objective=g.liftTime?'Đang xuống bãi hàng':g.lift===yard?'Rời thang hàng':g.boarding?'Tập hợp trong thang':'Xuống bãi hàng';
      detail=!g.boarding&&!g.liftTime&&g.lift===0?'Giữ F gọi thang để chặn tiếp viện.':'Cả đội cần ở trong thang để khởi hành.';
    }else if(hp){
      objective='Hạ Sentinel';
      const {Turret,Pod_L,Pod_R,Sensor_L,Sensor_R}=boss.parts;
      if(boss.lock?.target===me)detail='Pháo đang ngắm bạn · Nấp sau bê tông!';
      else if(g.s.vent)detail='Tản nhiệt mở · Bắn sau đuôi ×2';
      else if(!Turret&&!Pod_L&&!Pod_R)detail='Súng máy vẫn hoạt động · Bắn thân xe.';
      else if(hp<=70&&(Pod_L||Pod_R))detail='Núp dưới mái hoặc tránh vòng tên lửa.';
      else if(Sensor_L||Sensor_R)detail='Phá cảm biến trước khi ném lựu đạn.';
      else detail='Đã mất cảm biến · Có thể ném lựu đạn.';
    }else{ids=['tunnel'];objective=g.exit?'Tập hợp ở TRANSIT':'Mở cửa TRANSIT';detail=g.exit?'Chờ đồng đội tới cửa hầm.':'Giữ F tại bảng mã để chặn tiếp viện.'}
    if(g.s.status==='intermission'){
      ids=[];objective=g.cleaning?'Dọn địch còn lại':'Đã hoàn thành mục tiêu';detail=g.cleaning?'Đã chặn tiếp viện   ·   Còn '+local().length+' địch':'Mở tiếp tế sau '+Math.ceil(g.queue)+' giây';
    }
    const markers=ids.map(k=>k==='link'&&connected?{...points.link,label:'Vùng kết nối'}:points[k]);
    if(phase===3&&!connected&&!g.clean&&me.z< -10.4){
      const guards=enemies.filter(e=>e.hp&&!e.reserve&&e.z<2&&e.z> -22);
      if(guards.length===1)markers.push({...at(guards[0].x,guards[0].z),id:'hostile',label:guards[0].type});
    }
    if(g.assault?.warn&&g.s.status==='active'){
      markers.push({...g.assault.door,id:'hostile',label:'Cửa '+(g.assault.door.x<0?'Tây':'Đông')});
    }
    if(g.cleaning&&phase===4){
      objective='Dọn địch còn lại';detail=g.exit?'Dọn bãi hàng rồi vào hầm.':'Dọn phòng để thang khởi hành.';ids=[];
      markers.length=0;
    }
    if(g.cleaning)for(const e of local()){
      e.visible=1;
      markers.push({...at(e.x,e.z,e.y),id:'hostile',label:e.type});
    }
    if(phase===4&&g.boarding&&!g.cleaning&&d(me,points.lift)>2.55)detail='Trở lại giữa sàn để thang khởi hành.';
    for(const p of party)if(!p.hp)markers.push({...at(p.x,p.z,p.y),id:'help'+p.id,label:'Cứu '+p.hero,time:g.campaign?2:2.2});
    g.goals=markers;g.objective=objective;g.detail=detail;
    g.near=me.hp&&!g.liftTime?markers.filter(o=>o.time&&d(o,me)<(o.id==='lift'?2.55:2.03)
      &&!(o.id==='link'&&(!g.clean||connected))&&!(o.id==='shutter'&&travel)&&!(o.id==='tunnel'&&g.exit)
      &&!(o.id==='lift'&&g.boarding)&&Math.abs(o.y-me.y)<2.2&&nav.sight(raised(me,1.18),raised(o,1.18)))
      .sort((a,b)=>d(a,me)-d(b,me))[0]:null;
  }
  function controls(dt,input){
    if(!me.hp)return;
    me.freeze=Math.max(0,me.freeze-dt);me.hurt=Math.max(0,me.hurt-dt);me.cool=Math.max(-.0001,me.cool-dt);
    me.flash=Math.max(0,me.flash-dt);me.haste=Math.max(0,me.haste-dt);
    if(!g.campaign)for(const k in me.cd)me.cd[k]=Math.max(0,me.cd[k]-dt);
    if(me.boost&&!me.hurt)me.hp=Math.min(me.max,me.hp+dt*4);
    if(me.load>0){me.load=Math.max(0,me.load-dt);if(!me.load)me.mags[me.slot]=cap(me)}
    if(me.melee&&(me.melee.wait-=dt)<=0){strike(me.melee.heavy);me.melee=null}
    if(g.liftTime)return;
    const a=input.use&&g.near;
    if(a){
      me.melee=null;me.hold=a.id===me.action?me.hold+dt:dt;me.action=a.id;
      if(me.load){me.load=0;emit('equip',{slot:me.slot})}
      if(me.hold+1e-8>=a.time){use(a.id,me);me.action=null;me.hold=0;me.freeze=.2}
      return;
    }
    me.action=null;me.hold=0;
    const x=input.x||0,z=input.z||0,
      v=dt*(input.duck?2.45:input.run?7.15:input.ads?3.3:4.85)*(me.haste?1.45:1)/Math.max(1,Math.hypot(x,z));
    me.eye=input.duck?1.04:1.64;
    if(input.jump&&me.air===0&&me.vy<=0)me.vy=5.5;
    nav.move(me,(z*Math.sin(me.yaw)-x*Math.cos(me.yaw))*v,(z*Math.cos(me.yaw)+x*Math.sin(me.yaw))*v);
    const floor=stage?nav.floor(me.x,me.z,me.up?4:0):level(me.x,me.z,g.lift);
    if(me.vy>0||me.air>0){
      const ceiling=(stage?nav.ceiling(me):overhead(me.x,me.z))-floor-me.eye-.15;
      let support=0;
      if(!stage)for(const w of nav.boxes)if(w[4]<=me.y+.02&&Math.abs(me.x-w[0])<w[2]/2+.32&&Math.abs(me.z-w[1])<w[3]/2+.32)
        support=Math.max(support,w[4]-floor);
      me.vy-=15*dt;
      me.air=clamp(me.air+dt*me.vy,support,Math.max(support,ceiling));
      if(me.air===support||me.air===ceiling)me.vy=0;
    }
    me.y=floor+me.air;
    if(me.armed){
      if(input.heavy||input.press){
        me.armed=false;
        if(!input.heavy){
          me.frag--;throwable(me,'grenade');emit('toss');
        }
        me.freeze=.35;me.cool=.52;
      }
      return;
    }
    if(input.trigger||input.heavy&&me.slot===3)fire(input.press,input.heavy,input.ads);
  }
  function rescue(dt){
    for(const p of party)p.saving=null;
    if(g.liftTime)return;
    for(const body of party.filter(p=>!p.hp&&g.time-p.down>1.5)){
      if(me.action==='help'+body.id)continue;
      const friend=party.slice(1).filter(p=>p.hp&&!p.saving&&Math.abs(body.y-p.y)<3&&
        (d(body,p)<22||!body.id)).sort((a,b)=>d(a,body)-d(b,body))[0];
      if(!friend)continue;
      friend.saving=body;
      if(d(friend,body)<1.9&&nav.sight(center(friend),center(body))){
        body.recovery=(body.recovery||0)+dt;
        if(body.recovery>=(g.campaign?2:2.6)){revive(body,.42);body.recovery=0}
      }else{body.recovery=0;nav.steer(friend,body,5,dt,1.15);friend.y=level(friend.x,friend.z,g.lift)}
    }
  }
  function progress(dt){
    const s=g.s;
    if(s.status==='intermission'){
      g.stragglers=local();g.cleaning=g.cleaning&&g.stragglers.length>0;
      if(!g.cleaning){
        if(g.queue===5)emit('clear',{phase:s.phase});
        g.queue-=dt;
        if(g.queue<=0){
          g.mode='shop';me.boost=false;me.freeze=0;
          for(const p of party){
            if(!p.hp){const q=alive()[0];Object.assign(p,at(q.x,q.z,q.y));revive(p,.5)}
            if(!g.campaign)p.money+=phasePay;p.load=0;p.action=null;p.mark=0;p.ammo=25;
          }
          me.mags=[0,guns[me.gun].capacity,12];swap(1,true);
          for(const e of enemies)e.retire=true;
          shots.length=0;smoke.length=0;
          emit('shop',{phase:s.phase});
        }
      }
      return;
    }
    if(s.phase<=2){
      if(g.backup&&!enemies.some(e=>e.hp&&e.backup)){g.backup=false;mission.signal('backup-cleared')}
      if(s.phase===2)waves.yardPressure();
      else if(!g.assault)waves.patrol();
      if(!s.firstContact&&!g.assault&&s.stations.A){
        const cams=s.phase===1?[[-6.6,5.1,53,-.52,0]]:[[-13,8.14,10.55,-.37,1],[13,8.14,10.55,.49,2]];
        for(const [x,y,z,angle,i] of cams){
          const light=angle+Math.sin(.65*g.time+i*1.57)*.53;
          const a=at(x,z,y),focus=aim(a,light,0,y*1.85*.84);
          if(alive().some(p=>d(focus,p)<y*.45&&nav.sight(a,center(p))&&!smoke.some(m=>ball(a,center(p),m,2.75)<1))){
            mission.signal('confirmed','camera');break;
          }
        }
      }
      if(s.phase===1&&s.route){
        if(!g.knock&&(g.side||nav.truck[1]<54)){g.knock=true;emit('knock');say('SCOUT  /  Hai tiếng gõ. Qua ngay!')}
        if(!g.side&&g.drive&&me.z<52&&party.some(p=>p.hp&&p.z>53)&&nav.truck[1]===45){
          g.autoPost=(g.autoPost||0)+dt;if(g.autoPost>=3)g.side=true;
        }
        if(!s.warehouse&&alive().every(p=>p.z<51.1&&p.z>38.2)){
          mission.signal('rallied');update();
        }
        if(g.s.warehouse)waves.warehouse();
      }
    }
    if(s.phase===3)waves.roomPressure();
    if(s.phase===4){
      waves.extraction();
      if(g.boarding||g.exit){
        g.stragglers=local();g.cleaning=!!g.stragglers.length;
        if(g.cleaning)return;
      }
      if(g.boarding&&alive().every(p=>Math.abs(p.x)<4.83&&p.z< -23.1&&p.z> -29.51)){
        g.boarding=false;g.liftTime=5;emit('lift');
      }
      if(g.liftTime>0){
        g.liftTime=Math.max(0,g.liftTime-dt);
        const k=clamp((4.1-g.liftTime)/3.8,0,1);g.lift=yard*k*k*(3-2*k);
        for(const p of party){p.y=g.lift;p.air=0}
        if(!g.liftTime){g.lift=yard;me.yaw=Math.PI;me.pitch=0;say('BASTION  /  Ra khỏi thang. Chú ý nòng pháo!')}
      }
      if(g.lift===yard&&!g.engaged&&alive().some(p=>p.z< -30.45)){
        g.engaged=g.arenaLocked=true;
        // Carry stragglers, including downed squad members, across the closing threshold.
        for(const p of party)if(p.z> -30.8){
          Object.assign(p,at((p.id-1.5)*1.37,-31.77,yard),{air:0,vy:0,path:[],dest:null});
        }
        structure(0);waves.escort(0);emit('cannon',{from:boss.sockets().Muzzle,to:at(-1,yard-32,yard+1.15)});
        say('Hộ tống hai cánh! Phá cảm biến trước khi ném lựu đạn.');
      }
      if(g.engaged){boss.tick(g,dt);if(!boss.hp)g.arenaLocked=false}
      if(!boss.hp&&g.exit&&alive().every(p=>p.z< -66&&Math.abs(p.x)<9))mission.signal('rallied');
    }
  }
  function tick(dt,input={}){
    if(g.mode==='ending'){
      g.film+=dt;structure(dt);
      if(g.film>=14){g.mode='won';emit('won')}
      return;
    }
    if(g.mode!=='live'||dt<=0)return;
    g.phaseTime+=dt;g.time+=dt;update();
    const before=party.map(p=>[p.x,p.z]);
    for(const p of party){p.mark=Math.max(0,p.mark-dt);p.inv=Math.max(0,p.inv-dt)}
    for(let i=enemies.length-1;i>=0;i--){
      const e=enemies[i];
      if(e.retire||!e.hp&&g.time-e.dead>3.5)enemies.splice(i,1);
    }
    for(let i=smoke.length-1;i>=0;i--)if((smoke[i].life-=dt)<=0)smoke.splice(i,1);
    structure(dt);
    g.clean=!enemies.some(e=>e.hp&&!e.reserve&&e.z<2&&e.z> -22);
    guide();controls(dt,input);
    if(g.mode!=='live')return;
    projectiles(dt);rescue(dt);
    if(g.s.status==='active'||g.cleaning){
      for(const p of party.slice(1))if(p.hp&&!p.saving)squadAI(g,p,dt);
      for(const e of enemies){
        if(g.s.phase===1&&e.z<38||g.s.status==='intermission'&&!local().includes(e))continue;
        enemyAI(g,e,dt);
      }
    }
    if(g.mode!=='live')return;
    for(const p of party){
      const [x,z]=before[p.id];p.vx=(p.x-x)/dt;p.vz=(p.z-z)/dt;
    }
    g.occupied=alive().some(p=>d(p,points.link)<=4.2&&p.z> -19);
    mission.tick(dt,{occupied:g.occupied});update();
    progress(dt);update();guide();
  }
  function brief(){
    if(g.s.phase===1)return 'Đã mở khóa kho. Sân liên lạc ở phía trước.';
    if(g.s.phase===2)return 'Đã ngắt cả hai trạm. Cửa CONTROL đã mở.';
    return 'ECHO  /  MẪU HÀNH VI  /  ĐANG GHI';
  }
  // A later stage supplies the mission loop, retaining loadout, damage, shop and gun handling.
  if(stage){
    stage.setup(g,{say,revive,controls,projectiles,phasePay,alive});
    return g;
  }
  spawn('Trooper',8.95,61,{yaw:Math.PI});
  spawn('Trooper',-10.35,56.2,{yaw:-1.2});
  structure(0);guide();
  return g;
}
