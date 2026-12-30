// Server grants are stored in career, outside the importable save and shop.
export const hiveSkins=[['ak','AK-47'],['p228','P228'],['dagger','Keris']].map(([weapon,name])=>({
  id:'hive-'+weapon,weapon,name:'The Hive - '+name,model:'The-Hive-'+name,
  image:'assets/textures/The-Hive-'+name+'.webp'
}));
const day=86400000;
export const giftLevels=['normal','hard','nightmare'];
export const giftLook={
  avatar:{name:'Avatar OUTBREAK',image:'assets/textures/outbreak/hive-avatar.webp'},
  frame:{name:'Khung OUTBREAK',image:'assets/textures/outbreak/hive-frame.svg'}
};
export function hasGift(expiry,now=Date.now()){
  return expiry==='permanent'||expiry>now;
}
export function expiresLabel(expiry,now=Date.now()){
  if(expiry==='permanent')return 'Vĩnh viễn';
  const remaining=expiry-now;
  if(!(remaining>0))return 'Đã hết hạn';
  const units=remaining>=day?[day,'ngày']:remaining>=3600000?[3600000,'giờ']:[60000,'phút'];
  return 'Còn '+Math.ceil(remaining/units[0])+' '+units[1];
}
export function expiryDate(expiry){
  return expiry==='permanent'?'Vĩnh viễn':new Date(expiry).toLocaleString('vi-VN',{
    day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'
  })+' (GMT+7)';
}
export const giftWindow=3*60*60*1000;
// Only unopened, timed draws need a deadline. Older accounts can still have
// untimed draws. Spend the earliest deadline first within each difficulty.
export function issueGift(career,level,finishedAt=Date.now()){
  const gifts=career.gifts??={};
  const count=gifts[level]??={issued:0,opened:0};
  count.issued++;
  const pending=gifts.pending??=[];
  pending.push({level,due:finishedAt+giftWindow});
  pending.sort((a,b)=>a.due-b.due);
}
export const giftDeadline=(gifts,level)=>gifts?.pending?.find(q=>q.level===level)?.due;
export function giftCount(gifts,level){
  const count=gifts?.[level];
  return count?count.issued-count.opened:0;
}
export function nextGift(gifts,preferred){
  const level=giftCount(gifts,preferred)>0?preferred:giftLevels.find(id=>giftCount(gifts,id)>0);
  return level?{level,ticket:gifts[level].opened+1}:null;
}
export function giftSkin(career,weapon,now=Date.now()){
  const gifts=career?.gifts,item=hiveSkins.find(s=>s.weapon===weapon);
  return item && gifts?.equipped?.[weapon]===item.id && hasGift(gifts.skins?.[item.id],now)?item:null;
}
export function selectGiftSkin(career,item,active,now=Date.now()){
  const gifts=career.gifts;
  if(!hiveSkins.includes(item) || !hasGift(gifts?.skins?.[item.id],now))throw Error('invalid skin');
  const selected=gifts.equipped??={};
  if(active)selected[item.weapon]=item.id;
  else delete selected[item.weapon];
}

// Percentages per coin amount, per portrait type and per weapon. The UI
// and Worker both expand this same table to individual outcomes.
const odds={
  normal:   [[30,16,4],[6,3,1],[6,2.5,1,.5]],
  hard:     [[16,17,6],[5,4,2],[6,4,2,1]],
  nightmare:[[7,12,9],[4,4,4],[5,5,4,2]]
};
export function giftTable(level,skins={}){
  const [coins,looks,weapons]=odds[level];
  const rows=[100,200,500].map((amount,i)=>({kind:'coins',amount,percent:coins[i]}));
  for(const kind of ['avatar','frame']){
    [3,7,14].forEach((days,i)=>rows.push({kind,days,percent:looks[i]}));
  }
  for(const item of hiveSkins){
    // A permanent duplicate becomes currency. Never shorten an existing lease.
    if(skins[item.id]==='permanent')rows[2].percent+=weapons.reduce((n,v)=>n+v,0);
    else [3,7,14,0].forEach((days,i)=>rows.push({kind:'skin',id:item.id,days,percent:weapons[i]}));
  }
  return rows;
}
export function drawGift(level,skins,roll){
  let threshold=roll*100;
  for(const row of giftTable(level,skins)){
    threshold-=row.percent;
    if(threshold<0)return row;
  }
  throw Error('invalid draw');
}

export function openGift(career,wallet,{level,ticket,slot},roll,now=Date.now()){
  const gifts=career.gifts;
  if(!giftLevels.includes(level)||!Number.isInteger(slot)||slot<1||slot>5||
     !giftCount(gifts,level)||ticket!==gifts[level].opened+1)throw Error('invalid ticket');
  const {kind,amount,id,days}=drawGift(level,gifts.skins,roll);
  const result={level,ticket,slot,kind,at:now};
  if(kind==='coins'){
    result.amount=amount;
    wallet.coins+=amount;
  }else{
    const look=career.look,skin=kind==='skin';
    const leases=skin?(gifts.skins??={}):(look.expires??={});
    const key=skin?id:kind;
    if(skin && gifts.equipped && !hasGift(leases[key],now)){
      const item=hiveSkins.find(s=>s.id===id);
      delete gifts.equipped[item.weapon];
    }
    const until=days?Math.max(now,leases[key]||0)+days*day:'permanent';
    leases[key]=until;
    if(skin)result.id=id;
    else if(!look.owned[kind].includes('outbreak'))look.owned[kind].push('outbreak');
    Object.assign(result,{days,until});
  }
  gifts[level].opened=ticket;
  const index=gifts.pending?.findIndex(q=>q.level===level);
  if(index>=0){
    gifts.pending.splice(index,1);
    if(!gifts.pending.length)delete gifts.pending;
  }
  gifts.last=result;
  return result;
}
