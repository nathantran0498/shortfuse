import {uid,readCache} from '../cloud/storage.js';
import {activate,disconnect,firebase,request,status,sync,takeRemote} from '../cloud/sync.js';
import {cleanName,savedName} from './profile.js';
import {exportSave} from '../core/player-save.js';
import {progress} from '../core/campaign-progress.js';

const messages={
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
  loading:'Đang kết nối…',guest:'Hồ sơ khách'
};
const el=id=>document.getElementById(id);
const modes={login:'Đăng nhập',signup:'Tạo tài khoản',reset:'Quên mật khẩu',verify:'Xác minh email',
  create:'Hồ sơ đầu tiên',profile:'Tài khoản',resolve:'Chọn bản lưu'};
export function setupAccount(rename){
  const dialog=el('account'),form=el('credentials'),create=el('createProfile');
  const {email,password}=form.elements,alias=create.elements.alias;
  let mode,user,guest,busy=false;
  function feedback(text='',error=false){
    el('accountFeedback').textContent=text;
    el('accountFeedback').toggleAttribute('data-error',error);
  }
  function update(){
    el('online').querySelector('span').textContent=uid?messages[status]:'Đăng nhập';
    el('profile').dataset.sync=status;
    el('profile').title=uid?messages[status]:'Tài khoản · Chơi khách';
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
    el('guestRename').hidden=!!uid || !savedName() || mode!=='login';
    el('verifyEmail').hidden=mode!=='verify';
    create.hidden=mode!=='create';
    el('myAccount').hidden=mode!=='profile';
    el('resolveSave').hidden=mode!=='resolve';
    update();
    if(!dialog.open)dialog.showModal();
    if(!form.hidden)email.focus();
    if(mode==='create')alias.select();
  }
  function signin(){
    firebase().catch(()=>{}); // prepare the Google popup before the next user gesture
    show('login','Dùng cùng một tài khoản để tiếp tục chơi trên các thiết bị.');
  }
  async function run(fn){
    if(busy)return;
    busy=true;
    const buttons=dialog.querySelectorAll('button');
    buttons.forEach(b=>b.disabled=true);
    feedback('Đang kết nối…');
    try{await fn();}
    catch(error){
      feedback(messages[error.code]||messages[error.message]||
        (error.name==='QuotaExceededError'?'Trình duyệt không đủ dung lượng lưu hồ sơ.':'Không thể kết nối. Kiểm tra mạng và thử lại.'),true);
    }finally{busy=false;buttons.forEach(b=>b.disabled=false);}
  }
  function enter(result){
    activate(user,result);
    history.replaceState(null,'','#modes');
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
    const result=await request(user);
    if(result.save)return enter(result);
    if(uid)throw Error('conflict');
    guest=null;
    if(result.allowImport && savedName()){
      try{guest=JSON.parse(exportSave());}catch{}
    }
    alias.value=cleanName(user.displayName)||savedName();
    el('linkGuest').hidden=!guest;
    if(guest)el('linkGuest').textContent='Liên kết '+guest.name+' · '+guest.wallet.coins.toLocaleString('vi-VN')+' xu';
    show('create',guest?'Tạo mới hoặc sao chép hồ sơ khách một lần. Bản khách vẫn được giữ trên máy.':'Đặt tên để bắt đầu. Hồ sơ khách vẫn được giữ riêng trên máy.');
  }
  el('syncNotice').onclick=()=>show('profile');
  el('guestRename').onclick=()=>{dialog.close();rename();};
  el('online').hidden=false;
  el('online').onclick=()=>uid?show('profile'):signin();
  dialog.oncancel=e=>{if(busy)e.preventDefault();};
  dialog.onclose=()=>{password.value='';guest=null;user=null;};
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
  el('switchEmail').onclick=()=>run(async()=>{await (await firebase()).logout();signin();});
  create.onsubmit=e=>{
    e.preventDefault();
    const name=cleanName(alias.value);
    if(!name)return feedback('Nhập tên trong game.',true);
    run(async()=>enter(await request(user,'POST',{name})));
  };
  el('linkGuest').onclick=()=>run(async()=>enter(await request(user,'POST',{guest})));
  el('cloudRename').onclick=()=>{dialog.close();rename();};
  el('syncNow').onclick=()=>{
    if(status==='auth')return signin();
    if(['conflict','invalid'].includes(status))return show('resolve',
      'Tải bản sao để giữ tiến trình chưa gửi. Dùng bản máy chủ sẽ thay thế mọi thay đổi chưa đồng bộ trên máy này.');
    run(async()=>{const ok=await sync(true);feedback(messages[status],!ok);});
  };
  el('exportLocal').onclick=()=>el('downloadSave').click();
  el('cancelResolve').onclick=()=>show('profile');
  el('useRemote').onclick=()=>run(async()=>{await takeRemote();location.reload();});
  el('signOut').onclick=()=>run(async()=>{
    if(readCache().queue.length && !(await sync())){
      if(!window.confirm('Còn tiến trình chưa đồng bộ. Đăng xuất và giữ bản chờ trên trình duyệt này?'))return feedback(messages[status]);
    }
    await disconnect();
    history.replaceState(null,'',location.pathname);
    location.reload();
  });
  window.addEventListener('shortfuse:status',update);
  update();
  return ()=>uid?show('profile'):signin();
}
