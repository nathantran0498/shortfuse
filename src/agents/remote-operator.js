import {feet} from '../maps/arena.js';
import {createScout} from './scout.js';
import {dress} from './uniforms.js';

export const hasRemoteView=hero=>hero==='Scout'||hero==='Miro';

// Range and campaign normally draw only the local hands. The device feed
// needs a world-space body, with its own skeleton and no first-person gun.
export function remoteOperator(world,player){
  let model,hero;
  function hide(){
    if(!model?.scene.visible)return;
    model.scene.userData.deform.reset();
    model.scene.visible=false;
  }
  function equip(id,driver,asset){
    hide();
    if(!hasRemoteView(id)||id===hero)return;
    if(!model){
      model=player.model=createScout(driver);
      model.scene.visible=false;
      world.add(model.scene);
    }
    dress(model.scene,asset,id);
    hero=id;
  }
  function update(dt,cast){
    if(!model)return;
    const {scene,motion}=model,body=scene.userData.deform;
    const {remote,duck,height,lookYaw,x,z}=player;
    if(!remote||!player.hp||player.hero!==hero)return hide();
    scene.visible=true;
    scene.position.set(x,feet(player),z);
    scene.rotation.y=lookYaw;
    body.travel(dt,0,duck);
    body.pose(dt,motion,duck,height,cast,0,0,null,player.kit,remote);
  }
  return {equip,update};
}
