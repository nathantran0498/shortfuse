// Keep the release identifier in sync with changes to the shared rigs.
export const armModel=hero=>({Warden:'WardenArms',Bruma:'BrumaArms',Scout:'ScoutArms',Bastion:'BastionArms',Myth:'MythArms',Miro:'MiroArms',Suture:'SutureArms',Speare:'SpeareArms',Dune:'DuneArms',Amore:'AmoreArms',Coda:'CodaArms',Vitra:'VitraArms'})[hero];
export function modelURL(name) {
  if(name==='WardenArms') return './assets/models/WardenArms.glb?v=warden2';
  if(name==='Warden') return './assets/models/'+name+'.glb?v=warden1';
  if(name==='Bruma') return './assets/models/'+name+'.glb?v=bruma1';
  if(name==='Quay') return './assets/models/Quay.glb?v=dock3';
  if(name==='Port') return './assets/models/'+name+'.glb?v=roof1';
  if(name==='MythArms') return './assets/models/MythArms.glb?v=jersey2';
  if(name==='BastionArms') return './assets/models/BastionArms.glb?v=brass1';
  if(name.endsWith('Arms')) return './assets/models/'+name+'.glb?v=palms4';
  if(name==='WeaponDriver') return './assets/models/WeaponDriver.glb?v=finish3';
  if(name==='Scout') return './assets/models/Scout.glb?v=scout78';
  const version=name==='Vitra'?'vitra78':name==='Miro'?'miro84':name==='Dune'?'dune84':name==='Bastion'?'bastion78hem1':name==='Suture'?'suture78':name==='Myth'?'myth78':name==='Speare'?'speare78':name==='Amore'?'train85':name==='Coda'?'native78':name==='Arsenal'?'black1':name==='Hands'?'knife4':name==='Hands-Base'?'place1':name==='Case'?'quay1':'ak4';
  return './assets/models/'+name+'.glb?v='+version;
}
