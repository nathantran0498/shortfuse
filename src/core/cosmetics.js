import {giftLook,hasGift} from './outbreak-gifts.js';

// Only the Worker grants ownership. The browser sends the selected ID.
export const catalog={
  avatar:{
    shortfuse:{name:'Shortfuse',image:'shortfuse.png',banner:'assets/textures/player-cards/shortfuse.webp'},
    outbreak:{...giftLook.avatar,banner:'assets/textures/player-cards/the-hive.webp'}
  },
  frame:{outbreak:giftLook.frame}
};
export const starterLook=()=>({avatar:'shortfuse',frame:null,owned:{avatar:['shortfuse'],frame:[]}});
export function refreshLook(look,now=Date.now()){
  for(const kind of ['avatar','frame']){
    if(hasGift(look.expires?.[kind],now))continue;
    look.owned[kind]=look.owned[kind].filter(id=>id!=='outbreak');
    if(look[kind]==='outbreak')look[kind]=kind==='avatar'?'shortfuse':null;
  }
  return look;
}
export function equipCosmetic(look,kind,id){
  refreshLook(look);
  if(!Object.hasOwn(catalog,kind))throw Error('invalid cosmetic');
  if(kind==='frame' && id===null){look.frame=null;return;}
  if(typeof id!=='string'||!Object.hasOwn(catalog[kind],id)||!look.owned[kind].includes(id))
    throw Error('invalid cosmetic');
  look[kind]=id;
}
