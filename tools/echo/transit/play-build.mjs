import {playTemplate} from '../breach/hud-build.mjs';
import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as write,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
const [cache,out]=process.argv.slice(2);
const path='tools/echo/transit/',file=(p,type)=>'data:'+type+';base64,'+read(p).toString('base64');
const media={},models={};
for(const [folder,type] of [['textures/breach','image/webp'],['textures/transit','image/webp'],['models/transit','model/gltf-binary']]){
  for(const name of readdirSync('assets/'+folder)){
    const key=folder+'/'+name;media[key]=file('assets/'+key,type);
  }
}
for(const hero of ['Myth','Bastion','Scout','Miro'])media[hero]=file('assets/textures/agents/'+hero+'.webp','image/webp');
media.score=file('assets/audio/transit/mirage.mp3','audio/mpeg');
for(const k of ['Arsenal','Bastion','Bulwark','Engineer','Hands','Marksman','Miro','MythArms','Scout','Sentry','Specter','Trooper','Wasp','WeaponDriver','Griffin','Juggernaut','Myth']){
  const dir=['Griffin','Juggernaut','Myth'].includes(k)?process.argv[4]||cache:cache;
  models[k]=read(dir+'/'+k+'.gz').toString('base64');
}
const font=[400,600,800].map(w=>'@font-face{font-family:Be;font-weight:'+w+';src:url('+file('vendor/be-vietnam/be-vietnam-'+w+'.woff2','font/woff2')+')}').join('');
const template=playTemplate(media);
const bundled=await build({entryPoints:[path+'play.js'],bundle:true,write:false,minify:true,alias:{three:resolve('vendor/three.module.min.js')},define:{PLAY_CHECK:JSON.stringify(!!process.env.PLAY_CHECK)}});
const src=bundled.outputFiles[0].text.replaceAll('</script','<\\/script');
write(out,template.replaceAll('BREACH','TRANSIT').replaceAll('·　01','·　02').replace('/*FONT*/',()=>font).replace('/*GAME*/',()=>('const MEDIA='+JSON.stringify(media)+',PACK='+JSON.stringify(models)+';'+src)));
