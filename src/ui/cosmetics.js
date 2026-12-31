import {expiresLabel,expiryDate} from '../core/outbreak-gifts.js';
import {catalog,starterLook,equipCosmetic,refreshLook} from '../core/cosmetics.js';
import {commit} from '../cloud/storage.js';
import {careerEntries} from '../core/career-account.js';

const el=id=>document.getElementById(id);
function art(kind,id){
  const img=new Image(),item=catalog[kind][id];
  img.src=item.image;
  img.alt=item.name;
  img.className='portraitArt '+kind;
  img.dataset.cosmetic=id;
  return img;
}
export function mountPortrait(root,look=starterLook()){
  refreshLook(look);
  const disk=root.querySelector('.avatarDisk'),edge=root.querySelector('.avatarFrame');
  disk.append(art('avatar',look.avatar));
  if(look.frame)edge.append(art('frame',look.frame));
  const dialog=el('cosmetics');
  function open(kind){
    refreshLook(look);
    const avatar=kind==='avatar';
    el('cosmeticTitle').textContent=avatar?'Chọn avatar':'Chọn khung avatar';
    const choices=el('cosmeticChoices'),note=el('cosmeticNote');
    choices.replaceChildren();
    const owned=look.owned[kind].filter(id=>Object.hasOwn(catalog[kind],id));
    note.textContent=avatar?'Thẻ trong tổ đội sẽ đổi theo avatar bạn chọn.':
      owned.length?'':'Bạn chưa sở hữu khung avatar nào.';
    if(!avatar)owned.unshift(null);
    for(const id of owned){
      const button=document.createElement('button');
      button.type='button';
      if(avatar){
        const banner=new Image();
        banner.className='cosmeticBanner';
        banner.src=catalog.avatar[id].banner;
        banner.alt='';
        button.append(banner);
      }
      const icon=document.createElement('span');
      icon.className='avatarSample';
      icon.append(art('avatar',avatar?id:look.avatar));
      if(!avatar && id)icon.append(art('frame',id));
      const selected=id===look[kind];
      button.setAttribute('aria-pressed',String(selected));
      const state=document.createElement('small');
      state.textContent=selected?'Đang dùng':'Chọn';
      if(id==='outbreak'){
        state.textContent+=' · '+expiresLabel(look.expires[kind]);
        button.title=expiryDate(look.expires[kind]);
      }
      button.append(icon,id?catalog[kind][id].name:'Không dùng khung',state);
      button.onclick=()=>{
        if(!selected){
          try{
            const entries=careerEntries(career=>equipCosmetic(career.look??=starterLook(),kind,id));
            commit(entries,{type:'cosmetic',kind,id});
            window.dispatchEvent(new Event('shortfuse:refresh'));
          }catch{note.textContent='Chưa lưu được lựa chọn. Hãy thử lại.';return;}
        }
        dialog.close();
      };
      choices.append(button);
    }
    dialog.showModal();
  }
  disk.onclick=()=>open('avatar');
  edge.onclick=root.querySelector('.pickFrame').onclick=()=>open('frame');
  el('closeCosmetics').onclick=()=>dialog.close();
}
