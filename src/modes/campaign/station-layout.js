// STATION · the ticket hall stays accessible as the service wings and transfer bay open.
export const hall=[
    ...[-15,-5,5,15].flatMap(z=>[-5.6,5.6].map(x=>[x,z,1.55,1.55,6.4,'pillar'])),
    [-6,-10,3.6,2.4,2.72,'kiosk'],[6,10,3.6,2.4,2.72,'kiosk'],
    [6,-10,3.2,1.5,1.98,'locker'],[-6,10,3.2,1.5,1.98,'locker'],
    [-5.6,0,1.5,3,2.12,'locker'],[5.6,0,1.5,3,2.12,'locker'],
    [-2.7,-18,2.65,1.6,2.12,'locker'],[3,18,2.65,1.6,2.12,'locker'],
    ...[-1,1].flatMap(sign=>[-11,11].map(z=>[sign*14.4,z,3.2,14,3.44,'train']))
];

export const serviceRooms=[-1,1].flatMap(k=>[
  [k*24,-4.26,3.2,1.42,2.6,'power'],
  [k*20.2,2.7,1.75,2.45,2.23,'rack'],
  [k*26,1.9,1.5,1.8,1.01,'rack']
]);
export const transfer=[
  [-5.9,-35.3,2.45,1.15,1.35,'panel'],
  [-8.4,-29,2.8,1.5,2.15,'rack'],
  [-11,-36,1.5,1.5,6.4,'column'],
  [2.75,-36.75,1.5,1.5,6.4,'column']
];
export const gates=[
  [-16,0,.22,6,6.4,'door'],[16,0,.22,6,6.4,'door'],
  [0,-24,9,.22,6.4,'door'],[4.5,-32,.22,6,6.4,'door']
];
export const partitions=[
  ...[-1,1].flatMap(k=>[
    [16*k,-13.5,.22,21,6.4,'partition'],[16*k,13.5,.22,21,6.4,'partition'],
    [10.25*k,-24,11.5,.22,6.4,'partition']
  ]),
  [4.5,-26.5,.22,5,6.4,'partition'],[4.5,-37.5,.22,5,6.4,'partition']
];
const block=(x,z,w,d)=>[x,z,w,d,6.4,'locked'];
const posts=[
  [[0,4],[-3.2,1.2],[3.2,1.2],[0,7.6]],
  [[0,7],[-2.6,6],[2.6,6],[0,10]],
  [[0,16],[-2,15],[2,15],[0,19]],
  [[0,-27],[-2,-26],[2,-26],[0,-25]]
];
export const stationPlans=posts.map((spawns,i)=>{
  const w=i?29:16,d=i>1?40:24;
  const walls=[...hall,...partitions.slice(0,6)];
  if(i===0)walls.push(...gates.slice(0,2));
  if(i>=1){
    walls.push(...serviceRooms);
    for(const k of [-1,1])walls.push(block(k*22.5,14.5,13,19),block(k*22.5,-(d+5)/2,13,d-5));
  }
  if(i<2)walls.push(gates[2]);
  if(i>=2){
    walls.push(...transfer,...partitions.slice(6),block(0,32,58,16),block(12,-32,8,16));
    if(i===2)walls.push(gates[3],block(6.25,-32,3.5,16));
  }
  return {bounds:[w,d],roof:[0,0,2*w,2*d,6.85,6.4],spawns,walls};
});
const entries=[[0,-23],[-15,0],[15,0],[0,23],[-15,-21],[15,21]];
const wings=[[0,-23],[-28,0],[28,0],[0,23],[-15,-21],[15,21]];
const north=[[0,-39],[-15,-30],[15,0],[0,23],[-15,-21],[15,21]];
export const stationGates=[entries,wings,north,[north[0],north[1],[-14,-39],north[4],[0,2],[12,-21]]];
const task=(id,x,z,label,seconds,icon)=>({id,x,z,label,seconds,icon});
export const stops={
  pass:task('pass',-6,-8.3,'Lấy thẻ điều độ',.7,'pass'),
  reader:task('reader',6,8.3,'Quét thẻ',2,'reader'),
  A:task('A',-24,-3,'Đóng cầu dao A',6,'bolt'),
  B:task('B',24,-3,'Đóng cầu dao B',6,'bolt'),
  drone:task('drone',0,13,'Khởi động drone',1.5,'drone'),
  socket:task('socket',0,-32,'Trạm tiếp pin',0,'bolt'),
  dispatch:task('dispatch',-5.9,-34.15,'Gọi tàu',2,'signal'),
  train:task('train',6.82,-32,'Đi lên tàu',0,'train')
};
export const escortRadius=4,escortSeconds=32,trainSeconds=37;
