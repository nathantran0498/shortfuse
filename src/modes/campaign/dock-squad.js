import {distance} from '../../maps/arena.js';
import {stations as at} from './dock-layout.js';

// Each pair holds two independent approaches with sight of the work area.
// Yaw uses the same +Z forward axis as the combat simulation.
const generator=[
  {x:-25.1,z:8.45,yaw:-1.04},
  {x:-17.55,z:6.25,yaw:Math.PI}
];
const winch=[{x:15.3,z:17.5,yaw:-1.45},{x:21.3,z:18.8,yaw:1.15}];
const beacon=[{x:22.4,z:-7.5,yaw:-1.1},{x:27.7,z:-8.7,yaw:1.38}];

// Cover the flanks of the gangway, leaving the boarding trigger and its
// approach clear even when all three teammates reach the pier first.
const extraction=[
  {x:21.9,z:-24.8,yaw:-.8},{x:28.1,z:-24.8,yaw:.8},{x:28.3,z:-21.3,yaw:-.55}
];

// Allocations live only for this wave. Rescue and immediate danger always
// override a post, while an attached can keeps its progress at the generator.
export function dockSquad(s,d,repair,finish,close){
  const {me,bots,arena}=s;
  const posts=new Map();
  const squad={plan,post,bonus,mend,release,posts,porter:null,clearing:false,
    mechanic:null,progress:0,repairSeconds:repair.seconds};
  let pickup=null,clearUntil=0;
  function best(people,goal){
    let result,cost=Infinity;
    for(const p of people){
      const value=distance(p,goal)+(arena.open(p,goal)?0:3)+
        (p.hp/p.maxHP<.35?4:0)+(p.remote||p.kit?.stun?6:0);
      if(value<cost){result=p;cost=value;}
    }
    return result;
  }
  function cover(people,lanes){
    const free=people.slice();
    for(const lane of lanes){
      if(!free.length)break;
      const p=best(free,lane);
      posts.set(p,lane);
      free.splice(free.indexOf(p),1);
    }
  }
  function visible(p,z){
    return !p.kit.flash&&arena.open(p,z)&&!s.skills.separated(p,z)&&
      (!s.skills.blocked(z,p)||z.kit.reveal||distance(p,z)<2.1);
  }
  function exposed(p,can){
    // Only use contacts the squad can see. Check the next leg of the
    // walkable route, not a straight line through the warehouse.
    if(!s.mobs?.length)return false;
    const via=arena.next(p,can);
    if(!via)return true;
    const dx=via.x-p.x,dz=via.z-p.z;
    const length=Math.hypot(dx,dz)||1;
    for(const z of s.mobs){
      if(!z.hp)continue;
      const range=distance(p,z),rush=z.type==='runner';
      if(me.hp&&distance(me,p)<10&&distance(z,me)<(rush?8:5)&&visible(me,z))return true;
      if(range>12||!visible(p,z))continue;
      if(range<(rush?8:5))return true;
      const along=((z.x-p.x)*dx+(z.z-p.z)*dz)/length;
      const lateral=Math.abs((z.x-p.x)*dz-(z.z-p.z)*dx)/length;
      if(along>0&&along<length+2&&lateral<(rush?4.5:2.8))return true;
    }
    return false;
  }
  function fuel(people){
    const mine=d.cans.find(c=>c.owner===me||c.worker===me);
    const assigned=d.cans.find(c=>c.owner&&c.owner!==me||c.worker&&c.worker!==me);
    pickup=null;squad.clearing=false;
    if((!mine&&!assigned&&!d.cans.some(c=>c.connected))||d.delivered===2){
      squad.porter=null;return;
    }
    if(assigned)squad.porter=assigned.owner||assigned.worker;
    else{
      pickup=d.cans.find(c=>!c.owner&&!c.worker&&!c.delivered&&c!==d.action&&c.port!==d.action);
      if(!pickup)squad.porter=null;
      else if(!people.includes(squad.porter))squad.porter=best(people,pickup.connected?pickup.port:pickup);
      const p=squad.porter;
      if(p&&!pickup.connected){
        if(exposed(p,pickup))clearUntil=s.time+.65;
        squad.clearing=s.time<clearUntil;
      }
    }
    // Escort the carrier before peeling off to either side of the generator.
    if(mine&&distance(me,at.generator)>10&&!mine.connected)return;
    cover(people.filter(p=>p!==squad.porter),generator);
  }
  function release(p){
    if(squad.mechanic===p){squad.mechanic=null;squad.progress=0;}
  }
  function plan(rescuer){
    posts.clear();
    if(!d.defending&&d.wave!==1){
      release(squad.mechanic);
      if(d.arrived&&!s.remaining)cover(bots.filter(p=>p.hp&&p!==rescuer),extraction);
      return;
    }
    const available=bots.filter(p=>p.hp&&p!==rescuer);
    if(d.wave===1){fuel(available);return;}
    const {hp,maxHP}=d.device;
    const need=hp<=maxHP*.75&&d.action!==repair;
    if(!need||!available.includes(squad.mechanic))release(squad.mechanic);
    if(need&&!squad.mechanic)squad.mechanic=best(available,d.device)||null;
    cover(available.filter(p=>p!==squad.mechanic),d.wave===2?winch:beacon);
  }
  function post(p){
    if(d.wave===1){
      const carrying=d.cans.find(c=>c.owner===p||c.worker===p);
      if(carrying)return carrying.port;
      if(p===squad.porter&&pickup&&!squad.clearing){
        if(pickup.connected){pickup.worker=p;return pickup.port;}
        if(close(p,pickup)){pickup.owner=p;return pickup.port;}
        return pickup;
      }
    }
    if(p===squad.mechanic)return d.device;
    return posts.get(p);
  }
  function mend(p,dt,safe){
    if(p!==squad.mechanic)return false;
    if(!safe||!close(p,repair)){squad.progress=0;return false;}
    p.yaw=Math.atan2(repair.x-p.x,repair.z-p.z);
    squad.progress+=dt;
    if(squad.progress+1e-8>=repair.seconds){
      release(p);
      finish(repair,p);
    }
    return true;
  }
  function bonus(p,z,range){
    if(!d.defending&&d.wave!==1)return 0;
    const victim=z.action?.target||z.target;
    const defended=d.defending?
      victim===d.device||victim===squad.mechanic||victim===me&&d.action===repair:
      victim&&d.cans.some(c=>c.owner===victim||c.worker===victim);
    // A guard should still deal with a zombie about to hit them personally.
    if(range<2.7&&victim===p)return 22;
    const lane=posts.get(p);
    const center=d.wave===1?at.generator:d.device;
    const sector=lane&&(z.x-center.x)*(lane.x-center.x)>0?2:0;
    const lock=(p.focus===z?3:0)+sector;
    if(!defended||!victim?.hp)return lock;
    const gap=distance(z,victim);
    if(gap>16)return lock;
    return (z.action&&!z.action.fired?17:gap<5?13:7)+(z.type==='runner'?3:0)+lock;
  }
  return squad;
}
