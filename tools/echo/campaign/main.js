import {supplies,card} from './quartermaster.js';
import {rankSquad,campaignReward} from '../../../src/modes/campaign/campaign-payout.js';
import {campaignXP} from '../../../src/core/career.js';
import {stage as transit} from '../transit/play.js';
import {stage as mirage} from '../mirage/play.js';
import {stage as nexus} from '../nexus/play.js';
import {launch} from '../breach/play-app.js';
import {agents} from '../../../src/agents/agents.js';
import {kit,guide} from '../../../src/modes/campaign/echo-kit.js';
import {campaign,attach,advance,draft,restore,defaultTeam,maps,levels,bonus,boundary,defeat} from '../../../src/modes/campaign/echo-campaign.js';

const live=typeof ECHO_LIVE!=='undefined'&&ECHO_LIVE?window.echoSession:null;
const stages=[null,transit,mirage,nexus];
const core=['Arsenal','Hands','WeaponDriver','Trooper','Engineer','Sentry','Marksman','Wasp','Specter','Bulwark'];
const extras=[['Sentinel'],['Juggernaut','Griffin'],['Juggernaut','Alpha','Beta'],['Juggernaut','Replica','Architect']];
const roster=Object.keys(kit).sort();
const saveKey='shortfuse.echo.offline.entry.v2';
const read=()=>{
  try{
    const run=restore(localStorage.getItem(saveKey));
    if(!run)localStorage.removeItem(saveKey);
    return run;
  }catch{return null}
};
function persist(run){
  if(live)return run?live.save(run):true;
  try{
    if(!run)localStorage.removeItem(saveKey);
    else localStorage.setItem(saveKey,JSON.stringify({time:Date.now(),run}));
    return true;
  }catch{return false} // Some file:// profiles disallow storage.
}
function script(name){
  if(live){
    if(!MODEL_URLS[name])throw Error('Thiếu model '+name);
    PACK[name]=MODEL_URLS[name];
    return;
  }
  return new Promise((ok,fail)=>{
    const tag=document.createElement('script');
    tag.src='data/'+name+'.js';
    tag.onload=()=>{tag.remove();ok()};
    tag.onerror=()=>{tag.remove();fail(Error('Thiếu data/'+name+'.js. Hãy giải nén cả thư mục.'))};
    document.head.appendChild(tag);
  });
}
function skills(hero){
  return 'QCEX'.split('').map((k,i)=>'<div><b>'+k+'　'+agents[hero][k].name+(i===3?' · '+agents[hero].X.max+' điểm':'')+'</b><br>'+guide[kit[hero][i]]+'</div>').join('');
}
const face=(hero,card=false)=>'<img alt="" src="'+MEDIA[hero+(card?'Card':'')]+'">';
function route(n){
  return '<div class="route">'+maps.map((m,i)=>'<span class="'+(i<n?'past':i===n?'now':'')+'">'+(i<n?'✓':'0'+(i+1))+'　'+m+'</span>').join('')+'</div>';
}
function table(g){
  return '<table><tr><th>Đặc vụ</th><th>Hạ gục</th><th>Sát thương</th></tr>'+
    [...rankSquad(g.party)].map(p=>'<tr><td>'+p.hero+(p.id?'':'　•　Bạn')+'</td><td>'+p.kills+'</td><td>'+Math.round(p.damage).toLocaleString('vi-VN')+'</td></tr>').join('')+'</table>';
}
function flow({show,button,actions,load,reset,play,shop,paint,release}){
  let team=[...defaultTeam],slot=0,level=0,run,offers,arrival=false,game,stamp=0;
  let initialized=false;
  function select(){
    if(live){
      if(initialized){live.exit();return}
      initialized=true;team=live.team;level=live.level;
      if(live.run){run=live.run;enter()}else start();
      return;
    }
    const hero=team[slot],resume=read();
    show('selection','<div class="assembly"><header><div><small>SHORTFUSE　 /　 CHIẾN DỊCH</small><h1>ECHO</h1></div>'+route(0)+'</header>'+
      '<div class="choose"><section><h3>01　/　Đội hình</h3><div class="slots">'+team.map((h,i)=>
        '<button data-slot="'+i+'" aria-pressed="'+(slot===i)+'">'+face(h)+'<span>'+(i?'AI 0'+i:'BẠN')+'<strong>'+h+'</strong></span></button>').join('')+'</div>'+
      '<h3>02　/　Chọn đặc vụ cho '+(slot?'AI 0'+slot:'bạn')+'</h3><div class="faces">'+roster.map(h=>
        '<button data-hero="'+h+'" aria-pressed="'+(h===hero)+'">'+face(h)+'<span>'+h+'</span>'+(team.includes(h)?'<i>'+(team.indexOf(h)?'0'+team.indexOf(h):'★')+'</i>':'')+'</button>').join('')+'</div>'+
      '<h3>03　/　Độ khó</h3><div class="modes">'+levels.map((l,i)=>'<button data-diff="'+i+'" aria-pressed="'+(level===i)+'">'+l+'</button>').join('')+'</div></section>'+
      '<aside>'+face(hero,true)+'<div><small>'+agents[hero].role+'</small><h2>'+hero+'</h2><div class="abilities">'+skills(hero)+'</div></div></aside></div>'+
      '<footer><div><b>4 màn　•　16 pha</b><br>Chọn một ô đội hình rồi chọn đặc vụ. Chọn trùng sẽ đổi chỗ.</div>'+
      (resume?button('continue','Tiếp tục　·　'+maps[resume.stage]+'　·　Đợt '+(resume.resume?.phase||1)+'　/　'+resume.party[0].hero):'')+button('begin',resume?'Lượt mới':'Bắt đầu chiến dịch　 →',true)+'</footer></div>',true);
  }
  function start(){
    run=campaign(team,level);game=null;offers=draft(run);
    show('draft',route(0)+'<small>'+team[0]+'　/　TRANG BỊ KHỞI ĐẦU</small><h2>Chọn 1 thẻ nâng cấp</h2>'+
      '<p>Giữ tới hết chiến dịch. Mỗi lần chuyển màn bạn chọn thêm một thẻ.</p><div class="grid chips">'+
      offers[0].map((key,i)=>card(team[0],key,i,maps[0])).join('')+'</div>'+button('squad','Quay lại'),true);
  }
  async function enter(){
    const n=run.stage,stage=stages[n];
    arrival=true;game=null;offers=null;
    stage?.level?.(run.level);
    show('load',route(n)+'<h2>'+maps[n]+'</h2><div class="load"><div id="percent"></div></div><p id="progress">Đang chuẩn bị bản đồ…</p>',true);
    try{
      const names=run.party.map(p=>p.hero);
      await load(stage,names,async()=>{
        for(const key of Object.keys(PACK))delete PACK[key];
        await Promise.all([...core,...extras[n],...names,names[0]+'Arms'].map(script));
      });
      persist(run);stamp=performance.now();
      if(run.defeat){
        game.party.forEach((p,i)=>{for(const k of ['damage','kills','saves'])p[k]=run.defeat.scores[i][k]});
        game.mode='failed';game.s.status=run.defeat.status;result(game);
      }else ready();
    }catch(err){
      console.error(err);
      show('problem','<h2>Chưa tải được màn</h2><p id="problem"></p>'+actions(button('again','Thử lại',true),button('squad','Về đội hình')));
      document.getElementById('problem').textContent=err.message;
    }
  }
  function ready(){
    const {me}=game;
    show('title',(stages[run.stage]?.intro||'<small>01　/　HELIOS　·　ĐÈO TUYẾT</small><h1>BREACH</h1><p>Đột nhập trạm kiểm soát, cắt liên lạc và mở đường xuống nhà ga.</p>')+
      '<div class="crew">'+game.party.map(p=>'<div>'+face(p.hero)+p.hero+'</div>').join('')+'</div>'+
      '<p>'+levels[run.level]+'　/　'+me.gun.toUpperCase()+'　·　Sát thương '+me.upgrades.damage+'/5　·　$'+me.money+'</p>'+
      '<p>'+me.chipNames.join('　/　')+'</p>'+actions(button('deploy',arrival?'Mở tiếp tế　 →':'Vào trận　 →',true),button('help','Điều khiển'))+
      (live?'':'<div class="line">Chơi thử ngoại tuyến　·　Không ghi vào hồ sơ chính thức</div>'));
    paint(.016);
    document.body.dataset.ready=String(run.stage+1);
  }
  function result(g){
    const win=g.mode==='won',n=run.stage;
    if(win&&n<3){
      offers=draft(g);
      show('draft',route(n+1)+'<small>'+maps[n]+'　/　HOÀN THÀNH　 ·　 +$'+bonus(n+1)+'</small><h2>Chọn 1 thẻ nâng cấp</h2>'+
        '<p>Hiệu lực tới hết chiến dịch. Mỗi đồng đội tự chọn một thẻ.</p><div class="grid chips">'+
        offers[0].map((key,i)=>card(g.me.hero,key,i,maps[n+1])).join('')+'</div>'+table(g),true);
      return;
    }
    if(win){if(live)live.settle(g,true);else persist(null)}
    else if(!run.defeat){run.defeat=defeat(g);persist(run)}
    const count=win?4:n,place=rankSquad(g.party).indexOf(g.me)+1;
    const sum=campaignReward(g.me.damage,place,count),xp=campaignXP(g.me.damage,place,count);
    show('results',route(win?4:n)+'<small>ECHO　/　'+levels[run.level]+'</small><h2>'+(win?'Hoàn thành chiến dịch':g.s.status==='timeout'?'Hết thời gian tự hủy':'Tổ đội đã bị hạ')+'</h2>'+
      '<p>'+(win?nexus.outcome(g):'Chơi lại sẽ khôi phục đội hình và trang bị lúc bắt đầu '+maps[n]+'.')+'</p>'+table(g)+
      '<p><b>'+(win?'Hoàn thành':'Nếu kết thúc')+'　·　'+sum.total+' xu　·　'+xp+' XP</b>'+(live?'':'<br>Ước tính ngoại tuyến, không cộng vào tài khoản.')+'</p>'+
      actions(...(win?[]:[button('restart','Chơi lại '+maps[n],true)]),button('finish',win?(live?'Về chiến dịch':'Chọn đội mới'):'Kết thúc lượt',win))+'<p>Thống kê của cả chiến dịch'+(live?'':'　·　Bản thử ngoại tuyến')+'</p>',true);
  }
  function click(b){
    const {slot:i,hero,diff,chip,do:action}=b.dataset;
    if(i!==undefined){slot=+i;select();return true}
    if(hero){
      const other=team.indexOf(hero);
      if(other>=0)team[other]=team[slot];
      team[slot]=hero;select();return true;
    }
    if(diff!==undefined){level=+diff;select();return true}
    if(b.dataset.return){game.buy(b.dataset.return,true);shop();return true}
    if(chip!==undefined&&offers){
      run=advance(run,game||run,offers,+chip);persist(run);enter();return true;
    }
    switch(action){
      case 'begin':
        if(read())show('replace','<h2>Bắt đầu lượt mới?</h2><p>Mốc đầu màn của lượt đang dở sẽ bị xóa.</p>'+actions(button('replace','Bắt đầu lượt mới',true),button('squad','Quay lại')));
        else start();
        break;
      case 'replace':start();break;
      case 'again':enter();break;
      case 'continue':
        run=read();if(!run){select();break}
        team=run.party.map(p=>p.hero);level=run.level;enter();break;
      case 'deploy':
        game.mode='shop';game.openStore(true);shop();
        break;
      case 'next':
        run.resume=boundary(game,game.s.phase+Number(!arrival));
        persist(run);
        game.leaveShop(arrival);
        play(arrival&&game.s.phase===1?'intro':'live');arrival=false;break;
      case 'title':ready();break;
      case 'retry':case 'restart':
        delete run.resume;delete run.defeat;persist(run);arrival=true;reset();ready();break;
      case 'suspend':
        if(!persist(run)){
          show('problem','<h2>Trình duyệt chặn lưu mốc</h2><p>Hãy tiếp tục trong cửa sổ này để giữ tiến trình.</p>'+actions(button('resume','Tiếp tục',true)));
          break;
        }
        game=null;release();select();break;
      case 'finish':if(live&&game.mode!=='won')live.settle(game,false);persist(null);game=null;release();select();break;
      case 'squad':select();break;
      default:return false;
    }
    return true;
  }
  function store(){
    const phase=game.s.phase+Number(!arrival);
    if(!arrival&&run.resume?.phase!==phase){run.resume=boundary(game,phase);persist(run)}
    return supplies(game,phase,button);
  }
  return {select,click,result,skills,store,get arrival(){return arrival},attach(g){game=attach(g,run)},
    refresh(){if(!live&&performance.now()-stamp>60000){persist(run);stamp=performance.now()}}};
}
launch(null,flow);
