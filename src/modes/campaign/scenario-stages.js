import {stationPlans,stationGates} from './station-layout.js';
import {layout,gates,beaconSeconds} from './dock-layout.js';
export {layout,gates};
// One preset per run. The shared waves and enemy definitions stay at Normal.
export const difficulties=Object.freeze([
  {id:'normal',name:'Thường',hp:1,damage:1,speed:1,special:1,interval:1,count:1,refill:20,hiveHP:1,hiveDamage:1},
  {id:'hard',name:'Khó',hp:1.15,damage:1.10,speed:1.03,special:.95,interval:.9,count:1.2,refill:25,hiveHP:1.25,hiveDamage:1.2},
  {id:'nightmare',name:'Ác Mộng',hp:1.45,damage:1.30,speed:1.06,special:.9,interval:.7,count:1.5,refill:40,hiveHP:1.75,hiveDamage:1.4}
].map(Object.freeze));
export const findDifficulty=id=>difficulties.find(level=>level.id===id);

export const types={
  walker:{name:'Walker',hp:175,speed:2.06,damage:14,reach:1.52,bounty:10},
  runner:{name:'Runner',hp:145,speed:4.6,damage:16,reach:1.46,bounty:25},
  spitter:{name:'Spitter',hp:225,speed:2.45,damage:12,reach:1.5,bounty:35},
  bloater:{name:'Bloater',hp:510,speed:2.66,damage:22,reach:1.65,bounty:50},
  screamer:{name:'Screamer',hp:310,speed:3.18,damage:13,reach:1.48,bounty:60},
  butcher:{name:'Butcher',boss:true,hp:5600,speed:3.24,damage:37,reach:2.18,bounty:90},
  leap:{name:'Leap',hp:240,speed:3.8,damage:16,reach:1.5,bounty:40},
  stalker:{name:'Stalker',cloak:true,hp:295,speed:3.95,damage:19,reach:1.56,bounty:55},
  alpha:{name:'Stalker Alpha',model:'stalker',boss:true,cloak:true,hp:6800,speed:4.25,damage:32,reach:2,bounty:100},
  hive:{name:'The Hive',boss:true,hp:22000,speed:3.05,damage:41,reach:2.75,bounty:0},
  brute:{name:'Brute',boss:true,hp:3400,speed:2.77,damage:31,reach:2.1,bounty:80}
};

// One entry per group. Front doors first, flanks and rear open gradually.
export const codes={w:'walker',r:'runner',s:'spitter',b:'brute',o:'bloater',h:'screamer',k:'butcher',l:'leap',t:'stalker',a:'alpha',q:'hive'};
// The first pack guards the pier. All further packs run on lit seconds,
// not wall time. A single Brute accompanies the first reinforcement.
function beaconPacks(interval,size){
  const patterns=['wrwwwr','srwwwr','rrwwwr','wsrwwr'];
  const groups=['wwrrwr'.slice(0,size)];
  for(let i=0;i*interval<beaconSeconds;i++){
    groups.push((i===0?'b':'')+patterns[i%patterns.length].slice(0,size));
  }
  return {groups,interval,beaconPack:size};
}

export const waves=[
  {name:'Tín hiệu cầu cứu',tip:'Vào phòng điều hành, dùng bộ đàm gọi cứu hộ.',groups:['www','www','wrw','wwww','wrrw'],interval:4.7,doors:3},
  {name:'Khôi phục nguồn điện',tip:'Mỗi bình cần 15 giây. Ngừng nạp để chiến đấu mà vẫn giữ tiến độ.',groups:['wrwr','wwrw','rrww','wwwrr','rwrwr','wrwr'],interval:4.3,doors:5},
  {name:'Mở đường ra bến',tip:'Tháo hai chốt container rồi vận hành cần cẩu.',groups:['swww','rwrwr','swrws','rrwww','rwsww','wsrrw'],interval:4.6,doors:5},
  {name:'Ánh đèn cuối cùng',tip:'Giữ đèn sáng 60 giây. Đèn tắt sẽ tạm dừng cả đồng hồ và các nhóm zombie mới.',...beaconPacks(8,4),doors:5}
].map(schedule);
function schedule(w){
  const group=w.groups.join('');
  return {...w,total:group.length,threats:[...new Set(group)].map(code=>codes[code])};
}

export const tracks={x:10.25,half:1.42,length:24,delay:2.4,duration:2};
const metroWaves=[
  {name:'Thẻ điều độ',tip:'Lấy thẻ ở quầy vé phía Tây rồi quét tại quầy phía Đông để mở hai trạm điện.',groups:['owrw','rrwwr','owwrr','srwow','rwrwr','owrws','rwwro'],interval:4.2,doors:4},
  {name:'Hai nguồn điện',tip:'Chia đội đóng cầu dao A và B. Rời ray khi vạch vàng nhấp nháy. Nhả phím để bắn rồi tiếp tục.',groups:['rwrwso','rrwsw','oswwr','rrrwo','swrwr','owsor','wrrrs'],interval:4,doors:6,liveRails:true},
  {name:'Hộ tống pin nguồn',tip:'Kích hoạt drone rồi đi trong vòng sáng 4 m. Hạ zombie áp sát để drone tiếp tục bay.',groups:['hwrwr','oswrr','rwrhw','rowsr','hhwrr','osrwr','rrwos','rwhwr'],interval:4.1,doors:6,liveRails:true},
  {name:'Chuyến tàu cuối',tip:'Gọi tàu đi GREENHOUSE. Né đòn bổ của Butcher, dọn sạch sân ga rồi lên tàu.',groups:['wwrho','krr','swow','rrhw','rrwso','osrw','hwrrw','rrwsr'],interval:4.9,doors:6,liveRails:true}
].map(schedule);
// Two open beds beside the atrium are kept clear for the UV switches.
export const uv={pads:[{x:-9,z:2},{x:9,z:2}],radius:1.8,charge:.85,expose:6,cycle:13};
const glasshouse={
  bounds:[22,22],roof:[0,0,44,44,8.55,8.2],
  spawns:[[0,4],[-3.2,1.2],[3.2,1.2],[0,7.6]],
  walls:[
    ...[-1,1].flatMap(k=>[
      [k*5,2,1.8,3.4,2.28,'tank'],
      [k*8,-6,5.6,2.6,2.08,'bed'],
      [k*14,2,2.3,6.2,2.16,'bed'],
      [k*8,10,2.6,5.1,2.12,'bed'],
      [k*15,-12,3.1,3.1,4.7,'vat'],
      [k*15,14,3.1,3.1,4.7,'vat'],
      [k*4.7,-14,3.6,2.8,2.3,'tank'],
      [k*2.85,15.8,2.8,2.6,2,'tank']
    ])
  ]
};
const gardenWaves=[
  {name:'Bóng vô hình',tip:'Bước lên máy phát UV A và đứng yên 0,85 giây để hiện hình Stalker.',uv:true,groups:['tlrrw','wwwrw','rrlws','owwrw','rtwwr','rrwwo','wslwr','lwrwr'],interval:4.25,doors:5},
  {name:'Hoa đêm',tip:'Bật UV để hoa mở cánh. Bắn vỡ ba lõi hổ phách trước khi chúng khép lại.',groups:['twrwt','rowwr','twrtw','rrwow','ttwrwr','otwwlr','rwlwt','wrrtow'],interval:4.5,doors:7,uv:true},
  {name:'Quang dẫn',tip:'Mỗi người theo một vòng sáng. Dẫn cả hai tia tới thang nâng.',groups:['htwlw','olwwr','rwrth','trwlr','hwlww','wltorr','twrrw','wwlht','lwrrtw'],interval:4.35,doors:8,uv:true},
  {name:'Lõi đầu đàn',tip:'Bật UV để hạ Alpha. Đưa lõi của nó tới thang nâng dẫn xuống HIVEMIND.',groups:['tlwrw','arr','lsww','rwrtr','swrrw','ltwrr','twsww','lwtrr','rtwrw'],interval:5,doors:8,uv:true}
].map(schedule);
// In the last wave only the queen is required. Reinforcements are scheduled
// by the three calls, never by elapsed time or a hidden kill quota.
export const hivePhases=[
  {threshold:1,guards:'wrrwl'},
  {threshold:.65,guards:'rswwlr'},
  {threshold:.30,guards:'rlwhrrl'}
];
const bridges=[-8.6,8.6].map(x=>[x,1.2,3.2,18,8.15,7.6]);
const core={
  bounds:[24,24],roof:[0,0,48,48,11.6,11.2],overhangs:bridges,
  overhead(x,z){
    const slab=bridges.find(([u,v,w,d])=>Math.abs(x-u)<=w/2&&Math.abs(z-v)<=d/2);
    return slab?slab[5]:Math.abs(x)<24&&Math.abs(z)<24?11.2:Infinity;
  },
  spawns:[[0,4],[-3.2,1.2],[3.2,1.2],[0,7.6]],
  walls:[...[-1,1].flatMap(k=>[
    [k*5.85,2,2.25,3.4,2.65,'barricade'],
    [k*8.6,-9.6,3.6,3.6,11.2,'pylon'],
    [k*8.6,12,3.6,3.6,11.2,'pylon'],
    [k*15.7,-2.4,3.6,3.6,11.2,'pylon'],
    [k*16.3,6.1,4.6,2.1,2.35,'barricade'],
    [k*17.5,-15,2.2,5.1,2.9,'barricade'],
    [k*4.2,-17.4,3,2.4,2.4,'barricade'],
    [k*15.4,17.8,4.6,2.1,2.35,'barricade'],
    [k*3,17.8,2.4,2.6,2.4,'barricade']
  ])]
};
const coreWaves=[
  {name:'Khóa đường viện binh',tip:'Giữ F để khóa hai cửa. Hộ vệ sẽ tràn vào từ cửa còn lại.',groups:['wwrrwl','bwrwrw','rswrrw','owrwlw','rwrlww','rwlrsw','wworrr','rswwrl'],interval:4.55,doors:6},
  {name:'Cắt dây nuôi',tip:'Dụ Butcher chém trúng hai dây. Nếu nó chết, nhặt đao và tự cắt.',groups:['rwwrh','krwwr','wlorw','rswrr','howwl','lrwwr','wwrro','swrrw','hwlww','wrrls'],interval:4.1,doors:8},
  {name:'Đảo chiều UV',tip:'Bật UV rồi bắn hai khóa đỏ trên mỗi trụ. Hạ Alpha trong lúc UV sáng.',groups:['twwrw','awwwl','rwwrr','wwlor','rtwwl','hrwwr','orwlr','wswrr','ttwlrr','rrwwlh'],interval:5.15,doors:8,uv:true},
  {name:'The Hive',tip:'Dụ The Hive lao vào trụ tím. Bắn lõi vàng để ngắt tiếng gọi đàn.',groups:['q'],interval:0,doors:8,final:true}
].map(schedule);
const last=coreWaves.at(-1);
const guards=hivePhases.map(p=>p.guards).join('');
last.threats=[...new Set([...last.threats,...Array.from(guards,c=>codes[c])])];
last.maxAdds=guards.length;

// Round the running total, so small groups keep their share of a wave's
// reinforcements. Only repeat ordinary enemies, never a boss or a Hive call.
function reinforce(groups,factor){
  let seen=0;
  return groups.map(group=>{
    let extra='';
    for(const code of group){
      if(types[codes[code]].boss)continue;
      seen++;
      if(Math.round(seen*factor)-Math.round((seen-1)*factor)>1)extra+=code;
    }
    return group+extra;
  });
}
export function wavePlan(wave,level){
  const interval=wave.interval*level.interval;
  const formation=wave.beaconPack?beaconPacks(interval,Math.round(wave.beaconPack*level.count)):
    {interval,groups:reinforce(wave.groups,level.count)};
  const plan={...wave,...formation,total:formation.groups.join('').length};
  // Keep live limits separate from the scheduled headcount.
  const dock=waves.includes(wave);
  plan.liveLimit=dock?({hard:14,nightmare:18}[level.id]??12):12;
  plan.spawnSpacing=dock?({hard:.32,nightmare:.24}[level.id]??.38):.38;
  if(wave.final){
    plan.guards=reinforce(hivePhases.map(p=>p.guards),level.count);
    plan.maxAdds=plan.guards.join('').length;
  }
  return plan;
}
export const stages=[
  {id:1,exitScore:'outbreak-dock.mp3',waveBonus:150,entryBonus:0,name:'DOCK 07',layout,gates,waves,boss:'brute',verdict:'Đã rời DOCK 07'},
  {id:2,exitScore:'outbreak-station.mp3',waveBonus:200,entryBonus:1500,name:'STATION',layout:stationPlans[0],gates:stationGates[0],
    waves:metroWaves,boss:'butcher',verdict:'Đã lên tàu đi GREENHOUSE'},
  {id:3,exitScore:'outbreak-greenhouse.mp3',waveBonus:300,entryBonus:2500,name:'GREENHOUSE',layout:glasshouse,gates:[[0,-21],[-21,-8],[21,-8],[-21,9],[21,9],[-10,21],[10,21],[0,21]],
    waves:gardenWaves,filmModels:['hive'],boss:'alpha',verdict:'Đã mở đường xuống HIVEMIND'},
  {id:4,exitScore:'outbreak-victory.mp3',waveBonus:400,entryBonus:4000,name:'HIVEMIND',layout:core,gates:[[0,-22],[-23,-9],[23,-9],[-23,11],[23,11],[0,23],[-11,-23],[11,-23]],
    waves:coreWaves,boss:'hive',verdict:'Đã tiêu diệt The Hive'}
];
for(const stage of stages){
  stage.enemies=[...new Set(stage.waves.flatMap(w=>w.threats))];
  stage.models=[...new Set([...stage.enemies.map(id=>types[id].model||id),...(stage.filmModels??[])])];
  stage.total=stage.waves.reduce((n,w)=>n+w.total,0);
}

// Impact frames are authored in each GLB. The same distances drive combat,
// telegraphs and bot decisions. Cleave uses the heading locked at wind-up.
export const attacks={
  HiveCall:{duration:2.42,impact:1.1858,color:0xffbf35},
  Charge:{duration:1.32,impact:.7392,reach:1.6,color:0xff4729},
  Quake:{duration:2.04,impact:1.2444,radius:9,color:0xff9f2e},
  GroundSlam:{duration:1.62,impact:.9882,radius:4.1,color:0xff6126},
  AcidSpit:{duration:1.27,impact:.7112},
  Leap:{duration:1.29,impact:.9804,reach:2.3,color:0xff9c26},
  Ambush:{duration:.95,impact:.703,reach:1.18,color:0xe06aff},
  Pounce:{duration:.83,impact:.6142},
  Rupture:{duration:1.59,impact:.8109,radius:3.65,color:0xd4f84a},
  Shriek:{duration:1.78,impact:.8188,radius:10.5,color:0xc691ff},
  Cleave:{duration:1.51,impact:.8456,radius:4.8,halfAngle:Math.PI*.36,color:0xff4b24},
  Roar:{duration:1.94,impact:.9894,radius:12,color:0xffae37}
};
