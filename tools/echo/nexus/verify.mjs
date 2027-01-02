import {checkUI} from './check-ui.js';
import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import {assemble,dest} from './build.mjs';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-shader-disk-cache','--disk-cache-size=1']});
const width=Number(process.env.W||960);
const page=await browser.newPage({viewport:{width,height:width*9/16},offline:true});
page.on('pageerror',e=>console.error(e.stack));
const loadErrors=[];
page.on('requestfailed',r=>loadErrors.push(r.url().slice(0,140)));
page.on('console',m=>{if(m.type()==='error')loadErrors.push(m.text().slice(-260));if(m.type()!=='warning')console.log(m.text().slice(-340))});
const parts=process.argv.slice(2);
const views={
 Core:[[1.74,2.29,-118.1],[0,3.75,-131],4,68],
 Boss:[[3.12,1.71,-125.6],[0,2.42,-131],3.4,54],
 Halo:[[-10,5.9,-122.5],[.2,4.93,-131],3,71],
 Red:[[-2.3,1.68,-123],[0,2.64,-131],3,61],
 Replica:[[0,2.92,-81.52],[0,3.34,-92],3,67],
 Print:[[4.36,1.98,-88.54],[2.58,1.98,-92],4,57],
 Glass:[[-3.88,1.72,-74.51],[.51,2.49,-88.5],6,69],
 Factory:[[1.36,1.72,-50.7],[0,2.59,-59],2,68],
 Bridge:[[-.52,1.75,15.13],[.4,3.21,-3],6,74],
 Archive:[[-9.37,2.15,-24.7],[.61,3.47,-31.8],3,76],
 Relay:[[-7.41,1.92,-22.82],[-9.13,3.36,-31.91],4,64]
};
try{
  let issues=[];page.on('pageerror',err=>issues.push(err.message));
  if(parts[0]==='release'){
    await page.setContent(fs.readFileSync(dest+'NEXUS-3D.html','utf8'),{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>document.querySelector('#waiting').hidden,null,{timeout:90000});
    await page.screenshot({path:'../scratch/nexus-map/UI.jpg',type:'jpeg'});
    await page.evaluate(()=>{document.getElementById('views').click();document.querySelectorAll('#panel button')[7].click()});
    await page.waitForFunction(()=>document.querySelector('#route .sel')?.textContent.includes('Replica'),null,{timeout:60000});
    console.log('Offline release opened; nav jumped to Replica');
    if(issues.length||loadErrors.length)throw Error(issues.concat(loadErrors).join());
    process.exitCode=0;
  }else{
  await page.setContent(await assemble(true),{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.lab||document.querySelector('#waiting')?.textContent.includes('Error'),null,{timeout:100000});
  console.log('ready',await page.evaluate(()=>lab.actors.map(a=>a.name)));
  for(const id of parts){
    if(id==='ui'){await page.evaluate(checkUI);continue}
    if(id==='export'){
      const len=await page.evaluate(async()=>{window.bytes=await lab.exporter();return bytes.length});
      console.log('export bytes',len*.75);
      const chunks=[];
      for(let i=0;i<len;i+=1048576)chunks.push(Buffer.from(await page.evaluate(i=>bytes.slice(i,i+1048576),i),'base64'));
      const raw=Buffer.concat(chunks);console.log('raw',raw.length);
      if(process.env.SAVE){fs.writeFileSync(dest+'NEXUS.glb',raw);continue}
      const {gzipSync}=await import('node:zlib');
      fs.writeFileSync('../scratch/nexus-map/NEXUS.glb.gz',gzipSync(raw));continue;
    }
    await page.evaluate(id=>Object.assign(lab.state,{override:+(id==='Red'),lock:+(id==='Red'),shield:+(id==='Glass'),scan:id==='Print'?1.69:-1,beam:+(id==='Bridge')}),id);
    const data=await page.evaluate(v=>lab.shot(...v),views[id]);
    console.log(id,data.length);
    fs.writeFileSync((process.env.SAVE?dest:'../scratch/nexus-map/')+id+'.jpg',Buffer.from(data,'base64'));
  }
  }
  if(issues.length||loadErrors.length)throw Error(issues.concat(loadErrors).join());
}finally{await browser.close()}
