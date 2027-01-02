// Metres. +Y up, -Z deeper into the complex. All wings connect without teleporting.
export const halls=[
  ['Ga số 0','Hộ tống xe nguồn',[ -5,21,-2,12]],
  ['Giếng trời','Khám phá ba buồng mô phỏng',[0,-12,0,-24]],
  ['Kiểm định','Kiểm tra sương, rèm và sàn ướt',[0,-60,1,-74]],
  ['Gemini','Khảo sát cột chắn và ban công',[0,-98,0,-114]],
  ['NEXUS','Thang xuống lõi',[0,-132,0,-139]]
];
export const labs=[
  ['A','MOTION','Bước chân',-23,-24,Math.PI/2,0xffb446],
  ['B','ACOUSTICS','Giọng nói',23,-24,-Math.PI/2,0xff6589],
  ['C','OPTICS','Điểm mù',0,-47,0,0x51f5d3]
];
export const side=[-1,1],lanes=[-8,0,8];
export const cols=[[-5,-109,0],[5,-119,0],[5,-109,1],[-5,-119,1]];
// Retractable service bridges alongside the public access galleries.
export const shortcuts=[[-14,-29.3,4,2.96],[14,-29.3,4,2.96],[-5.3,-38,2.96,4]];
export const rooms=[
  [2,15,21.4,30],[0,-6,6,12],[0,-24,24,24],
  [-14,-24,4,6],[14,-24,4,6],[0,-38,6,4],
  ...labs.map(q=>[q[3],q[4],14,14]),
  [0,-57,6,6],[0,-74,26,28],[0,-92.5,6,9],[0,-134,6,6],[0,-140,10,8]
];
export function floor(x,z){
  if(Math.abs(x)>=9&&Math.abs(x)<=13&&z>=-122&&z< -106)return Math.min(3.6,(-106-z)*.3);
  return 0;
}
export const railPoints=[[ -7,17],[1.8,17],[1.8,5],[1.8,3.6]];
export function cart(t,branch){
  const pts=[railPoints[0],railPoints[1],[1.8+branch*5,13],[1.8+branch*5,9],railPoints[2],railPoints[3]];
  const u=Math.min(4.9999,t*5),i=Math.floor(u),[x,z]=pts[i],[a,b]=pts[i+1];
  return [x+(a-x)*(u-i),z+(b-z)*(u-i),Math.atan2(x-a,z-b)];
}
export const approaches=[
  {id:'power',x:-6.98,z:17,label:'Nối nguồn từ toa 01'},
  {id:'route',x:3.78,z:17,label:'Đổi hướng ghi'},
  {id:'breaker',x:4,z:2,label:'Đóng cầu dao chính'},
  ...labs.map(([id,name,title,x,z,yaw])=>({id,x,z,label:title})),
  ...lanes.map((x,i)=>({id:'mist'+i,x:x+2.54,z:-68,label:'Mở van phun sương'})),
  ...lanes.map((x,i)=>({id:'gate'+i,x:x-2.56,z:-79.5,label:'Nâng / hạ cửa'})),
  {id:'card',x:2.16,z:-87.4,label:'Xác thực thẻ'},
  {id:'pair',x:0,z:-114,label:'Mở buồng Gemini'},
  ...cols.filter(c=>c[2]).map(([x,z],i)=>({id:'lift'+i,x:x-1.85*Math.sign(x),z,label:'Nâng / hạ trụ'})),
  {id:'end',x:0,z:-142,label:'Khởi động thang máy'}
];
export const obstacles=[
  [-8.66,17,1.04,1.44],[0,-142,.91,.66],[1.65,-43.55,.57,.57],[3.658,-50.4,1.23,1.21],
  [7.35,-123.77,2.92,2.92],[-7.35,-123.77,2.92,2.92],
  ...side.map(s=>[14+s*.92,-24+s*2.48,.57,.57]),
  ...labs.flatMap(([id,name,title,x,z,a])=>side.map(s=>a?[x-3.72*Math.sign(a),z+s*6.58,3.14,.93]:[x+s*6.58,z-3.72,.93,3.14])),
  ...side.map(s=>[s*2.78,-6,.14,11.6]),
  [1.8,11,3.7,4.1],[4,2,1.48,1.12],[3.78,17,.65,.65],
  [-6.14,8,.1,15.7],[-6.14,24.3,.1,11.7],
  ...side.flatMap(s=>[[s*4,-74,.2,16]]),
  ...lanes.flatMap(x=>[[x+2.54,-68,.94,1.25],[x-2.56,-79.5,.68,.68]]),
  ...labs.flatMap(([id,name,title,x,z,a])=>[[x,z,2.46,2.46],...side.map(s=>a?[x+1.42*Math.sign(a),z+s*5.45,4.7,1.85]:[x+s*5.45,z+1.42,1.85,4.7])]),
  [2.16,-87.4,.8,.8],[0,-114,1.1,1.1],...cols.slice(2).map(([x,z])=>[x-1.85*Math.sign(x),z,.55,.55])
];
const box=(x,z,[a,b,w,l],pad)=>Math.abs(x-a)<w/2+pad&&Math.abs(z-b)<l/2+pad;
const within=(x,z,state)=>rooms.some(q=>box(x,z,q,.001))||Math.hypot(x,z+114)<17.82||
  shortcuts.some((q,i)=>state.armour?.[i]>.97&&box(x,z,q,.001));
export function walkable(x,z,state={}){
  const pad=.32;
  if(!side.every(s=>within(x+s*pad,z,state)&&within(x,z+s*pad,state)))return false;
  if(obstacles.some(o=>box(x,z,o,pad)))return false;
  if(Math.hypot(x,z+24)<4.87||Math.abs(x)>8.65&&Math.abs(x)<13.33&&z< -106&&z> -122.25&&
    (Math.abs(x)<9.3||Math.abs(x)>12.7||z< -121.65))return false;
  if(cols.some(([a,b,k],i)=>(!k||(state.post?state.post[i-2]<.96:!state.lowered?.[i-2]))&&Math.hypot(x-a,z-b)<1.55))return false;
  if(lanes.some((a,i)=>(state.closed?.[i]||state.gate?.[i]>.46)&&box(x,z,[a,-81,7.88,.22],pad)))return false;
  if((state.door??1)<.95&&Math.abs(z+88)<.49)return false;
  if(state.descent>.001 && z> -136.36)return false;
  if(z>0){
    if(Math.abs(z-1)<.69&&[-2.74,0,2.74].some(v=>Math.abs(v-x)<.6))return false;
    if(state.t!=null){
      const [a,b]=cart(state.t,state.branch);
      if(Math.hypot(a-x,b-z)<1.35)return false;
    }
  }
  return true;
}
export function move(p,x,z,state){
  const n=Math.max(1,Math.ceil(Math.hypot(x,z)/.074));
  for(let i=0;i<n;i++){
    if(walkable(p.x+x/n,p.z,state))p.x+=x/n;
    if(walkable(p.x,p.z+z/n,state))p.z+=z/n;
  }
}
