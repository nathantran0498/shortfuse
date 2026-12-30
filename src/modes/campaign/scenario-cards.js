import {runRandom} from '../../core/checkpoint.js';
import {agents} from '../../agents/agents.js';
import {wording} from './scenario-card-copy.js';
import {shopItems,upgrades,upgrade,trait} from './scenario-kit.js';

// Numeric IDs are the stable zero-based indices in the illustrated collection.
const families=[
  {name:'Ném phát nổ',tint:'#ffb268',skills:'ScoutQ VitraC MythC SpeareQ CodaC MiroC WardenC BrumaC',cards:[
    [0,'Nổ Phụ','Sát thương'],
    [1,'Bẫy nhiệt','Giữ đường'],
    [2,'Sức hút','Gom đàn'],
    [3,'Ném chuẩn','Hồi chiêu']
  ]},
  {name:'Đổi vị trí',tint:'#6debd9',skills:'MythE SpeareE VitraE SutureE',cards:[
    [4,'Vững tay','Bắn súng'],
    [5,'Tiếp đạn','Bắn súng'],
    [6,'Sóng đáp','Thoát vây'],
    [7,'Rút lui an toàn','Sinh tồn']
  ]},
  {name:'Ngắt đòn',tint:'#c6a0ff',skills:'ScoutQ VitraC MythC SpeareQ SpeareX AmoreC CodaC CodaX SutureQ WardenX',cards:[
    [8,'Đòn bồi','Sát thương'],
    [9,'Hụt đà','Giữ đường'],
    [10,'Phản công','Đồng đội'],
    [11,'Cắt nhịp','Sinh tồn']
  ]},
  {name:'Giữ chân',tint:'#8ccfff',skills:'DuneC BrumaC BrumaE WardenC WardenE MiroX AmoreE',cards:[
    [12,'Trọng lực','Sát thương'],
    [13,'Đứt đội hình','Giữ đường'],
    [14,'Bắn tập trung','Đồng đội'],
    [15,'Cọc mốc','Trinh sát']
  ]},
  {name:'Che tầm nhìn',tint:'#7cddfd',skills:'BastionE BrumaE BrumaX DuneQ DuneE DuneX AmoreE AmoreX SpeareC',cards:[
    [16,'Khói ăn mòn','Sát thương'],
    [17,'Dấu xuyên màn','Trinh sát'],
    [18,'Cửa thoát','Cơ động'],
    [19,'Đón đầu','Giữ đường']
  ]},
  {name:'Phát hiện',tint:'#e5d589',skills:'ScoutC ScoutE ScoutX MiroE CodaE SutureQ SutureX AmoreC VitraX WardenE WardenX',cards:[
    [20,'Điểm yếu','Bắn súng'],
    [21,'Lan tín hiệu','Trinh sát'],
    [22,'Thưởng săn','Hồi chiêu'],
    [23,'Bám dấu','Đồng đội']
  ]},
  {name:'Thiết bị canh gác',tint:'#ffad94',skills:'ScoutE MiroQ SutureC CodaE AmoreC WardenQ WardenE',cards:[
    [24,'Chốt nổ','Sát thương'],
    [25,'Đèn báo','Trinh sát'],
    [26,'Kíp dự phòng','Hồi chiêu'],
    [27,'Trạm tiếp sức','Đồng đội']
  ]},
  {name:'Tự cường hóa',tint:'#8fe29e',skills:'BastionQ VitraQ MythQ MythX AmoreQ',cards:[
    [28,'Bền bỉ','Sinh tồn'],
    [29,'Dư lực','Bắn súng'],
    [30,'San sẻ','Đồng đội'],
    [31,'Hồi phục','Sinh tồn']
  ]},
  {name:'Tuyến phòng thủ',tint:'#a1c5ff',skills:'BastionC SutureC WardenE',cards:[
    [32,'Hầm trú','Sinh tồn'],
    [33,'Tuyến lửa','Sát thương'],
    [34,'Điểm tựa','Bắn súng'],
    [35,'Rào thứ hai','Giữ đường']
  ]},
  {name:'Tia và sóng quét',tint:'#ffa777',skills:'ScoutX SutureQ BrumaQ SpeareX VitraX CodaX WardenX',cards:[
    [36,'Xuyên phá','Sát thương'],
    [37,'Chớp thời cơ','Bắn súng'],
    [38,'Dội âm','Giữ đường'],
    [39,'Rạn giáp','Đồng đội']
  ]},
  {name:'Đánh lạc hướng',tint:'#eb9aff',skills:'CodaQ SutureX',cards:[
    [40,'Mồi nổ','Sát thương'],
    [41,'Âm vang','Giữ đường'],
    [42,'Săn theo đàn','Trinh sát'],
    [43,'Đánh úp','Bắn súng']
  ]},
  {name:'Điều khiển từ xa',tint:'#74dbf5',skills:'ScoutC MiroE',cards:[
    [44,'Canh lưng','Sinh tồn'],
    [45,'Quay lại','Cơ động'],
    [46,'Chi viện','Đồng đội'],
    [47,'Kích sóng','Sát thương']
  ]},
  {name:'Kỹ năng cơ bản',tint:'#81e4cc',skills:'basic',cards:[
    [48,'Luân phiên','Hồi chiêu'],
    [49,'Cấp cứu','Đồng đội'],
    [50,'Đạn dự phòng','Bắn súng'],
    [51,'Sát cánh','Đồng đội']
  ]},
  {name:'Chiêu cuối',tint:'#ffd473',skills:'ultimate',cards:[
    [52,'Tái vũ trang','Hồi chiêu'],
    [53,'Hào khí','Đồng đội'],
    [54,'Diệt trùm','Sát thương'],
    [55,'Dồn hỏa lực','Đồng đội']
  ]},
  {name:'Tiện ích',tint:'#ffcb61',skills:'utility',cards:[
    [56,'Tiếp tế','Kinh tế','Nhận ngay $2.500 để mua trang bị, vật phẩm hoặc nâng cấp trong chiến dịch này.'],
    [57,'Nâng cấp kép','Chỉ số','Nhận 2 nâng cấp ngẫu nhiên. Tăng 1 bậc cho mỗi loại trong 2 loại khác nhau chưa đạt trần. Giữ đến hết chiến dịch.'],
    [58,'Hồi phục toàn diện','Sinh tồn','Hồi đầy máu theo mức tối đa hiện tại và trang bị đủ 50 giáp. Không tiêu hao túi cứu thương.']
  ]},
  {name:'Drone',tint:'#ff9855',skills:'utility',cards:[
    [trait.gunner,'Drone Khai Hoả','Sát thương','Drone tự bắn kẻ địch gần nhất trong bán kính 3,5 m. Mỗi phát gây 2 sát thương, cách nhau 0,33 giây.']
  ]},
  {name:'Drone',tint:'#60f5ce',skills:'utility',cards:[
    [trait.medic,'Drone Trợ Thủ','Đồng đội','Khi sẵn sàng, drone tự hồi 2 HP mỗi 0,5 giây cho bạn và đồng đội trong bán kính 3,5 m. Vùng hồi máu kéo dài 5 giây, sau đó hồi chiêu 45 giây.']
  ]},
  {name:'Bộc phá',tint:'#ffa368',skills:'utility',cards:[
    [trait.demolition,'Nâng Cấp Lựu Đạn','Sát thương','Mang tối đa 2 lựu đạn bộc phá. Lựu đạn nổ ngay khi chạm đất, gây 225 sát thương (+50%) trong bán kính 4,5 m.']
  ]},
  {name:'Cận chiến',tint:'#ff8391',skills:'utility',cards:[
    [trait.assassin,'Bản Năng Sát Thủ','Sinh tồn','Tăng 50% sát thương cận chiến. Mỗi lần hạ gục kẻ địch bằng vũ khí cận chiến, bạn hồi 5 HP.']
  ]},
  {name:'Hoả lực',tint:'#8acbff',skills:'utility',cards:[
    [trait.ghost,'Băng Đạn Ma','Bắn súng','Tăng ngay 1 bậc Đạn Dự Trữ. Mỗi lần hạ gục kẻ địch có 15% cơ hội hồi 20% sức chứa băng đạn của súng đang cầm.'],
    [trait.frenzy,'Xả Đạn Điên Cuồng','Bắn súng','Súng lục không cần nạp đạn. Mỗi phát bắn từ súng lục gây ít hơn 40% sát thương.']
  ]},
  {name:'Kỹ năng',tint:'#cfacff',skills:'utility',cards:[
    [trait.magic,'Ma Lực Linh Động','Hồi chiêu','Mỗi mạng hạ gục có 10% cơ hội giảm 0,5 giây hồi chiêu của một kỹ năng ngẫu nhiên. Dùng chiêu cuối để hồi ngay các kỹ năng thường.']
  ]}
];

const sample=(items,rng)=>items[Math.min(items.length-1,Math.floor(rng()*items.length))];
const availableStats=p=>upgrades.filter(id=>p.upgrades[id]<shopItems[id].prices.length);
const compatible=(family,hero,key)=>family.skills==='basic'?key!=='X':
  family.skills==='ultimate'?key==='X':family.skills.split(' ').includes(hero+key);
const library=new Map();
export function agentCards(hero){
  if(library.has(hero))return library.get(hero);
  const cards=[];
  for(const [group,{name,tint,skills,cards:entries}] of families.entries()){
    const keys=skills==='utility'?[null]:['Q','C','E','X'].filter(k=>compatible({skills},hero,k));
    for(const key of keys)for(const [id,title,style,utility] of entries){
      const skill=key?key+' - '+agents[hero][key].name:null;
      const body=key?wording(id,hero,key,agents[hero][key].name):utility;
      cards.push(Object.freeze({id,title,style,body,skill,key,agent:hero,group,family:name,tint}));
    }
  }
  library.set(hero,Object.freeze(cards));
  return cards;
}
export function dealCards(p,rng=Math.random,remaining=[]){
  const pool=agentCards(p.hero).filter(c=>{
    if(p.seenCards.has(c.id))return false;
    if(c.id===trait.ghost)return p.upgrades.magazine<shopItems.magazine.prices.length;
    if(c.id===57)return availableStats(p).length>=2;
    if(c.id===58)return p.hp<p.maxHP||p.armor<50;
    if(!c.key)return true;
    if(p.hero==='Warden'&&c.key==='Q'&&remaining.length&&!remaining.some(st=>st.enemies.includes('spitter')))return false;
    return p.cards.filter(o=>o.key===c.key).length<2;
  });
  const pick=items=>{
    const family=sample([...new Set(items.map(o=>o.group))],rng);
    return sample(items.filter(o=>o.group===family),rng);
  };
  const skills=pool.filter(c=>c.key);
  const primary=skills.filter(c=>c.key!=='X'&&c.group!==12);
  const first=pick(primary.length?primary:skills.filter(c=>c.key!=='X'));
  const other=skills.filter(c=>c.key!==first.key&&c.group!==first.group&&c.style!==first.style);
  const utility=pool.filter(c=>!c.key);
  return [first,utility.length&&rng()<.25?sample(utility,rng):pick(other)];
}
function botChoice(s,p,choices,rng){
  const value=c=>{
    let score=rng()*2+(p.castCounts[c.key]||0)*.18;
    if(c.id===58)return p.hp<p.maxHP*.45?5:.6;
    if(c.id===57)return 2.4;
    if(c.id===trait.medic&&s.party.some(q=>q.hp<q.maxHP*.7))score+=1.2;
    if(c.id===trait.demolition&&p.grenade)score+=.8;
    if(c.id===trait.magic&&p.kit.X>=agents[p.hero].X.max-1)score+=.7;
    if(c.id===56)return p.cash<1200?2:.6;
    if(c.style==='Sinh tồn'&&p.hp<p.maxHP*.66)score+=1.4;
    if(c.style==='Đồng đội'&&s.party.some(q=>q.hp<=0))score+=1;
    const stage=s.phase==='cards'?s.stage:s.destination;
    if(stage.id===4&&['Sát thương','Bắn súng','Đồng đội'].includes(c.style))score+=1.1;
    if(s.party.some(q=>q.cards.some(o=>o.id===c.id)))score-=1;
    return score;
  };
  return value(choices[1])>value(choices[0])?1:0;
}
export function awardCard(p,c,rng){
  if(c.id===56)p.cash+=2500;
  if(c.id===57){
    const ids=availableStats(p);
    const a=sample(ids,rng),b=sample(ids.filter(id=>id!==a),rng);
    for(const id of [a,b])upgrade(p,id);
    c={...c,body:'Đã tăng 1 bậc cho '+shopItems[a].name+' và '+shopItems[b].name+'. Giữ đến hết chiến dịch.',stats:[a,b]};
  }
  if(c.id===58)Object.assign(p,{hp:p.maxHP,armor:50,armorTier:'heavy'});
  if(c.id===trait.medic)p.medicCycle=0;
  if(c.id===trait.ghost&&p.upgrades.magazine<shopItems.magazine.prices.length)upgrade(p,'magazine');
  p.cards.push(c);
}
export function cardDraft(s,stages,rng){
  let offers;
  for(const p of s.party)Object.assign(p,{cards:[],seenCards:new Set(),castCounts:{}});
  function offer(){
    const stage=s.phase==='cards'?s.stage:s.phase==='won'?s.destination:null;
    if(!stage||s.me.cards.length>=stages.length)return null;
    if(!offers){
      if(s.runId)rng=runRandom(s.runId,'cards'+stage.id);
      offers=s.party.map(p=>dealCards(p,rng,stages.slice(stage.id-1)));
    }
    return offers[0];
  }
  function commit(choice){
    if(choice===undefined&&!offers)choice=0; // Headless runs take the first skill card.
    if(![0,1].includes(choice)||!offer())return false;
    for(const p of s.party){
      const pair=offers[p.slot];
      const pick=p.slot?botChoice(s,p,pair,rng):choice;
      for(const c of pair)p.seenCards.add(c.id);
      if(!p.hp)p.hp=Math.ceil(p.maxHP/2);
      awardCard(p,pair[pick],rng);
    }
    offers=null;return true;
  }
  return {offer,commit};
}
