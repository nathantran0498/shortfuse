// BREACH • world metres, +Y up, decreasing Z follows the mission.
export const yard=-4.5, truckX=-2.6;
export const stops=[
  {id:'road',label:'Cổng an ninh',x:1.6,z:77,look:[-1.5,3.7,52]},
  {id:'relay',label:'Sân liên lạc',x:0,z:36,look:[0,3,14]},
  {id:'ops',label:'Phòng điều khiển',x:7.8,z:-11.8,look:[0,1.5,-17]},
  {id:'freight',label:'Bãi hàng',x:6,z:-34,look:[-1, -2,-54]}
];
export const devices=[
  ['truck','Cho xe qua trạm',truckX,71.4],['post','Mở cửa phụ',6.45,58.98],
  ['A','Tắt giám sát',-19,12.6],['B','Ngắt tiếp viện',19,12.6],
  ['link','Kết nối máy trạm',0,-14.5],['shutter','Đổi cửa chắn',3.3,-15],
  ['lift','Thang nâng',0,-26],['tunnel','Mở cửa hầm',4.85,-72.15]
];
export const building=(x,z)=>Math.abs(x)<=14&&z>=38&&z<=52 || Math.abs(x)<=17&&z<=2&&z>=-30;
export function level(x,z,elevator=0){
  if(z<-30)return yard;
  if(z<=-22.5&&Math.abs(x)<=5.25)return elevator;
  if(x>=-23&&x<=-15&&z>=6&&z<=32)return Math.min(1,(32-z)/6,(z-6)/4)*1.4;
  return 0;
}
export const roofs=[
  [0,45,28,14,6.5],[0,-10.25,34,24.5,6.2],[0,-26.25,10.5,7.5,5.9],
  [0,-81,10,14,1.5],[-19,-53,6,32,-1.1],[19,-53,6,32,-1.1],
  [19,9.4,9,5,5.2],[-19,9.4,9,5,6.6]
];
export function overhead(x,z){
  let h=Infinity;
  for(const [cx,cz,w,d,y] of roofs)if(Math.abs(x-cx)<w/2&&Math.abs(z-cz)<d/2)h=Math.min(h,y);
  return h;
}
// Solids share their dimensions with the renderer. The fifth field is the
// world-space top, as expected by the Shortfuse arena visibility test.
const blocks=[];
function block(x,z,w,d,h,kind,bottom=level(x,z)){
  blocks.push([x,z,w,d,h+bottom,kind,bottom]);
}
function span(a,b,z,d,h,k,bottom=0){block((a+b)/2,z,b-a,d,h,k,bottom)}
block(0,82,29,1,4,'edge');
for(const s of [-1,1]){
  block(s*14.45,67,.9,30,3,'fence');
  block(s*14.45,45,.9,14,6.5,'shell');
  block(s*16.5,38,22,1,6.5,'shell');
  block(s*27.5,20,1,36,4,'fence');
  block(s*15.75,2,24.5,1,8,'shell');
  block(s*17.5,-10.25,1,24.5,7,'shell');
  block(s*11.5,-22.5,12.5,1,10.7,'shell',yard);
  block(s*5.75,-26.25,1,7.5,10.5,'shell',yard);
  block(s*17.75,-30,25,1,13,'shell',yard);
  block(s*30.5,-52,1,44,5,'fence');
  block(s*17.25,-74,25.5,1,12,'shell',yard);
  block(s*5,-81,.8,14,6,'shell',yard);
}
// Lamp bases and gantry legs in the playable area.
for(const s of [-1,1]){
  block(s*12,54,.47,.47,10.5,'footing');
  block(s*26,-31,.47,.47,14.3,'footing');
  block(s*26,-73,.47,.47,14.3,'footing');
  for(const z of [-60,-57.6])block(s*23.35,z,1.17,1.18,12.82,'footing');
}
block(0,-88,11,1,7,'edge',yard);
span(-14,-6.5,52,1,7,'shell');span(1.3,8,52,1,7,'shell');span(11.4,14,52,1,7,'shell');
block(5.45,55.25,4.45,5.5,3.55,'booth');
for(const x of [-11,11]){
  block(x,46,4,4.4,3.5,'cargo');
  block(x,40,3.4,2.3,2.45,'cargo');
}
for(const [x,z] of [[-10,60],[-7.9,76],[6.8,70],[11.5,65],[-11,70],[6,35],[-6,33],[1,23],[8,16],[-6,10],[0,-37],[-10,-43],[10,-64],[-11,-69],[11,-36]])block(x,z,3.4,1.04,1.095,'barrier');
for(const s of [-1,1]){
  block(s*19,8.85,8.2,4.4,4.7,'station',s<0?1.4:0);
  block(s*19,11.38,1.6,.72,1.3,'console',s<0?1.4:0);
  block(s*11.2,18,4,10,3,'container');
  block(s*9.5,29,4,4.5,2.3,'cargo');
  block(s*13.25,6.5,4.8,5,10.5,'tower');
  block(s*12,-5.1,7,1.25,2.18,'rack');
  block(s*5.45,-7.6,1,5.6,4.5,'interior');
  block(s*13.5,-10.4,7,1,6.2,'interior');
  block(s*5.8,-16.6,1.35,3.1,1.22,'ops');
  block(s*12.7,-17.1,1.5,5.4,2.4,'rack');
  block(s*15.9,-16.65,1.1,7,2.5,'rack');
  for(const z of [-43,-54,-65]){
    block(s*15.95,z,1.35,3.8,4.35,'pier');
    block(s*22.1,z,1.15,5.6,4.35,'pier');
  }
  for(const z of [-41,-59])block(s*26.4,z,4,11,3.4,'container');
  block(s*10.8,-52,2.9,5.8,3.2,'pier');
  block(s*7,-62,2.5,2.6,2,'cargo');
  block(s*5,-43,2.9,2.5,1.55,'cargo');
}
for(const x of [-23,-15]){
  block(x,18.25,.23,17.5,2.29,'rail',0);
  block(x,29.25,.24,5,1.25,'rail',0);
}
// High service housings break the fire line from the left gallery.
block(-17.42,19.7,3.64,1.48,3.05,'junction',1.4);
block(-21.52,25.4,2.35,1.6,2.8,'junction',1.4);
block(18.7,25,4,7.8,2.7,'container');
block(24,19.5,2.6,2.6,1.95,'cargo');
block(0,15,5,4.4,2.38,'cargo');
block(0,-10.4,12,1,6.2,'glass');
block(0,-16,4.5,1.7,1.25,'ops');
block(3.3,-16,.85,.8,1.19,'console');
block(5,-73.25,1,.79,1.25,'console');
export const walls=blocks;
export const doors={
  main:[truckX,52,7.8,.44,5.8],side:[9.7,52,3.4,.44,3.45],control:[0,2,7,.55,5],
  west:[-8,-10.4,4,.42,4.5],east:[8,-10.4,4,.42,4.5],
  front:[0,-22.5,10.5,.32,4.8],rear:[0,-30,10.5,.44,4.8],tunnel:[0,-74,9,.55,5.3]
};
export const gateBase=id=>['rear','tunnel'].includes(id)?yard:0;
export function movable({closed=[],truck=67,boss=true}={}){
  const list=closed.map(id=>{const [x,z,w,d,h]=doors[id],lo=gateBase(id);return [x,z,w,d,lo+h,'gate',lo]});
  list.push([truckX,truck,2.97,7.45,3.73,'truck',0]);
  if(boss)list.push([0,-54,4.88,7.44,yard+3.77,'boss',yard]);
  return list;
}
export function breachLayout(opts={}){
  return {bounds:[31,88],walls:[...walls,...movable(opts)],ground:(x,z)=>level(x,z,opts.elevator),
    overhead,spawns:[[1.6,77],[3.1,78],[0,78],[-1.4,77]],patrol:stops.map(p=>[p.x,p.z])};
}
