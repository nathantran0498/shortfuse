// The weapon clips collapse unused props to a point. Three still submits
// their children in the normal, outline and reveal passes. Only skip a
// fully collapsed pivot, never a partial draw, reload or muzzle flash.
export function weaponVisibility(){
  const pivots=new WeakMap(),hidden=[];
  function hide(rig){
    if(!rig?.visible)return;
    let nodes=pivots.get(rig);
    if(!nodes){
      nodes=['AK47','USP','Dagger','FreshMagazine','AKFreshMagazine','AKFlash']
        .map(name=>rig.getObjectByName(name)).filter(Boolean);
      pivots.set(rig,nodes);
    }
    for(const node of nodes)if(node.visible && node.scale.lengthSq()===0){
      node.visible=false;
      hidden.push(node);
    }
  }
  function restore(){
    while(hidden.length)hidden.pop().visible=true;
  }
  return {hide,restore};
}
