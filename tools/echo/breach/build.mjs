import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as write,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
const [sentinel,out]=process.argv.slice(2);
const path='tools/echo/breach/',file=(p,type)=>'data:'+type+';base64,'+read(p).toString('base64');
const media={};
for(const [folder,type] of [['textures/breach','image/webp'],['models/breach','model/gltf-binary']]){
  for(const name of readdirSync('assets/'+folder)){
    const key=folder+'/'+name;media[key]=file('assets/'+key,type);
  }
}
media.tank=file(sentinel,'model/gltf-binary');
const font=[400,600,800].map(w=>'@font-face{font-family:Be;font-weight:'+w+';src:url('+file('vendor/be-vietnam/be-vietnam-'+w+'.woff2','font/woff2')+')}').join('');
const bundled=await build({entryPoints:[path+'walk.js'],bundle:true,write:false,minify:true,alias:{three:resolve('vendor/three.module.min.js')},define:{DEV_EXPORT:JSON.stringify(!!process.env.EXPORT_MAP)}});
const src=bundled.outputFiles[0].text.replaceAll('</script','<\\/script');
write(out,read(path+'walk.html','utf8').replace('/*FONT*/',()=>font).replace('/*GAME*/',()=>('const MEDIA='+JSON.stringify(media)+';'+src)));
