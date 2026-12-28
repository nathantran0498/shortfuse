export const missionReward=50;
export const missions={
  kills:{label:'Hạ gục',goal:50,unit:'mạng'},
  ultimate:{label:'Sử dụng Ultimate',goal:5,unit:'lần'},
  assists:{label:'Hỗ trợ hạ gục',goal:25,unit:'mạng'},
  spend:{label:'Tiêu tiền trong trận',goal:20000},
  wins:{label:'Thắng round',goal:20},
  bomb:{label:'Đặt hoặc gỡ bom',goal:10,unit:'lần'}
};
const ids=Object.keys(missions),slots=3;

export function validateMissions(list) {
  const seen=new Set();
  if(!Array.isArray(list) || list.length!==slots) throw new Error('Danh sách nhiệm vụ không hợp lệ.');
  return list.map(entry=>{
    const {id,progress}=entry??{};
    if(typeof id!=='string' || !Object.hasOwn(missions,id) || seen.has(id) ||
       !Number.isSafeInteger(progress) || progress<0 || progress>=missions[id].goal)
      throw new Error('Tiến độ nhiệm vụ không hợp lệ.');
    seen.add(id);
    return {id,progress};
  });
}

function draw(list,random) {
  const pool=ids.filter(id=>!list.some(task=>task.id===id));
  return {id:pool[Math.floor(random()*pool.length)],progress:0};
}
export function newMissions(random=Math.random) {
  const list=[];
  while(list.length<slots) list.push(draw(list,random));
  return list;
}

// Draw before removing the old card so neither it nor the two retained
// missions can appear in its place. Only subsequent events count for it.
export function advanceMission(list,id,amount=1,random=Math.random) {
  const i=list.findIndex(task=>task.id===id);
  if(i<0 || !Number.isSafeInteger(amount) || amount<1) return 0;
  const task=list[i];
  if(amount<missions[id].goal-task.progress) {
    task.progress+=amount;
    return 0;
  }
  list[i]=draw(list,random);
  return missionReward;
}
