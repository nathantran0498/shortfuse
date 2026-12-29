// Only the Worker grants ownership. The browser sends the selected ID.
export const catalog={
  avatar:{shortfuse:{name:'Shortfuse',image:'shortfuse.png'}},
  frame:{}
};
export const starterLook=()=>({avatar:'shortfuse',frame:null,owned:{avatar:['shortfuse'],frame:[]}});
export function equipCosmetic(look,kind,id){
  if(!Object.hasOwn(catalog,kind))throw Error('invalid cosmetic');
  if(kind==='frame' && id===null){look.frame=null;return;}
  if(typeof id!=='string'||!Object.hasOwn(catalog[kind],id)||!look.owned[kind].includes(id))
    throw Error('invalid cosmetic');
  look[kind]=id;
}
