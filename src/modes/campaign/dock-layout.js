// DOCK 07, in metres. Geometry, navigation, skill targeting and the HUD all
// consume this plan. Don't edit the shared walls when a particular run advances.
export const beaconSeconds=60;
const fuelSeconds=7.5;
export const fuelTimeText=String(fuelSeconds).replace('.',',')+' giây';
const yard=[
  [-9,-6,3,7,3],[9,-6,3,7,3],[-10,8,7,3,3],[10,8,7,3,3],
  [-3.7,-11,3.5,2,2.1],[4.2,-11,3.5,2,2.1],[-14,1,2.6,2.6,2.3],[14,1,2.6,2.6,2.3],
  [-5.5,2,2,2,1.95],[5.5,2,2,2,1.95],[0,12,4,2,2.3],
  [10,-21,8,3,3],[-1,-23,3,5,2.65],
  // Walk-in dispatch cabin, open to the south.
  [-10,-22,8,.4,3.6,'cabin'],[-13.8,-19,.4,6,3.6,'cabin'],[-6.2,-19,.4,6,3.6,'cabin'],
  [-10,-21.15,3.5,1,1.25,'radio']
];
const service=[
  [-24,-19,3,8,3],[-30,-7,5,2.5,2.35],[-21,-2,3,7,3],[-26,5,3.5,3,2.2],
  [-21,12,5,3,2.5,'generator'],[-29,17,6,3,3]
];
const rail=[
  [-10,21,3,5,2.7],[0,18,4,2,2.3],[7,24,8,3,3],[13,18,3,2.6,2.2],
  [29,21,6,3,2.6],[18.5,16,2,1.4,1.4,'winch']
];
const pier=[
  [20,3,4,3,2.15],[29,-1,3,6,2.65],[19,-12,3,5,2.75],[30,-17,4,3,2.1],
  [25,-11,2.2,2.2,4.7,'beacon'],[21,-21,3,2,1.85]
];
const partitions=[
  [-16,-20,.6,16,6],[-16,6,.6,24,6],[-16,26,.6,4,6],
  [-14,14,4,.6,6],[5,14,22,.6,6],[16,-7,.6,42,6],
  [18,10,4,1.4,5],[32,10,4,1.4,5]
].map(b=>[...b,'partition']);
// The last door is the actual load under the gantry.
export const doors=[
  {wave:1,box:[-16,-9,.6,6,5,'door'],name:'02   POWER'},
  {wave:2,box:[-16,21,.6,6,5,'door'],name:'03   CRANE'},
  {wave:2,box:[-9,14,6,.6,5,'door'],name:'03   CRANE'},
  {wave:3,box:[25,10,10,2.6,3.35,'door'],name:'04   PIER'}
];
const checkpoints=[
  [[0,4],[-3.2,1.2],[3.2,1.2],[0,7.6]],
  [[-13,-9],[-13,-6],[-13,-12],[-11.8,-10.4]],
  [[-20,21],[-22,19],[-22,23],[-24,21]],
  [[25,14],[22,15],[28,15],[25,17.6]]
];
export const spawners=[
  [[0,-17],[-14.8,-4],[14.8,-4],[-5,12],[5,12]],
  [[-32,-25],[-32,2],[-19,-23],[-31,23],[-13,-9]],
  [[32,15],[15,26],[-5,26],[31,26],[-8,11]],
  [[25,9],[17.5,-5],[32.6,-8],[17.5,-24],[32,-23]]
];
const walls=[...yard,...service,...rail,...pier,...partitions];
const cabin=[-10,-19,8.4,6.6,3.92,3.6];
export const dockPlans=checkpoints.map((spawns,wave)=>{
  // Solid locked zones also prevent a blink or a remote deploy into the next area.
  const locks=[];
  if(wave<1)locks.push([-25,0,18,56]);
  if(wave<2)locks.push([9,21,50,14]);
  if(wave<3)locks.push([25,-9,18,38]);
  const overhangs=[cabin,...doors.filter(d=>d.wave<=wave).map(({box:[x,z,w,d,h]})=>[x,z,w,d,h+5,5])];
  return {
    bounds:[34,28],spawns,yaw:[0,Math.PI/2,-Math.PI/2,0][wave],overhangs,
    overhead(x,z){
      return overhangs.find(([cx,cz,w,d])=>Math.abs(cx-x)<w/2&&Math.abs(cz-z)<d/2)?.[5]??Infinity;
    },
    walls:[...walls,...doors.filter(d=>d.wave>wave).map(d=>d.box),...locks.map(b=>[...b,8,'locked'])]
  };
});
export const layout=dockPlans[0],gates=spawners[0];

const point=(id,x,z,label,seconds)=>({id,x,z,label,seconds});
export const stations={
  radio:point('radio',-10,-20,'Gửi tín hiệu SOS',3),
  fuelA:point('fuelA',-29,-17,'Lấy can A',.6),
  fuelB:point('fuelB',-30,10,'Lấy can B',.6),
  tankA:point('tankA',-19.17,9.8,'Nạp bình A',fuelSeconds),
  tankB:point('tankB',-22.83,9.8,'Nạp bình B',fuelSeconds),
  generator:point('generator',-21,9.8,'Khởi động máy phát',4),
  pinA:point('pinA',21,12,'Tháo chốt trái',1.2),
  pinB:point('pinB',29,12,'Tháo chốt phải',1.2),
  winch:point('winch',18.5,17.4,'Khởi động cần cẩu',2),
  beacon:point('beacon',25,-9.2,'Bật đèn hiệu',2),
  boat:point('boat',25,-26,'Lên thuyền',1)
};
