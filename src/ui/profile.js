import {playerStorage} from '../cloud/storage.js';
const profileKey='shortfuse.name', poolKey='shortfuse.bots';
const memory=new Map();
function read(key) {
  try {return playerStorage.getItem(key);} catch {return memory.get(key);}
}
function save(key,value) {
  try {playerStorage.setItem(key,value);} catch {memory.set(key,value);}
}

export function cleanName(value) {
  return Array.from((value||'').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim()
    .replace(/\s+/gu,' ')).slice(0,16).join('').trim();
}
export const savedName=()=>cleanName(read(profileKey));

export function renameProfile(name){
  playerStorage.setItem(profileKey,name);
  window.dispatchEvent(new Event('shortfuse:refresh'));
}

export const botNames=[
  'Hải Âu','Rin','Bắp Rang','Kestrel','Mực Đen',
  'Koi','Gió Bấc','Echo','Cáo Nâu','Zin',
  'Nắng','Viper','Mèo Mun','Sora','Tí Lửa',
  'Lynx','Khoai','Mây Xám','Rook','Tôm Hùm',
  'Bão','Khan','Cà Phê','Nori','Sấm'
];

// Draw without replacement across both modes. Refill only after a full cycle.
export function nextBots(playerName,count=5) {
  const eligible=botNames.filter(n=>n.toLowerCase()!==playerName.toLowerCase());
  if(count>eligible.length) throw new RangeError('Too many bots');
  let queue=[];
  try {queue=JSON.parse(read(poolKey)||'[]');} catch {}
  queue=[...new Set(Array.isArray(queue)?queue:[])].filter(n=>eligible.includes(n));
  const names=[];
  while(names.length<count) {
    if(!queue.length) {
      queue=eligible.filter(n=>!names.includes(n));
      for(let i=queue.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [queue[i],queue[j]]=[queue[j],queue[i]];
      }
    }
    names.push(queue.pop());
  }
  save(poolKey,JSON.stringify(queue));
  return names;
}
