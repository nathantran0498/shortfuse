import {inAcid} from './infected-acid.js';
import {distance} from '../../maps/arena.js';
import {stops,escortRadius,escortSeconds,trainSeconds} from './station-layout.js';

const cover=(x,z,yaw)=>({x,z,yaw});
const platform=[cover(1,-27,.15),cover(-3,-31,1.58),cover(.5,-36,Math.PI)];


// All mutable state belongs to one wave. Both players and AI operate the
// same switch, and a downed squad member never takes the pass with them.
export function stationMission(s,event){
  const {wave,arena,me,bots}=s;
  const switches=[stops.A,stops.B].map(q=>({...q,held:0,operator:null}));
  const drone={...stops.drone,label:'Pin nguồn',anchor:3.25};
  const formation=[cover(-2.55,0,Math.PI),cover(2.55,0,Math.PI),cover(0,0,0)];
  const m={wave,boarding:null,doorTime:0,done:false,pass:false,active:false,elapsed:0,action:null,progress:0,
    switches,drone,blocked:false,escorted:false,worker:null,targets,near,advance,markers,
    plan,guard,operate,bonus,spawnAt,interrupt,retreat,
    get arrived(){return wave===3&&m.elapsed>=trainSeconds;},
    get charged(){return switches.filter(q=>q.held>=q.seconds).length;},
    get escorting(){return wave===2&&m.active&&!m.done;},
    get running(){return m.escorting&&m.escorted&&!m.blocked;},
    get fraction(){return m.elapsed/(wave===2?escortSeconds:trainSeconds);}
  };
  const posts=new Map(),steps=new Map();
  const wingCover=[cover(-21.8,-.8,Math.PI/2),cover(21.8,-.8,-Math.PI/2)];
  let playerSide=0,assignment=null;
  const say=(text,tone)=>event('station',text,tone);
  function targets(){
    if(m.done)return [];
    switch(wave){
      case 0:return [m.pass?stops.reader:stops.pass];
      case 1:return switches.filter(q=>q.held<q.seconds);
      case 2:return m.active?[]:[stops.drone];
      case 3:return !m.active?[stops.dispatch]:m.boarding&&!m.boarding.committed?[stops.train]:[];
    }
  }
  function markers(){return m.escorting?[drone]:targets();}
  function close(p,q){return distance(p,q)<=1.95&&arena.open(p,q);}
  function near(){return me.hp&&!m.boarding?targets().find(q=>close(me,q)):undefined;}
  function spawnAt(group,offset){
    // Initial guards are present before use. Save the rest, including
    // Butcher, for the escort or call. An idle drone cannot bank spawns.
    if(wave<2||!group)return null;
    return group*s.wavePlan.interval+offset;
  }
  function charge(p,q,dt){
    q.operator=p;
    q.held=Math.min(q.seconds,q.held+dt);
    if(q.held+1e-8<q.seconds)return;
    q.held=q.seconds;q.operator=null;
    if(q===assignment){assignment=null;m.worker=null;}
    m.done=m.charged===2;
    if(m.done)say('Đã cấp điện cho tuyến Bắc · Cửa mở ở đợt 3','stationRelay');
    else say((p===me?'Bạn':p.hero)+' đã đóng cầu dao '+q.id+' · 1/2','stationRelay');
  }
  function complete(q){
    if(q===stops.pass){m.pass=true;say('Đã lấy thẻ · Đến quầy phía Đông');}
    if(q===stops.reader){m.done=true;say('Đã xác thực · Hai trạm điện mở ở đợt 2');}
    if(q===stops.drone){m.active=true;say('Drone đã cất cánh · Đi trong vòng sáng','stationLift');}
    if(q===stops.dispatch){m.active=true;say('Đã gọi tàu · Rời bàn điều độ, tản ra giữ sân ga','beep');}
  }
  function advance(dt,using){
    for(const q of switches)q.operator=null;
    const q=using&&near();
    if(!q||q!==m.action)m.progress=0;
    m.action=q||null;
    if(q){
      if(wave===1)charge(me,q,dt);
      else if((m.progress+=dt)+1e-8>=q.seconds){
        m.progress=0;m.action=null;complete(q);return;
      }
    }
    if(m.escorting){
      const inside=(p,r)=>p.hp&&distance(p,drone)<=r&&arena.open(p,drone);
      m.escorted=s.party.some(p=>inside(p,escortRadius));
      m.blocked=s.mobs.some(z=>inside(z,2));
      if(m.running){
        m.elapsed=Math.min(escortSeconds,m.elapsed+dt);
        drone.z=stops.drone.z+(stops.socket.z-stops.drone.z)*m.fraction;
        if(m.elapsed>=escortSeconds){m.done=true;say('Đã nối pin · Sân ga 02 có điện');}
      }
    }else if(wave===3&&m.active&&!m.arrived){
      if(m.elapsed<trainSeconds-6&&m.elapsed+dt>=trainSeconds-6)say('Tàu đang vào sân ga 02','stationHorn');
      m.elapsed=Math.min(trainSeconds,m.elapsed+dt);
      if(m.arrived)say(s.remaining?'Tàu đã tới · Dọn sạch sân ga':'Tàu đã tới · Cửa đang mở','stationDoors');
    }else if(m.arrived)m.doorTime+=dt;
  }
  function interrupt(p){
    if(p===me){m.action=null;m.progress=0;}
    if(p===m.worker)m.worker=null;
    for(const q of switches)if(q.operator===p)q.operator=null;
  }
  function plan(rescuer){
    posts.clear();
    const available=bots.filter(p=>p.hp&&p!==rescuer);
    if(wave===1&&!m.done){
      // Choose the opposite wing once the player commits. Never force
      // simultaneous use: one survivor can finish both boards in sequence.
      if(!playerSide&&Math.abs(me.x)>2.5)playerSide=Math.sign(me.x);
      const free=targets().filter(q=>q!==m.action);
      if(!assignment||!free.includes(assignment)||playerSide&&free.length===2&&
         !assignment.held&&Math.sign(assignment.x)===playerSide){
        assignment=free.find(q=>Math.sign(q.x)===-(playerSide||-1))||free[0];
        m.worker=null;
      }
      if(!assignment||!available.length){m.worker=null;return;}
      if(!available.includes(m.worker)){
        const dist=p=>distance(p,assignment)+(p.hp<p.maxHP*.35?8:0);
        m.worker=available.sort((a,b)=>dist(a)-dist(b))[0];
      }
      posts.set(m.worker,assignment);
      const guards=available.filter(b=>b!==m.worker);
      if(guards.length>=2)posts.set(guards[0],wingCover[assignment.x>0?1:0]);
    }else if(m.escorting){
      for(const p of available){
        const post=formation[p.slot-1];
        post.z=drone.z+(p.slot===3?2.7:-.9);
        posts.set(p,post);
      }
    }else if(wave===3&&m.active){
      const lanes=platform;
      for(const p of available)posts.set(p,lanes[p.slot-1]);
    }
  }
  function guard(p){return posts.get(p);}
  function operate(p,dt,quiet){
    if(!quiet||p!==m.worker||!assignment||assignment.operator||!close(p,assignment))return false;
    p.yaw=Math.atan2(assignment.x-p.x,assignment.z-p.z);
    charge(p,assignment,dt);
    return true;
  }
  function bonus(p,z){
    if(m.escorting&&distance(z,drone)<4)return 15;
    if(wave===1&&switches.some(q=>q.operator&&distance(z,q.operator)<6))return 12;
    if(wave===3){
      if(z.type!=='butcher'&&s.party.some(a=>a.hp&&distance(a,z)<2.9))return 9;
      if(z.type==='butcher'&&distance(p,z)<9)return 5;
    }
    return 0;
  }
  // Holding a fixed position against Butcher is dangerous. Choose a clear
  // escape lane before committing to a rescue, and keep shooting while moving.
  function retreat(p){
    if(wave!==3||!m.active||p.kit.flash)return;
    const boss=s.mobs.find(z=>z.type==='butcher'&&z.hp);
    if(!boss||distance(p,boss)>5.8||!arena.open(p,boss)||s.skills.separated(p,boss))return;
    const last=steps.get(p);
    if(last&&s.time<last.until&&distance(p,last)>.35&&distance(boss,last)>distance(p,boss))return last;
    const heading=Math.atan2(p.z-boss.z,p.x-boss.x);
    let best,score=-Infinity;
    for(const delta of [0,.65,-.65,1.23,-1.23,1.7,-1.7]){
      const a=heading+delta;
      const to={x:p.x+2.7*Math.cos(a),z:p.z+2.7*Math.sin(a),until:s.time+.34};
      if(!arena.clear(to.x,to.z)||!arena.open(p,to,.33)||
         s.pools.some(q=>inAcid(arena,q,to,.5))||s.party.some(q=>q.hp&&q!==p&&distance(q,to)<1.25))continue;
      let value=distance(to,boss);
      for(const z of s.mobs)if(z!==boss&&z.hp)value-=Math.max(0,3-distance(z,to));
      if(value>score){best=to;score=value;}
    }
    if(best)steps.set(p,best);
    return best;
  }
  return m;
}
