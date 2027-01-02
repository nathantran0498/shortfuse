// Metres. Train space stays inertial, track and scenery move towards positive Z.
export const cars=['','Đầu máy','Toa điện','Máy chủ','Sàn hàng','Kho giáp','Hậu vệ'];
export const spacing=18, deck=2.42, roof=3.56;
export const center=n=>(n-1)*spacing;
export const missions=[
  ['panel',-19,4.42,78,'Mở khóa điều độ','Buồng kính tầng trên'],
  ['switch',-8,1.1,80,'Bẻ ghi đường 02','Cần ghi cạnh đường ray'],
  ['bridge',-5.83,1.16,88.28,'Hạ cầu nối','Tời cạnh toa 06'],
  ['board',-.4,1.3,90,'Rời ga','Bước lên toa 06'],
  ['safety',1.91,1.28,71,'Nhả chốt an toàn','Trong khoang 05'],
  ['uncouple',-1.88,1.18,60,'Tách toa 05 và 06','Qua vạch trắng trên 04'],
  ['decode',0,1.35,36,'Gắn bộ giải mã','Giữa toa máy chủ'],
  ['reserve',1.88,1.37,42,'Chuyển nguồn dự phòng','Dấu tròn cuối toa'],
  ['main',-1.88,1.37,30,'Nối lại nguồn chính','Dấu tam giác đầu toa'],
  ['key',0,1.42,36,'Rút khóa định tuyến','Khe đọc trên máy chủ'],
  ['route',0,1.35,-5.66,'Chuyển tuyến','Bàn lái trong toa 01'],
  ['arrival',0,1.5,-4,'Trở về ga kiểm tra','Kết thúc khảo sát']
];
export const entrances=[[-12,0,103,-18,3.5,78],[-.65,0,96.6,0,1.25,82],[.25,0,44,0,1.44,34],[.2,0,60,13,4,44],[0,0,4,0,1,-10]];
export const phaseIndex=i=>i<4?0:i<6?1:i<10?2:i<11?3:4;
export const phaseStart=[0,4,6,10,11];
export const ladders=[94,68];
export const roofAccess=(x,z)=>Math.abs(x)<1.18&&ladders.some(a=>Math.abs(a-z)<1.21);
const inside=(n,l,h)=>n>=l&&n<=h;
// Return the height of walkable space, or null beyond its safety boundary.
export function ground(x,z,step,up=false){
  if(up)return step>=4&&step<6&&inside(z,63.9,98.1)&&Math.abs(x)<2.08?roof:null;
  if(step<4){
    if(inside(x,-27.64,-5.3)&&inside(z,59,108)){
      if(x< -24&&inside(z,67,93)){
        if(x< -26.79||x> -24.78)return null;
        return -1.7*Math.min(1,(z-67)/6,(93-z)/6);
      }
      if(inside(x,-23.9,-16.1)&&inside(z,74,84))return 3.2;
      if(inside(x,-21.52,-18.48)){
        if(inside(z,84,92))return (92-z)*.4;
        if(inside(z,66,74))return (z-66)*.4;
      }
      return 0;
    }
    if(step<3)return null;
    if(inside(z,88.94,91.06)&&inside(x,-5.4,0))return 0;
  }
  const lead=step<4?83:step===4?63.8:step<6?45.65:step<10?27.7:-7.25;
  if(!inside(z,lead,step<6?98.04:62.13))return null;
  const mid=Math.round(z/spacing),within=Math.abs(z-spacing*mid);
  const extent=within>7.97?1.09:mid===3?2.08:z< -4.85?1.72:1.99;
  return Math.abs(x)<extent?0:null;
}
export function allowed(x,z,step,up,blocks){
  const h=ground(x,z,step,up);
  if(h==null)return false;
  return up||!blocks.some(([a,b,w,d,base])=>Math.abs(base-h)<.5&&Math.abs(x-a)<w/2+.29&&Math.abs(z-b)<d/2+.29);
}
