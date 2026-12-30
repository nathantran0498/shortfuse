export const nestGlyphs={
  footprint:'M3 8C2 1 9 1 9 7v5H4zM5 15h4v2H6zM15 11c0-7 7-7 6 0l-1 4h-5zM15 18h4l-1 3h-3z',
  vent:'M3 21V4h18v17M6 8h12M6 12h12M6 16h12M9 20h6',
  strand:'M4 3q13 1 5 9t5 9M10 3q13 1 5 9t5 9M7 7l9 1M6 16l9 1',
  cleaver:'M3 14l8-11 10 7-6 8-8-6m1 2-5 7-2-2 4-6M16 10l1 1',
  coil:'M10 2H6v15H4v4h16v-4h-2V2h-4m0 2-5 7h6l-5 7',
  lock:'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4M12 14v3',
  hive:'M12 2l9 5v10l-9 5-9-5V7zM12 7l4 5-4 5-4-5zM3 7l5 5m8 0 5-5'
};
export const nestSigns=['Cửa tiếp viện','Dây nuôi','Mạch điện UV','Trung tâm tổ'];
function gauges(d){
  return '<div class="nestCoils">'+d.towers.map(q=>{
    const ready=q.charge===2&&!q.timer;
    const state=ready?'Sẵn sàng':q.timer?Math.ceil(q.timer)+' s':q.charge+'/2';
    return '<span class="'+(ready?'live':'')+'">Trụ '+q.sign+'<b>'+state+'</b></span>';
  }).join('')+'</div>';
}
// Keep the spatial lesson visible before the boss picks a target, including
// when the first attack is baited by a teammate rather than the player.
function formation(d){
  const g=d.guide,chop=d.wave===1;
  const node=(icon,label,kind)=>'<span class="'+kind+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+
    nestGlyphs[icon]+'"/></svg>'+label+'</span>';
  const enemy=node(chop?'cleaver':'hive',chop?'Butcher':'The Hive','enemy');
  const player=node('footprint',g?.ally||'Bạn','bait');
  const goal=node(chop?'strand':'coil',chop?'Dây nuôi':'Trụ '+(g?.goal?.sign||'UV'),'goal');
  const row=chop?[enemy,goal,player]:[enemy,player,goal];
  return '<div class="baitRow">'+row.join('<i aria-hidden="true">→</i>')+'</div>';
}

function instruction(d){
  const g=d.guide,chop=d.wave===1;
  switch(g?.state){
    case 'place':return chop?'Đến dấu chân bên kia dây. Chờ Butcher giơ đao.':'Đến dấu chân, quay lưng về trụ '+g.goal.sign+'. Chờ vệt đỏ.';
    case 'ready':return chop?'Đúng vị trí · Né khi quạt đỏ hiện ra.':'Đã thẳng hàng · Né khi vệt đỏ xuất hiện.';
    case 'ally':return g.ally+' đang bị nhắm. Yểm trợ từ bên hông.';
    case 'dodge':return g.goal?'Đã khóa hướng · Né ngay!':'Tránh vùng đỏ, rồi dụ lại.';
    case 'clear':return g.ally?'Giữ khoảng cách, yểm trợ '+g.ally+'.':g.goal?'Đã né · Giữ khoảng cách.':'Đứng ngoài vùng đỏ.';
    case 'blocked':return chop?'Kéo Butcher ra chỗ trống gần dây.':'Kéo boss ra xa trụ để lấy đà.';
    case 'cooling':return 'Chờ trụ nạp lại. Giữ khoảng cách với boss.';
    default:return chop?'Để dây nằm giữa bạn và Butcher. Né khi thấy quạt đỏ.':
      'Đứng giữa boss và trụ tím. Né ngang khi vệt đỏ xuất hiện.';
  }
}

export function nestTask(s,key){
  const d=s.nest;
  if(d.done)return {icon:'clear',title:'Dọn sạch khu vực',hint:'Viện binh từ cửa '+d.openVent.side+' · Còn '+s.remaining+' địch'};
  if(!d.wave&&d.order)return {icon:'vent',title:'Khóa cửa '+d.order.side,count:d.sealed.size,
    bar:d.order.held/d.order.seconds,stat:d.worker?.hero||'Đồng đội',hint:'Yểm trợ đồng đội tại bảng điện.'};
  if(!d.wave)return {icon:'vent',title:'Khóa hai cửa',count:d.sealed.size,
    hint:'Giữ <kbd>'+key('KeyF')+'</kbd> hoặc giao bot bằng <kbd>'+key('KeyG')+'</kbd> tại bảng điện. Cửa còn lại sẽ đón viện binh.'};
  if(d.wave===1){
    const count=2-d.wires.length;
    if(d.axe)return {icon:'cleaver',title:'Nhặt đao Butcher',hint:'Đi qua đao để nhặt, rồi đến gần dây nuôi.',count};
    if(d.carrier&&d.carrier!==s.me){
      const q=d.wires.find(q=>q.operator===d.carrier);
      if(q)return {icon:'cleaver',title:'Cắt dây nuôi',count,stat:d.carrier.hero,bar:q.held/q.seconds,hint:'Yểm trợ đồng đội cắt dây.'};
    }
    if(d.carrier)return {icon:'cleaver',title:'Cắt dây nuôi',count,hint:d.carrier===s.me?
      'Giữ <kbd>'+key('KeyF')+'</kbd> cạnh dây trong 3 giây.': 'Bảo vệ '+d.carrier.hero+' khi cắt dây.'};
    return {icon:'strand',title:'Dụ Butcher chém dây',count,danger:d.guide?.state==='dodge',
      gauges:formation(d),hint:instruction(d)};
  }
  const extra={gauges:gauges(d)};
  if(d.wave===2){
    const title=d.needsLight?'Đảo chiều UV':d.alphaKilled?'Hai trụ đã nạp':'Hạ Stalker Alpha';
    const hint=d.proof?'Đang phóng xung thử':d.lock?'Bắn khóa đỏ '+d.lock.label.slice(-2):
      s.uv.active?'Tập trung bắn Stalker và Alpha!':s.uv.cooldown?'Chờ máy UV hồi lại.':'Bước lên máy UV '+(s.uv.index?'B':'A')+' để lộ mục tiêu.';
    return {...extra,icon:'uv',title,hint:hint+(d.alphaKilled?' · Đã hạ Alpha':'')};
  }
  const b=d.boss;
  const calling=b?.action?.name==='HiveCall'&&!b.action.fired;
  if(d.guide?.locked||!d.storm&&!calling&&!b?.coreOpen&&!b?.callAt&&b?.action?.name!=='Quake'){
    return {icon:'hive',title:'Hạ The Hive',danger:d.guide?.state==='dodge',
      gauges:extra.gauges+formation(d),hint:instruction(d)};
  }
  const hint=d.storm?'Rời dải tổ ong trước khi phát nổ.':calling?'Bắn lõi, làm choáng hoặc áp chế để ngắt gọi đàn.':
    b?.coreOpen?'Lõi mở · Tập trung hỏa lực!':b?.callAt?'Chuẩn bị ngắt gọi đàn · Cửa '+d.openVent.side+'.':
      'Rời vòng cam hoặc nhảy đúng lúc dậm đất.';
  return {...extra,icon:'hive',title:'Hạ The Hive',danger:calling||!!d.storm,hint};
}
