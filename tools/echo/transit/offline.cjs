const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-shader-disk-cache']});
  try{
    const page=await b.newPage({viewport:{width:720,height:420},offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))});
    await page.setContent(fs.readFileSync(process.argv[2],'utf8'),{waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForFunction(()=>document.querySelector('#loading').hidden,null,{timeout:70000});
    const size=await page.evaluate(()=>document.getElementById('scene').toDataURL('image/jpeg').length);
    assert.ok(size>16000);
    console.log('Home rendered',size);
    await page.evaluate(()=>{
      if(window.lab)throw Error('Inspection hooks in release');
      const click=id=>document.getElementById(id).click();
      click('start');
      if(document.getElementById('intro').hidden===false)throw Error('entry');
      click('orbit');
      for(const b of document.querySelectorAll('#coach button'))b.click();
      click('orbit');
      for(const b of document.querySelectorAll('#phases button'))b.click();
    });
    await page.waitForFunction(()=>document.getElementById('zone').textContent.includes('Ga số 0'));
    assert.deepEqual(errors,[]);console.log('OK offline • boarding, orbit, 5 stops, no network');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
