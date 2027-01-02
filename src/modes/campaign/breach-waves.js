import {scaled} from './echo-supplies.js';
// Reinforcements use the same solid geometry and walkable space as the squad.
import {objectivePressure} from './objective-pressure.js';
import {at,d,towards} from './breach-path.js';

const T='Trooper',B='Bulwark',W='Wasp',S='Specter',E='Engineer';
export const bayDoors=[at(-13.25,42.48),at(13.25,49.85),at(-13.25,49.85),at(13.25,42.48)];
const security=[
  [[T,T],[T,T]],
  [[B,T],[T,T]],
  [[T,T],[B,T,T]]
];
const operators=[[T,T,B],[S,T,T],[T,B,T],[S,S,T],[B,T,S]];
const free=(g,p)=>g.nav.can(p.x,p.z,.4)&&!g.enemies.some(e=>e.hp&&!e.retire&&d(e,p)<.9);
const clearance=(g,p)=>Math.min(...g.party.filter(a=>a.hp).map(a=>d(a,p)));

export function encounters(g,say){
  let yardDrones=false,opsIndex=0;
  const road=objectivePressure(12),cargo=objectivePressure(),relay=objectivePressure(14);
  const control=objectivePressure(12),link=objectivePressure(2),lift=objectivePressure(9),tunnel=objectivePressure(7);
  const count=()=>g.enemies.filter(e=>e.hp&&!e.retire).length;
  function patrol(){
    if(!road.due(g.phaseTime,11*(g.rules?.interval||1),{done:!!g.assault,busy:count()>=5}))return;
    for(const side of [-1,1]){
      const pad=[at(side*12.8,55.5),at(side*12.5,62.8),at(side*12.7,72.4)]
        .find(p=>free(g,p)&&clearance(g,p)>5);
      if(pad)g.spawn(T,pad.x,pad.z,{order:at(side*4,61),yaw:-side*1.5});
    }
  }
  function warehouse(){
    if(!g.assault){
      // The gate patrol stays outside. The discovery recorded at the gate
      // still controls the strength of the response and the radio at B.
      for(const e of g.enemies)if(e.z>=51.4)e.retire=true;
      for(const p of g.party){
        p.target=null;
        if(!p.hp&&p.z>=51.1)Object.assign(p,at(4+p.id,50));
      }
      g.assault={alarmed:!!g.s.firstContact,wave:0,group:0,pending:[]};
    }
    const a=g.assault;
    const guards=g.enemies.filter(e=>e.hp&&!e.retire);
    if(!a.pending.length){
      if(a.wave===security.length&&a.group===2){
        // Continue covering the card and the reader. Never duplicate the
        // commander or require a clear room before the player can scan.
        if(!cargo.due(g.time,6.5*(g.rules?.interval||1),{busy:guards.length>=5}))return;
        a.pending=scaled(g,[T,T]);a.group=1;a.repeat=true;
      }else if(!a.wave||a.group===2){
        if(a.wave&&guards.length&&g.time<a.advanceAt){
          if(guards.length===1)guards[0].visible=Math.max(guards[0].visible,.35);
          return;
        }
        if(guards.length>=5)return;
        a.wave++;a.group=0;
        g.emit('warehouse-wave',{wave:a.wave,alarmed:a.alarmed});
        say(['Cửa kho bị khóa. Chặn đội tuần tra ở cửa bên!','BULWARK  /  Bắn vào chân hoặc vòng qua khiên.','Chỉ huy mang thẻ mở cổng. Hạ hắn và đội hộ tống.'][a.wave-1]);
      }
      if(!a.repeat){
        a.pending=scaled(g,security[a.wave-1][a.group].slice());
        if(a.alarmed&&!a.group)a.pending.push(T);
      }
      // Prefer alternating flanks, but never materialize beside a survivor.
      const index=a.repeat?(bayDoors.indexOf(a.door)+1)%4:(a.wave*2+a.group+2)%4;
      const doors=bayDoors.map((_,i)=>bayDoors[(index+i)%4]);
      a.door=doors.find(p=>clearance(g,p)>6&&free(g,p))||doors.sort((p,q)=>clearance(g,q)-clearance(g,p))[0];
      a.group++;a.due=g.time+(a.group===1?1.85:2.35);a.warn=true;
      g.emit('bay',{pos:a.door});
    }
    if(g.time<a.due||guards.length>=7)return;
    const door=a.door,side=Math.sign(door.x);
    const pad=[0,1.18,2.34,3.46].map(k=>at(door.x-k*side,door.z)).find(p=>free(g,p)&&clearance(g,p)>3.1);
    if(!pad){
      // If the player rushed the warning light, signal a clear entrance again.
      const alternate=bayDoors.find(p=>p!==door&&clearance(g,p)>5&&free(g,p));
      if(alternate){a.door=alternate;a.warn=true;a.due=g.time+1;g.emit('bay',{pos:alternate})}
      return;
    }
    const type=a.pending.shift(),captain=a.wave===security.length&&type===B;
    const order=at(side*(a.pending.length%2?5.4:7.6),door.z<45?44:48.7);
    g.spawn(type,pad.x,pad.z,{order,yaw:towards(pad,order),warehouse:true,captain});
    a.warn=false;a.due=g.time+.73;
    if(!a.pending.length){
      a.advanceAt=g.time+5;
      if(a.wave===security.length&&!a.repeat&&a.group===2)cargo.reset(g.time+3.5);
    }
  }
  function relayPatrol(){
    g.spawn('Marksman',-12.58,10.17,{y:9.365,perch:true});
    for(const sign of [-1,1]){
      g.spawn(T,sign*19,14.1);
      g.spawn(T,sign*14,24.6,{order:at(sign*13.25,29.2)});
      g.spawn(sign<0?B:T,sign*6,18.3,{order:at(sign*5.4,25.2)});
    }
  }
  function backup(){
    g.backup=true;
    const pads=[at(24,11.7),at(25,8),at(24.5,4),at(19,4),at(12,34.8),at(23.8,34)];
    for(const [i,type] of [B,T].entries()){
      const pad=pads.find(p=>free(g,p)&&clearance(g,p)>4);
      if(pad)g.spawn(type,pad.x,pad.z,{backup:true,order:at(16-i,26+2*i)});
    }
  }
  function relayAir(){
    if(yardDrones||!g.party.some(p=>p.hp&&p.z<30))return;
    yardDrones=true;
    for(const sign of [-1,1])g.spawn(W,sign*4.4,11.55,{order:at(sign*5,25)});
    say(g.s.stations.A?'WASP  /  Drone trên sân. Cắt A để chặn đánh dấu.':'WASP  /  Drone đã mất liên kết đánh dấu.');
  }
  function yardPressure(){
    relayAir();
    if(!relay.due(g.phaseTime,10*(g.rules?.interval||1),{busy:count()>=8}))return;
    const {A,B:radio}=g.s.stations;
    // B only blocks the convoy. Guards already in HELIOS can still respond.
    const side=A&&radio?(g.me.x<0?-1:1):A?-1:1;
    const pads=[at(side*5,3.7),at(side*7,5.3),at(side*9,4),at(-side*6,3.8)];
    for(const type of [T,T,radio?B:T]){
      const p=pads.find(q=>free(g,q)&&clearance(g,q)>5);
      if(p)g.spawn(type,p.x,p.z,{order:at(18*side,14),reserve:true});
    }
  }
  function relayGuard(id){
    // This is the local security detail, independent of B's external convoy.
    const side=id==='A'?1:-1;
    for(const [i,type] of [B,T,T].entries()){
      const pads=[at(side*6.7,3.7),at(side*8.4,5.6),at(side*5,6.8),at(-side*7,4)];
      const p=pads.find(q=>free(g,q)&&clearance(g,q)>4);
      if(p)g.spawn(type,p.x,p.z,{order:at(side*(16+i),14),counter:true});
    }
  }
  function controlRoom(){
    g.spawn(T,-8,-7);g.spawn(T,8,-7);
    g.spawn(T,-9,-18);g.spawn(B,8,-18);g.spawn(E,0,-19);
  }
  function ops(types,reserve=false){
    types=scaled(g,types);
    // Reserve slots for the two scripted beats. A blocked lane routes the
    // detail to the opposite door. The landing is wide enough to fan out.
    const side=g.s.shutter==='east'?-1:g.s.shutter==='west'?1:0;
    for(const [i,type] of types.entries()){
      if(count()>=8)break;
      const sign=side||((i+opsIndex)%2?1:-1);
      const pads=[11,13.3,8.7,15.4,6,3.8].map(x=>at(sign*x,-2.25));
      const pad=pads.find(p=>free(g,p)&&clearance(g,p)>3.5);
      if(pad)g.spawn(type,pad.x,pad.z,{reserve,yaw:Math.PI,order:at(8*sign,-12.5)});
    }
  }
  function roomPressure(){
    if(!g.s.connected){
      if(control.due(g.phaseTime,9*(g.rules?.interval||1)))ops([T,T],true);
      return;
    }
    if(!link.due(g.time,8.6*(g.rules?.interval||1)))return;
    const types=operators[opsIndex%operators.length];
    if(opsIndex===1)say('SPECTER  /  Chú ý hai sườn. Bắn khi chúng hiện hình!');
    ops(types);opsIndex++;
  }
  function extraction(){
    if(!g.engaged){
      if(lift.due(g.phaseTime,9*(g.rules?.interval||1),{done:g.boarding||!!g.liftTime||g.lift<0,busy:count()>=5}))ops([T,T],true);
    }else if(!g.boss.hp&&tunnel.due(g.time,8*(g.rules?.interval||1),{done:g.exit,busy:count()>=5})){
      for(const sign of [-1,1]){
        const pad=[at(sign*19,-70),at(sign*25,-61),at(sign*13,-55)]
          .find(q=>free(g,q)&&clearance(g,q)>6);
        if(pad)g.spawn(T,pad.x,pad.z,{order:at(sign*7,-70),reserve:true});
      }
    }
  }
  function escort(stage){
    if(!g.boss.hp)return;
    const units=[[T,B,T],[W,W,B],[S,S,T,T]][stage];
    for(const [i,type] of units.entries()){
      if(g.enemies.filter(e=>e.hp&&!e.retire).length>=7)break;
      const side=i%2?1:-1;
      const row=stage===0?[[14,-50],[19,-55]]:stage===1?[[8,-68],[19,-66]]:[[25,-49],[13,-71]];
      const pad=[row[i>>1],[19,-71],[27,-69],[7,-71]].map(([x,z])=>at(side*x,z))
        .find(p=>free(g,p)&&clearance(g,p)>6);
      if(pad)g.spawn(type,pad.x,pad.z,{order:at(side*(i<2?8:14),-40),escort:stage});
    }
  }
  return {patrol,warehouse,relayPatrol,backup,yardPressure,relayGuard,controlRoom,ops,roomPressure,escort,extraction,
    connected:()=>link.reset(g.time+2),defeated:()=>tunnel.reset(g.time+7)};
}
