const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const [html,dest,glb,train]=process.argv.slice(2);
async function verify(){
  const {map,app,cam}=lab;
  const {eye,jump,act,draw,keys}=app;
  const stages=[];
  const check=(b,msg)=>{if(!b)throw Error(msg+' '+JSON.stringify(app.state))};
  const visit=(s,x,y,z)=>{
    eye.set(x,y+1.64,z);draw(0);
    check(app.state.canAct,'activation '+s);
    act();draw(.01);stages.push(app.state.step);check(app.state.step===s,'step '+s);
  };
  jump(0);draw(0);keys.add('KeyW');for(let i=0;i<6;i++)draw(.018);keys.clear();check(eye.z<103,'walking');
  visit(1,-19,3.2,79.3);visit(2,-8,0,81.15);
  check(map.train.position.z>90,'arrival');draw(5.4);check(map.train.position.z===0,'stopped');
  visit(3,-6.17,0,89.3);draw(1.8);check(map.lift.rotation.z===0,'bridge down');
  visit(4,-1.23,0,90);check(map.tunnel.visible&&!map.station.visible,'departure');
  visit(4,0,0,93.7);check(app.state.up,'roof');visit(4,0,3.56,68);check(!app.state.up,'hatch');
  visit(5,1,0,71);
  visit(6,-1.07,0,60);
  draw(2);check(map.tail.position.z>9,'cut in motion');draw(3);check(!map.tail.visible,'cut complete');
  visit(7,0,0,37);visit(8,1,0,42);visit(9,-1,0,30);visit(10,0,0,37);
  check(map.gunship.visible&&!map.tunnel.visible,'bridge');visit(11,0,0,-4.65);check(map.mirage.visible,'arrival');
  for(let i=0;i<5;i++){jump(i);draw(.1);check(Number.isFinite(cam.position.y),'entrance')}
  // Sample both stairs, the two roof hatches, every coupling and every objective.
  return {stages,blocks:map.blocks};
}
(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-shader-disk-cache']});
  try{
    const page=await browser.newPage({viewport:{width:1220,height:720},offline:true});
    const errors=[];
    page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,210))});
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    await page.setContent(fs.readFileSync(html,'utf8'),{waitUntil:'domcontentloaded',timeout:65000});
    await page.waitForFunction(()=>window.lab,null,{timeout:75000});
    const data=await page.evaluate(verify);
    fs.writeFileSync(dest+'/blocks.json',JSON.stringify(data.blocks));console.log('ok',data.stages,data.blocks.length);
    if(train){
      const encoded=await page.evaluate(()=>lab.exportMap(true));
      fs.writeFileSync(train,Buffer.from(encoded,'base64'));
      console.log('HLX MB',encoded.length*3/4/1e6);
    }
    if(glb){
      const encoded=await page.evaluate(()=>lab.exportMap());console.log('GLB MB',encoded.length*3/4/1e6);
      if(encoded.length>84000000)throw Error('Export budget');
      fs.writeFileSync(glb,Buffer.from(encoded,'base64'));
    }
    await page.evaluate(()=>{document.getElementById('home').click();lab.app.draw(.39);lab.renderer.render(lab.scene,lab.cam)});
    await page.screenshot({path:dest+'/home.jpg',quality:88,timeout:80000});
    for(const [name,size,index] of [['ga',[1100,660],0],['mobile',[395,800],2],['orb',[990,600],-1]]){
      await page.setViewportSize({width:size[0],height:size[1]});
      await page.evaluate(i=>{
        window.dispatchEvent(new Event('resize'));
        if(i<0){
          document.getElementById('orbit').click();document.querySelectorAll('#coach button')[3].click();document.querySelector('#coach button:last-child').click();
        }else document.querySelectorAll('#phases button')[i].click();
        lab.app.draw(.03);lab.renderer.render(lab.scene,lab.cam);
      },index);
      await page.screenshot({path:dest+'/'+name+'.jpg',quality:87,timeout:80000});
    }
    assert.deepEqual(errors,[]);console.log('OK');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
