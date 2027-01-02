import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {resolve} from 'node:path';
const dir='tools/echo/nexus/';
export const dest='../shared/Shortfuse/ECHO/NEXUS/';
export async function assemble(check=false){
  const data=(path,type)=>'data:'+type+';base64,'+read(path).toString('base64');
  const assets={},actors={};
  for(const f of ['nexus/emitter']){
    const k='models/'+f+'.glb';assets[k]=data('assets/'+k,'model/gltf-binary');
  }
  for(const f of ['nexus/floor','nexus/titanium','nexus/silica','mirage/vellum','transit/hull','breach/grip','breach/grille'])for(const s of ['','-n','-r']){
    const k='textures/'+f+s+'.webp';assets[k]=data('assets/'+k,'image/webp');
  }
  for(const name of ['Replica','Architect'])actors[name]=read((process.env.ACTOR_DIR||'../scratch/nexus-map')+'/'+name+'.gz').toString('base64');
  const fonts=[400,600,800].map(w=>'@font-face{font-family:Be;font-weight:'+w+';src:url('+data('vendor/be-vietnam/be-vietnam-'+w+'.woff2','font/woff2')+')}').join('');
  const js=await build({entryPoints:[dir+'survey.js'],write:false,bundle:true,minify:!check,
    alias:{three:resolve('vendor/three.module.min.js')},define:{CHECK:String(check)}});
  const code='const MEDIA='+JSON.stringify(assets)+',PACK='+JSON.stringify(actors)+';\n'+js.outputFiles[0].text.replaceAll('</script','<\\/script');
  return read(dir+'survey.html','utf8').replace('/*FONTS*/',()=>fonts).replace('/*APP*/',()=>code);
}
if(process.argv[1]===resolve(dir+'build.mjs'))write(dest+'NEXUS-3D.html',await assemble());
