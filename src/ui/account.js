import {closeSession,onlineMessage} from '../cloud/session.js';
import {uid,readCache} from '../cloud/storage.js';
import {activate,disconnect,firebase,request,status,sync,takeRemote} from '../cloud/sync.js';
import {cleanName,savedName,renameProfile} from './profile.js';
import {browserProfile,fileProfile} from '../cloud/migration.js';
import {progress} from '../core/campaign-progress.js';

const messages={
  online:onlineMessage,
  'auth/invalid-credential':'Kiểm tra lại email và mật khẩu.',
  'auth/invalid-email':'Địa chỉ email chưa hợp lệ.',
  'auth/email-already-in-use':'Email đã có tài khoản. Hãy đăng nhập hoặc đặt lại mật khẩu.',
  'auth/weak-password':'Hãy chọn mật khẩu mạnh hơn, tối thiểu 6 ký tự.',
  'auth/too-many-requests':'Đã thử quá nhiều lần. Vui lòng thử lại sau.',
  'auth/popup-closed-by-user':'Bạn đã đóng cửa sổ Google.',
  'auth/popup-blocked':'Cho phép cửa sổ bật lên để đăng nhập Google.',
  'auth/unauthorized-domain':'Tên miền này chưa được thêm vào Firebase.',
  'auth/operation-not-allowed':'Phương thức đăng nhập này chưa được bật.',
  auth:'Vui lòng đăng nhập lại bằng đúng tài khoản.',
  forbidden:'Kiểm tra xác minh email và tên miền kết nối.',
  conflict:'Máy khác đã lưu tiến trình mới hơn. Bản trên máy này vẫn được giữ riêng.',
  invalid:'Máy chủ từ chối bản cập nhật. Dữ liệu trên máy vẫn được giữ.',
  offline:'Chưa kết nối được máy chủ. Tiến trình sẽ được gửi lại khi có mạng.',
  wrong:'Tài khoản khác đang hoạt động. Hãy đăng xuất trước khi chuyển.',
  pending:'Đang chờ đồng bộ',saving:'Đang đồng bộ…',saved:'Đã lưu trực tuyến',
  loading:'Đang kết nối…',
  file:'Không đọc được bản lưu. Hãy chọn tệp JSON cũ của Shortfuse.',
  size:'Tệp quá lớn. Hãy chọn bản lưu Shortfuse tối đa 256 KB.'
};
const el=id=>document.getElementById(id);
const modes={login:'Đăng nhập',signup:'Tạo tài khoản',reset:'Quên mật khẩu',verify:'Xác minh email',
  first:'Hồ sơ đầu tiên',select:'Chọn bản lưu',confirm:'Kiểm tra bản lưu',retry:'Kết nối hồ sơ',
  create:'Tạo hồ sơ mới',rename:'Đổi tên trong game',profile:'Tài khoản',resolve:'Chọn bản lưu'};
export function setupAccount(session){
  const dialog=el('account'),form=el('credentials'),create=el('createProfile');
  const {email,password}=form.elements,alias=create.elements.alias;
  let mode,user,local,pending,allowImport=false,busy=false;
  const picker=el('saveFile');
  const summary=save=>save.wallet.coins.toLocaleString('vi-VN')+' xu · '+save.wallet.owned.length+' skin · '+save.history.length+' trận đã lưu';
  function feedback(text='',error=false){
    el('accountFeedback').textContent=text;
    el('accountFeedback').toggleAttribute('data-error',error);
  }
  function update(){
    if(!uid)return;
    el('profile').dataset.sync=status;
    el('profile').title=messages[status];
    const notice=el('syncNotice');
    notice.hidden=!uid || !['offline','auth','conflict','invalid','forbidden'].includes(status);
    if(!notice.hidden)notice.textContent=messages[status];
    if(mode!=='profile')return;
    const time=readCache()?.updatedAt;
    el('accountNote').textContent=savedName()+' · '+messages[status]+
      (time?' · Lưu lần cuối '+new Date(time).toLocaleString('vi-VN'):'');
    el('syncNow').textContent=['conflict','invalid'].includes(status)?'Xử lý bản lưu':status==='auth'?'Đăng nhập lại':'Đồng bộ ngay';
    const names={normal:'Thường',hard:'Khó',nightmare:'Ác Mộng'};
    el('cloudProgress').textContent=Object.entries(progress()).map(([k,v])=>
      'OUTBREAK · '+names[k]+' · '+v.wave+'/16 đợt · '+v.wins+' lần thắng').join('\n');
  }
  function show(next,note=''){
    mode=next;
    el('accountTitle').textContent=modes[mode];
    feedback();
    el('accountNote').textContent=note;
    form.hidden=!['login','signup','reset'].includes(mode);
    el('passwordLabel').hidden=password.disabled=mode==='reset';
    password.autocomplete=mode==='signup'?'new-password':'current-password';
    form.querySelector('[type=submit]').textContent=mode==='reset'?'Gửi email đặt lại':modes[mode];
    el('googleLogin').hidden=el('forgot').hidden=mode!=='login';
    el('toggleLogin').textContent=mode==='login'?'Tạo tài khoản':'Về đăng nhập';
    el('verifyEmail').hidden=mode!=='verify';
    el('firstProfile').hidden=mode!=='first';
    el('chooseSave').hidden=!allowImport;
    el('selectSave').hidden=mode!=='select';
    el('confirmSave').hidden=mode!=='confirm';
    el('goBack').hidden=!['create','rename','confirm','select'].includes(mode);
    el('switchEmail').hidden=!['first','verify','retry'].includes(mode);
    el('retryLogin').hidden=mode!=='retry';
    create.hidden=!['create','rename'].includes(mode);
    create.querySelector('button').textContent=mode==='rename'?'Lưu tên':'Tạo hồ sơ mới';
    el('myAccount').hidden=mode!=='profile';
    el('resolveSave').hidden=mode!=='resolve';
    update();
    if(!dialog.open){
      if(uid)dialog.showModal();
      else dialog.show();
    }
    if(!form.hidden && matchMedia('(pointer:fine)').matches)email.focus({preventScroll:true});
    if(!create.hidden)alias.select();
  }
  function signin(){
    local=pending=user=null;
    allowImport=false;
    password.value='';
    show('login','Đăng nhập để chơi và đồng bộ tiến trình trên các thiết bị.');
  }
  async function run(fn){
    if(busy)return;
    busy=true;
    const buttons=dialog.querySelectorAll('button');
    buttons.forEach(b=>b.disabled=true);
    feedback('Đang kết nối…');
    try{await fn();}
    catch(error){
      if(user && !uid && error.message==='conflict')return show('retry','Hồ sơ đã được tạo. Kết nối lại để mở hồ sơ đã lưu.');
      feedback(messages[error.code]||messages[error.message]||
        (error.name==='QuotaExceededError'?'Trình duyệt không đủ dung lượng lưu hồ sơ.':'Không thể kết nối. Kiểm tra mạng và thử lại.'),true);
    }finally{busy=false;buttons.forEach(b=>b.disabled=false);}
  }
  function enter(result){
    activate(user,result);
    if(!location.hash)history.replaceState(null,'','#modes');
    location.reload();
  }
  async function connect(account){
    user=account;
    password.value='';
    if(uid&&uid!==user.uid)throw Error('wrong');
    if(!user.emailVerified){
      show('verify','Mở email xác minh gửi đến '+user.email+' rồi quay lại đây.');
      return;
    }
    show('retry','Tài khoản · '+user.email);
    feedback('Đang tìm hồ sơ…');
    const result=await request(user);
    if(result.save)return enter(result);
    if(uid)throw Error('conflict');
    allowImport=result.allowImport===true;
    first();
  }
  function first(){
    local=pending=null;
    show('first',user.email+(allowImport?' · Bạn chỉ có thể kết nối bản lưu cũ trước khi tạo hồ sơ.':' · Máy chủ hiện tắt kết nối bản lưu cũ.'));
  }
  function sources(){
    pending=local=null;
    let note='Chưa có bản lưu trong trình duyệt này. Bạn có thể chọn tệp JSON cũ.';
    try{
      local=browserProfile();
      if(local){
        note='Chọn nguồn để xem trước khi kết nối.';
        el('browserSummary').textContent=local.name+' · '+summary(local);
      }
    }catch{note='Không đọc được bản lưu trong trình duyệt. Hãy chọn tệp JSON cũ.';}
    el('browserSave').hidden=!local;
    show('select',note);
  }
  function preview(save,source){
    pending=save;
    el('saveSource').textContent=source;
    el('saveName').textContent=save.name;
    el('saveStats').textContent=summary(save);
    show('confirm','Kết nối với '+user.email+'? Sau khi xác nhận, bạn không thể đổi sang bản lưu khác.');
  }
  async function enroll(data){
    const current=await (await firebase()).current();
    if(uid || !current?.emailVerified || current.uid!==user.uid)throw Error('wrong');
    enter(await request(current,'POST',data));
  }
  el('profile').onclick=el('syncNotice').onclick=()=>show('profile');
  el('accountClose').hidden=!uid;
  dialog.oncancel=e=>{if(!uid||busy)e.preventDefault();};
  dialog.onclose=()=>{password.value='';mode=null;};
  el('accountClose').onclick=()=>dialog.close();
  el('toggleLogin').onclick=()=>mode==='login'?show('signup','Dùng email của bạn và mật khẩu có ít nhất 6 ký tự.'):signin();
  el('forgot').onclick=()=>show('reset','Nhập email bạn dùng để đăng ký Shortfuse.');
  form.onsubmit=e=>{
    e.preventDefault();
    run(async()=>{
      const api=await firebase(),mail=email.value.trim();
      if(mode==='reset'){
        await api.reset(mail);
        signin();
        return feedback('Nếu email đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu.');
      }
      await connect(await (mode==='signup'?api.register:api.login)(mail,password.value));
    });
  };
  el('googleLogin').onclick=()=>run(async()=>connect(await (await firebase()).google()));
  el('verified').onclick=()=>run(async()=>connect(await (await firebase()).recheck()));
  el('sendAgain').onclick=()=>run(async()=>{await (await firebase()).resend();feedback('Đã gửi lại email xác minh.');});
  el('switchEmail').onclick=()=>run(async()=>{await closeSession();await (await firebase()).logout();signin();});
  el('retryLogin').onclick=()=>run(()=>connect(user));
  el('chooseSave').onclick=sources;
  el('chooseNew').onclick=()=>{
    alias.value=cleanName(user.displayName);
    show('create','Bạn sẽ bắt đầu từ cấp 1. Sau khi tạo hồ sơ, bạn không thể kết nối bản lưu cũ.');
  };
  el('browserSave').onclick=()=>preview(local,'Trình duyệt này');
  el('pickFile').onclick=()=>picker.click();
  picker.onchange=()=>{
    const file=picker.files[0];
    picker.value='';
    if(!file || mode!=='select')return;
    run(async()=>preview(await fileProfile(file),file.name));
  };
  el('linkSave').onclick=()=>run(()=>enroll({guest:pending}));
  el('goBack').onclick=()=>mode==='rename'?show('profile'):mode==='confirm'?sources():first();
  create.onsubmit=e=>{
    e.preventDefault();
    const name=cleanName(alias.value);
    if(!name)return feedback('Nhập tên trong game.',true);
    if(mode==='rename')return run(()=>{renameProfile(name);dialog.close();});
    run(()=>enroll({name}));
  };
  el('viewProfile').onclick=()=>{dialog.close();location.hash='profile/history';window.scrollTo(0,0);};
  el('cloudRename').onclick=()=>{
    alias.value=savedName();
    show('rename','Tên dài tối đa 16 ký tự và được đồng bộ với tài khoản.');
  };
  el('syncNow').onclick=()=>{
    if(status==='auth')return run(()=>disconnect());
    if(['conflict','invalid'].includes(status))return show('resolve',
      'Dùng bản trên máy chủ sẽ bỏ các thay đổi chưa đồng bộ trên máy này. Chọn Quay lại để giữ nguyên.');
    run(async()=>{const ok=await sync(true);feedback(messages[status],!ok);});
  };
  el('cancelResolve').onclick=()=>show('profile');
  el('useRemote').onclick=()=>run(async()=>{await takeRemote();location.reload();});
  el('signOut').onclick=()=>run(async()=>{
    if(readCache().queue.length && !(await sync())){
      if(!window.confirm('Còn tiến trình chưa đồng bộ. Đăng xuất và giữ bản chờ trên trình duyệt này?'))return feedback(messages[status]);
    }
    await disconnect();
  });
  window.addEventListener('shortfuse:status',update);
  update();
  if(!uid)return session?run(()=>connect(session)):signin();
}
