// Item quantities belong to the campaign. Each agent has independent upgrade levels.
export const shopItems={
  grenade:{name:'Lựu đạn bộc phá',price:400,key:'4',capacity:1,hint:'Mang tối đa 1 quả. Nếu còn từ đợt trước, bạn cần dùng hết mới mua được quả mới. Chuột trái để ném. Nổ sau 1,25 giây chạm đất, gây 150 sát thương lên zombie trong bán kính 3,5 m.'},
  med:{name:'Túi cứu thương',price:300,key:'5',capacity:3,hint:'Mang tối đa 3 túi, kể cả túi còn từ đợt trước. Mỗi túi hồi ngay 60 HP, tối đa bằng giới hạn máu hiện tại.'},
  damage:{name:'Sát thương',prices:[650,1000,1800,3000,5250],hint:'Mỗi cấp tăng 20% sát thương trực tiếp.'},
  health:{name:'Máu',prices:[500,750,1250,2000,3750],hint:'Mỗi cấp tăng 30 HP tối đa và hồi ngay 30 HP.'},
  rapid:{name:'Tốc độ bắn',prices:[500,1250,3000],hint:'Mỗi cấp tăng 10% tốc độ bắn cho cả hai súng. Thời gian nạp đạn giữ nguyên.'},
  magazine:{name:'Đạn Dự Trữ',prices:[500,750,1250,2000,3750],hint:'Mỗi cấp tăng 10% sức chứa băng đạn của súng chính và súng phụ, tối đa 50%. Số viên được làm tròn theo sức chứa gốc. Đạn dự trữ vẫn vô hạn.'},
  fire:{name:'Đạn lửa',prices:[1250,3000,6000],hint:'Thiêu đốt trong 2 giây, gây 3 / 6 / 9 sát thương mỗi 0,5 giây. Bắn tiếp để làm mới thời gian cháy.'},
  blast:{name:'Đạn nổ',prices:[1250,3000,6000],hint:'Mỗi viên trúng đích gây thêm 5 / 10 / 15 sát thương lên mục tiêu và zombie trong bán kính 1,6 m.'}
};
export const upgrades=Object.keys(shopItems).filter(id=>shopItems[id].prices);
export const levels=()=>Object.fromEntries(upgrades.map(id=>[id,0]));
export function upgrade(p,id,delta=1){
  p.upgrades[id]+=delta;
  if(id==='health'){p.maxHP+=30*delta;p.hp+=30*delta;}
}

// The IDs are also used by the checkpoint whitelist. Keep them stable.
export const trait={gunner:59,medic:60,demolition:61,assassin:62,ghost:63,frenzy:64,magic:65};
export const lastCardId=Math.max(...Object.values(trait));
export const hasTrait=(p,id)=>!!p.cards?.some(c=>c.id===id);
export function supplyLimit(p,id){
  if(id==='grenade'&&hasTrait(p,trait.demolition))return 2;
  return shopItems[id]?.prices?.length??shopItems[id]?.capacity??0;
}
export const pistolScale=(p,slot)=>slot===2&&hasTrait(p,trait.frenzy) ? .6 : 1;

// The shop and the phase loader must agree on the weapons bots will draw.
export function squadPrimary(stage,wave,slot){
  return stage.id===1&&wave<2?'mp5':slot===2?'ak':'acr';
}

// Each bot plans one permanent upgrade per shop, then spends spare cash on supplies.
const plans=[
  ['damage','rapid','magazine','fire','health','blast'],
  ['health','blast','damage','rapid','fire','magazine'],
  ['fire','damage','blast','magazine','health','rapid']
];
function nextUpgrade(p,budget=Infinity){
  const plan=plans[p.slot-1];
  for(let i=0;i<plan.length;i++){
    const id=plan[(p.planStep+i)%plan.length],price=shopItems[id].prices[p.upgrades[id]];
    if(price&&price<=budget)return {id,price,next:p.planStep+i+1};
  }
}
function invest(p,plan){
  upgrade(p,plan.id);
  p.cash-=plan.price;
  p.planStep=plan.next;
}

export function equipBots(s){
  const wave=(s.stage.id-1)*4+s.wave;
  const w=s.wavePlan;
  const nextBonus=s.wave+1<s.stage.waves.length?s.stage.waveBonus:s.destination?.entryBonus??0;
  const horde=w.final||w.groups.some(g=>g.length>=4);
  for(const p of s.bots){
    if(p.lastShop===wave)continue;
    p.lastShop=wave;
    const buyItem=(id,reserve=0)=>{
      const cost=shopItems[id].price;
      if(p.cash-cost<reserve||p[id]>=supplyLimit(p,id))return;
      p[id]++;p.cash-=cost;
    };
    // Don't give up the last medkit to pay for an upgrade at low HP.
    if(!p.med&&p.hp<=p.maxHP*.52)buyItem('med');
    const plan=nextUpgrade(p);
    const invested=wave>0&&plan&&plan.price<=p.cash;
    if(invested)invest(p,plan);
    // Save for the next planned level, accounting for the guaranteed wave payout.
    const next=nextUpgrade(p);
    const reserve=!next||w.final?0:Math.max(0,next.price-(invested?nextBonus:0));
    const injured=p.hp<=p.maxHP*.73||p.maxHP-p.hp>=60;
    if(injured&&!p.med)buyItem('med',reserve);
    if(horde)buyItem('grenade',reserve);
    if(!p.med||((w.final||injured)&&p.med<2))buyItem('med',reserve);
    if(horde&&p.grenade===1&&hasTrait(p,trait.demolition))buyItem('grenade',reserve);
    // After stocking up for The Hive there's no later shop to save for.
    if(w.final){
      for(let extra=nextUpgrade(p,p.cash);extra;extra=nextUpgrade(p,p.cash))invest(p,extra);
    }
  }
}
