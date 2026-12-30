// Bundle the same vehicles used in STATION into an offline inspection room.
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';

export async function modelRoom(){
  const result=await build({
    entryPoints:['tools/dock-trial/models.js'],bundle:true,write:false,
    format:'iife',minify:true,target:'es2022',alias:{three:resolve('vendor/three.module.min.js')}
  });
  const js=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
  const fonts=readFileSync('styles/fonts.css','utf8').replace(/url\(\.\.\/(vendor\/[^)]+)\)/g,
    (_,file)=>'url(data:font/woff2;base64,'+readFileSync(file).toString('base64')+')');
  const licenses=['vendor/LICENSE','vendor/be-vietnam/OFL.txt'].map(file=>readFileSync(file,'utf8')).join('\n');
  return readFileSync('tools/dock-trial/models.html','utf8').replace('/* fonts */',()=>fonts)
    .replace('<script></script>',()=>'<!--\n'+licenses+'\n-->\n<script>'+js+'</script>');
}
