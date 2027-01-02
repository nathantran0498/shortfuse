import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as write,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
const [ref,out]=process.argv.slice(2),dir='tools/echo/transit/';
const data=(path,type)=>'data:'+type+';base64,'+read(path).toString('base64');
const files={};
for(const folder of ['textures/breach','textures/transit','models/transit'])for(const f of readdirSync('assets/'+folder)){
  const k=folder+'/'+f;files[k]=data('assets/'+k,f.endsWith('.glb')?'model/gltf-binary':'image/webp');
}
const fonts=[400,600,800].map(w=>'@font-face{font-family:Be;font-weight:'+w+';src:url('+data('vendor/be-vietnam/be-vietnam-'+w+'.woff2','font/woff2')+')}').join('');
const js=await build({entryPoints:[dir+'survey.js'],bundle:true,write:false,minify:true,alias:{three:resolve('vendor/three.module.min.js')},define:{EXPORT_TRAIN:String(!!process.env.EXPORT_TRAIN)}});
const code='const MEDIA='+JSON.stringify(files)+',REFERENCE="'+read(ref).toString('base64')+'";'+js.outputFiles[0].text.replaceAll('</script','<\\/script');
write(out,read(dir+'survey.html','utf8').replace('/*FONTS*/',()=>fonts).replace('/*APP*/',()=>code));
