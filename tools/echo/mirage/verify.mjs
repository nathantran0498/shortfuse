import {checkUI} from './check-ui.js';
import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import {assemble,dest} from './build.mjs';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-shader-disk-cache','--disk-cache-size=1']});
const width=Number(process.env.W||960);
const page=await browser.newPage({viewport:{width,height:width*9/16},offline:true});
page.on('pageerror',e=>console.error(e.stack));
page.on('console',m=>{if(m.type()!=='warning')console.log(m.text().slice(-1600))});
const parts=process.argv.slice(2);
const views={
 Atrium:[[5.15,2.38,-13.82],[0,3.43,-24],6,68],
 Optics:[[-2.21,1.72,-41.31],[0,2,-47],3,69],
 Balcony:[[-11,5.25,-120.41],[4,1.95,-112],5,69],
 Audio:[[18.92,1.81,-27.44],[23,2.06,-24],5,71],
 Lab:[[-17.32,1.81,-21.94],[-23,2,-24.11],5,68],
 Desk:[[-20.12,1.74,-27.54],[-21.64,1.45,-29.54],5,58],
 Validation:[[-2.6,1.83,-61.49],[.45,2.42,-72],2,68],
 Mist:[[1.28,1.66,-71.37],[0,1.93,-75.21],3,66],
 Gemini:[[-2.1,2.52,-99.27],[0,3.43,-114],5,71],
 Pods:[[1.7,1.81,-115.76],[-7.35,2,-123.77],4,48],
 Station:[[-4.67,1.68,4.07],[-9,2.11,14],5,78],
 Entrance:[[-4.97,1.66,20],[-1,1.96,11],5,74],
 Lift:[[0,1.72,-135.67],[0,1.88,-142],5,66],
};
try{
  let issues=[];page.on('pageerror',err=>issues.push(err.message));
  if(parts[0]==='release'){
    await page.setContent(fs.readFileSync(dest+'MIRAGE-3D.html','utf8'),{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>document.querySelector('#waiting').hidden,null,{timeout:90000});
    await page.screenshot({path:'/tmp/mira/UI.jpg',type:'jpeg'});
    await page.evaluate(()=>{document.getElementById('views').click();document.querySelectorAll('#panel button')[9].click()});
    await page.waitForFunction(()=>document.querySelector('#route .sel')?.textContent.includes('Gemini'),null,{timeout:60000});
    console.log('Offline release opened; nav jumped to Gemini');
    if(issues.length)throw Error(issues.join());
    process.exitCode=0;
  }else{
  await page.setContent(await assemble(true),{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.lab||document.querySelector('#waiting')?.textContent.includes('Error'),null,{timeout:25000});
  console.log('ready',await page.evaluate(()=>lab.actors.map(a=>a.name)));
  for(const id of parts){
    if(id==='ui'){await page.evaluate(checkUI);continue}
    if(id==='export'){
      const len=await page.evaluate(async()=>{window.bytes=await lab.exporter();return bytes.length});
      console.log('export bytes',len*.75);
      const chunks=[];
      for(let i=0;i<len;i+=1048576)chunks.push(Buffer.from(await page.evaluate(i=>bytes.slice(i,i+1048576),i),'base64'));
      const raw=Buffer.concat(chunks);console.log('raw',raw.length);
      if(process.env.SAVE){fs.writeFileSync(dest+'MIRAGE.glb',raw);continue}
      const {gzipSync}=await import('node:zlib');
      fs.writeFileSync('/tmp/mira/MIRAGE.glb.gz',gzipSync(raw));continue;
    }
    const data=await page.evaluate(v=>lab.shot(...v),views[id]);
    console.log(id,data.length);
    fs.writeFileSync((process.env.SAVE?dest:'/tmp/mira/')+id+'.jpg',Buffer.from(data,'base64'));
  }
  }
  if(issues.length)throw Error(issues.join());
}finally{await browser.close()}
