import {giftDefs,chest} from './gift-art.js';
import {giftLevels,giftCount,nextGift,giftTable,giftLook,hiveSkins,expiryDate,giftDeadline} from '../../core/outbreak-gifts.js';

const names={normal:'Thường',hard:'Khó',nightmare:'Ác Mộng'};
const total=gifts=>giftLevels.reduce((n,id)=>n+giftCount(gifts,id),0);
const numbers=[1,2,3,4,5];
const oddsText=p=>p.toLocaleString('vi-VN',{maximumFractionDigits:3})+'%';
const prizeArt=(kind,src)=>`<span class="giftArt ${kind}"><img src="${src}" alt=""></span>`;
function art(row){
  if(row.kind==='coins')return prizeArt('coins','coin.svg');
  if(row.kind==='skin')return prizeArt('skin',hiveSkins.find(i=>i.id===row.id).image);
  return prizeArt(row.kind,giftLook[row.kind].image);
}
function name(row){
  if(row.kind==='coins')return row.amount?row.amount+' xu':'Xu';
  return row.kind==='skin'?hiveSkins.find(i=>i.id===row.id).name:giftLook[row.kind].name;
}
const duration=row=>row.days?row.days+' ngày':'Vĩnh viễn';
function table(level,gifts){
  const groups=new Map();
  for(const prize of giftTable(level,gifts?.skins)){
    const key=prize.id??prize.kind;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(prize);
  }
  return Array.from(groups.values(),items=>{
    const first=items[0];
    return `<div class="giftOddsRow">${art(first)}<div><strong>${first.kind==='coins'?'Xu':name(first)}</strong>
      <div class="giftWeights">${items.map(item=>`<span>${item.amount?item.amount+' xu':duration(item)} <b>${oddsText(item.percent)}</b></span>`).join('')}</div></div>
      <strong>${oddsText(items.reduce((sum,item)=>sum+item.percent,0))}</strong></div>`;
  }).join('');
}

export function giftRoom({read,redeem,preview=false,sound=()=>{},onClose=()=>{}}){
  const box=document.createElement('dialog');
  box.className='giftRoom';
  box.setAttribute('aria-labelledby','giftHeadline');
  box.innerHTML=giftDefs+`<main>
    <div class="giftBar">
      <div class="giftLogo"><img src="shortfuse.png" alt="Shortfuse"><span>OUTBREAK</span></div>
      <div class="giftTools"><button class="giftRates">Tỷ lệ quà</button><button class="giftExit" aria-label="Đóng">✕</button></div>
    </div>
    <div class="giftContent"></div>
    <div class="giftFoot"><span class="giftCounter"></span><span class="giftHint"></span>
      <button class="giftHistory">Quà gần nhất</button></div>
    </main>`;
  document.body.append(box);
  const $=s=>box.querySelector('.'+s);
  const body=$('giftContent'),counter=$('giftCounter'),hint=$('giftHint');
  let selection,level,mode,busy=false,chosen,cycle=0,returnView;
  function footer(){
    const data=read(),count=total(data);
    counter.textContent=preview?'Bản thử · Không lưu vào tài khoản':count+' lượt chưa mở';
    $('giftHistory').hidden=!data?.last || mode!=='pick';
    $('giftRates').hidden=mode!=='pick';
    $('giftExit').hidden=preview && mode==='pick';
    hint.textContent=mode==='pick'&&chosen?'Chọn hòm bằng phím 1 – 5':'';
  }
  function paintLevel(id){
    level=id;
    box.dataset.level=id;
    counter.textContent='';
    footer();
  }
  function pick(preferred=level){
    const data=read();
    chosen=nextGift(data,preferred);
    selection=null;
    mode='pick';
    paintLevel(chosen?.level??preferred??'normal');
    const due=giftDeadline(data,level);
    const text=due?'Chọn trước '+expiryDate(due)+'. Hết giờ, hệ thống tự mở một hòm ngẫu nhiên.':
      'Mỗi lượt mở một hòm. Cả năm hòm có cùng tỷ lệ nhận quà.';
    body.innerHTML=`<div class="giftIntro">
      <div class="giftKicker"><i></i> Chiến dịch 01 <em>/</em> ${names[level]} <i></i></div>
      <h1 id="giftHeadline">${chosen?'Chọn <span>1</span> trong <span>5</span> hòm':'Hòm quà OUTBREAK'}</h1>
      <p>${chosen?text:'Vượt qua 4 màn và hạ The Hive để nhận một lượt mở hòm.'}</p>
      </div>
      <div class="giftShelf" role="group" aria-label="Chọn hòm">${numbers.map(n=>`
        <button class="giftPick" aria-pressed="false" aria-label="Hòm ${n}" ${chosen?'':'disabled'}>
          <span class="giftStage">${chest(n)}</span>
          <span class="giftNumber">0${n}</span>
        </button>`).join('')}</div>
      <div class="giftAction">
        <button class="giftOpen" ${chosen?'disabled':''}>${chosen?'Chọn một hòm':'Xem phần thưởng'}</button>
        <div class="giftStatus" role="status"></div>
      </div>`;
    const buttons=[...box.querySelectorAll('.giftPick')],action=$('giftOpen');
    buttons.forEach((button,i)=>button.onclick=()=>{
      if(busy||!chosen||mode!=='pick')return;
      selection=i+1;
      buttons.forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
      action.textContent='Mở hòm 0'+selection;
      action.disabled=false;
      sound('select');
    });
    action.onclick=chosen?submit:probabilities;
    const title=body.querySelector('h1');
    title.tabIndex=-1;
    if(box.open)title.focus({preventScroll:true});
    if(chosen && giftLevels.some(id=>id!==level&&giftCount(data,id))){
      hint.replaceChildren(...giftLevels.filter(id=>giftCount(data,id)).map(id=>{
        const b=document.createElement('button');
        b.textContent=names[id]+' · '+giftCount(data,id);
        b.setAttribute('aria-pressed',String(id===level));
        b.onclick=()=>{if(!busy&&mode==='pick')pick(id);};
        return b;
      }));
    }
  }
  function probabilities(){
    if(busy)return;
    returnView={level,selection};
    mode='rates';
    footer();
    body.innerHTML=`<div class="giftOdds"><div class="giftKicker">OUTBREAK</div>
      <h1 id="giftHeadline">Tỷ lệ nhận quà</h1>
      <div class="giftTabs">${giftLevels.map(id=>`<button>${names[id]}</button>`).join('')}</div>
      <div class="giftTable"></div>
      <p>Thời hạn được cộng dồn. Nếu đã sở hữu vĩnh viễn, tỷ lệ của skin đó chuyển sang 500 xu.</p>
      <button class="giftOpen">Quay lại</button></div>`;
    const tabs=[...body.querySelectorAll('.giftTabs button')];
    function show(id){
      tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(giftLevels[i]===id)));
      $('giftTable').innerHTML=table(id,read());
    }
    tabs.forEach((button,i)=>button.onclick=()=>show(giftLevels[i]));
    show(level);
    $('giftOpen').onclick=back;
    $('giftOpen').focus({preventScroll:true});
  }
  function back(){
    const view=returnView;
    pick(view?.level??level);
    if(view?.selection && chosen)box.querySelectorAll('.giftPick')[view.selection-1].click();
    returnView=null;
  }
  function reveal(row,history=false){
    mode=history?'history':'result';
    paintLevel(row.level);
    const more=total(read())>0;
    const coin=row.kind==='coins';
    const detail=coin?'Đã cộng vào ví':row.days?'Có hiệu lực đến '+expiryDate(row.until):'Đã thêm vào Kho đồ';
    body.innerHTML=`<div class="giftReveal ${row.days===0?'eternal':''}">
      <div class="giftKicker"><i></i> ${row.automatic?'Hệ thống đã tự mở':history?'Quà gần nhất':'Đã nhận quà'} <em>/</em> Hòm 0${row.slot} <i></i></div>
      <div class="giftDisplay">${art(row)}<span></span></div>
      <h1 id="giftHeadline">${name(row)}</h1>
      ${coin?'':`<strong class="giftDuration">${duration(row)}</strong>`}
      <p>${detail}</p>
      <div class="giftEnd"><button class="giftOpen">${history?'Quay lại':preview?'Mở thử tiếp':more?'Mở lượt tiếp':'Hoàn tất'}</button>
      ${!preview&&!coin?`<a href="${row.kind==='skin'?'./#inventory/'+hiveSkins.find(i=>i.id===row.id).weapon:'./#profile'}">${row.kind==='skin'?'Đến Kho đồ':'Trang cá nhân'} <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 14L14 2M3 2H14V13"/></svg></a>`:''}</div>
      </div>`;
    $('giftOpen').onclick=history?back:preview||more?()=>pick():()=>box.close();
    $('giftOpen').focus({preventScroll:true});
  }
  async function submit(){
    if(busy||!chosen||!selection)return;
    const attempt=++cycle,cmd={...chosen,slot:selection};
    busy=true;
    const button=$('giftOpen');
    button.disabled=true;
    button.textContent='Đang mở…';
    $('giftRates').disabled=$('giftHistory').disabled=true;
    const shelf=$('giftShelf');
    shelf.classList.add('committed');
    try{
      const prize=await redeem(cmd);
      if(!box.open||cycle!==attempt)return;
      if(!prize || prize.level!==cmd.level || prize.ticket!==cmd.ticket)throw Error('pending');
      box.querySelectorAll('.giftPick').forEach((el,i)=>el.setAttribute('aria-pressed',String(i+1===prize.slot)));
      shelf.classList.add('unlock');
      sound('open');
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        await new Promise(done=>setTimeout(done,940));
      if(box.open&&cycle===attempt)reveal(prize);
    }catch{
      if(!box.open||cycle!==attempt)return;
      $('giftStatus').textContent='Chưa xác nhận được quà. Kết nối lại rồi thử đồng bộ.';
      button.disabled=false;
      button.textContent='Thử đồng bộ';
      button.onclick=submit;
      mode='retry';
    }finally{
      if(cycle===attempt){
        busy=false;
        $('giftRates').disabled=$('giftHistory').disabled=false;
      }
    }
  }
  $('giftExit').onclick=()=>mode==='rates'||mode==='history'?back():box.close();
  $('giftRates').onclick=probabilities;
  $('giftHistory').onclick=()=>{
    if(!busy&&read()?.last){returnView={level,selection};reveal(read().last,true);}
  };
  box.onkeydown=e=>{
    if(mode==='pick'&&!busy&&chosen&&/^[1-5]$/.test(e.key)){
      e.preventDefault();
      box.querySelectorAll('.giftPick')[Number(e.key)-1].click();
      $('giftOpen').focus({preventScroll:true});
    }
  };
  box.oncancel=e=>{
    if(mode==='history'||mode==='rates'||preview){e.preventDefault();back();}
  };
  box.onclose=()=>{
    cycle++;busy=false;returnView=null;
    $('giftRates').disabled=$('giftHistory').disabled=false;
    body.replaceChildren();
    onClose();
  };
  return {open(preferred){
    if(box.open)return;
    pick(preferred);
    box.showModal();
    if(!chosen&&read()?.last?.automatic)reveal(read().last);
    body.querySelector('h1').focus({preventScroll:true});
  },refresh(){
    if(!box.open||busy||!chosen||!['pick','retry','rates'].includes(mode))return;
    const data=read();
    if(data?.[chosen.level]?.opened>=chosen.ticket){
      if(data.last?.automatic)reveal(data.last);
      else pick(level);
    }
  },get visible(){return box.open;}};
}
