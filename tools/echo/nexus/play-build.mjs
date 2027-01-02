import {playTemplate} from '../breach/hud-build.mjs';
import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {resolve} from 'node:path';
const root='../shared/Shortfuse/ECHO/',dir='tools/echo/nexus/';
const output=process.argv[2]||root+'NEXUS/ECHO-04-Play.html';
const media={},pack={};
const data=(path,mime)=>'data:'+mime+';base64,'+read(path).toString('base64');
for(const key of ['nexus/floor','nexus/titanium','nexus/silica','mirage/vellum','transit/hull','breach/grip','breach/grille'])for(const s of ['','-n','-r']){
  const file='textures/'+key+s+'.webp';media[file]=data('assets/'+file,'image/webp');
}
for(const k of ['nexus/emitter']){
  const file='models/'+k+'.glb';media[file]=data('assets/'+file,'model/gltf-binary');
}
for(const id of ['rock','snow','snow-n','bough','sky'])media[id]=data('assets/textures/breach/'+id+'.webp','image/webp');
for(const hero of ['Myth','Scout','Miro','Bastion'])media[hero]=data('assets/textures/agents/'+hero+'.webp','image/webp');
media.score=data('assets/audio/transit/mirage.mp3','audio/mpeg');
for(const k of ['Arsenal','Bastion','Bulwark','Engineer','Hands','Marksman','Miro','MythArms','Scout','Sentry','Specter','Trooper','Wasp','WeaponDriver','Juggernaut','Myth','Replica','Architect']){
  const folder=['Replica','Architect'].includes(k)?process.env.ACTOR_DIR||'../scratch/nexus-map':['Juggernaut','Myth'].includes(k)?process.env.MIRAGE_PACK||'../scratch/mirage-fps':process.env.ECHO_PACK||'../scratch/echo-play/cache';
  pack[k]=read(folder+'/'+k+'.gz').toString('base64');
}
const template=playTemplate(media);
const js=await build({entryPoints:[dir+'play.js'],write:false,bundle:true,minify:true,
  alias:{three:resolve('vendor/three.module.min.js')},define:{PLAY_CHECK:JSON.stringify(!!process.env.PLAY_CHECK)}});
const font=[400,600,800].map(w=>'@font-face{font-family:Be;font-weight:'+w+';src:url('+data('vendor/be-vietnam/be-vietnam-'+w+'.woff2','font/woff2')+')}').join('');
const source='const MEDIA='+JSON.stringify(media)+',PACK='+JSON.stringify(pack)+';'+js.outputFiles[0].text.replaceAll('</script','<\\/script');
write(output,template.replaceAll('BREACH','NEXUS').replaceAll('·　01','·　04').replace('trạm HELIOS','buồng lõi').replace('/*FONT*/',()=>font).replace('/*GAME*/',()=>source));
