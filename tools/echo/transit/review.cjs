const fs=require('node:fs'),{chromium}=require('playwright');
const [pageFile,dest,which='0,1,2,3,4,5,6,7,8,9',width='960']=process.argv.slice(2);
const pics=[
[10,[9.3,3.01,-17.7],[0,1.2,-3],.95,true],
[10,[14,4.55,-18.5],[0,1,1.61],.94,true,false,51],
[2,[-11.3,2.55,103],[-16,3.2,78]],
[3,[-20,4.86,82],[-18,4.45,75]],
[4,[-.6,1.61,96.65],[0,1.19,78]],
[5,[.3,5.16,91],[0,3.82,55],1.37],
[6,[.2,1.65,43.8],[0,1.36,34]],
[10,[-1.25,1.69,60],[12,3.7,46],1.5],
[10,[0,1.64,-3.95],[0,1.37,-10]],
[11,[0,1.68,-4.35],[0,1.63,-10]],
[10,[29,11,-27],[0,0,19],.27,true,false,49],
[2,[-6.46,1.71,94],[0,1.74,78]],
[5,[0,1.69,61],[0,2,98]],
[10,[-16,1,-20],[0,2,2],1.1,true,false,50],
[0,[-25.65,1.22,94.23],[-26,-.76,83]],
[10,[.3,1.6,48],[14,4,42],0]
];
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-shader-disk-cache']});
try{
const p=await b.newPage({viewport:{width:+width,height:Math.round(+width*.5625)},offline:true});
p.on('pageerror',e=>console.log('ERR',e.message,e.stack?.slice(0,350)));p.on('console',m=>console.log(m.text().slice(0,560)));
await p.setContent(fs.readFileSync(pageFile,'utf8'),{waitUntil:'domcontentloaded',timeout:50000});
await p.waitForFunction(()=>window.lab,null,{timeout:35000});
for(const id of which.split(',')){
 const [out,stats]=await p.evaluate(args=>{const info=lab.shot(...args);return [document.querySelector('canvas').toDataURL('image/jpeg',.94).split(',')[1],info]},pics[id]);
 fs.writeFileSync(dest+'/'+id+'.jpg',Buffer.from(out,'base64'));console.log(id,stats.calls,stats.triangles);
}
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
