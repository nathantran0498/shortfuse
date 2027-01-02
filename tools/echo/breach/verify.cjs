const interaction=()=>{
  const report=[];
  const visit=(id,x,z)=>{
    if(!lab.can(x,z))throw Error('Collision at '+id);
    lab.player.set(x,1.64,z);
    lab.guide();
    if(lab.active!==id)throw Error('Expected '+id+' received '+lab.active);
    lab.act();lab.step(1.3);report.push(id);
  };
  lab.start(0);lab.shot(0,[0,2,78],[0,2,45]);visit('post',6.45,59);
  if(!lab.can(9.7,52))throw Error('side blocked');
  lab.start(0);visit('truck',-2.6,71.4);lab.step(7);
  if(!lab.can(-2.6,52))throw Error('main blocked');
  if(lab.can(0,2))throw Error('room open too early');
  visit('A',-19,12.6);visit('B',19,12.6);
  if(!lab.can(0,2))throw Error('room closed');
  visit('link',0,-14.5);visit('shutter',3.3,-15);
  lab.step(4);
  if(!lab.can(-8,-10.4)||lab.can(8,-10.4))throw Error('shutter');
  visit('lift',0,-26);lab.step(5);lab.step(1.2);
  if(lab.map.elevator.position.y!==-4.5||!lab.can(0,-30)||lab.can(0,-22.5))throw Error('lift');
  visit('tunnel',4.85,-72.15);
  if(!lab.can(0,-74))throw Error('tunnel closed');
  visit('lift',0,-26);lab.step(6);lab.step(1.2);
  if(lab.map.elevator.position.y!==0||lab.can(0,-30)||!lab.can(0,-22.5))throw Error('lift back');
  return report
};
const [source,glb,cache]=process.argv.slice(2);
const {chromium}=require('playwright'),fs=require('node:fs');
(async()=>{let browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
const page=await browser.newPage({viewport:{width:400,height:225},offline:true});
page.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,540))});page.on('pageerror',e=>console.log(e.message,e.stack?.slice(0,350)));
await page.setContent(fs.readFileSync(source,'utf8'),{waitUntil:'domcontentloaded',timeout:60000});
await page.waitForFunction(()=>window.lab,null,{timeout:80000});console.log('ok');
await page.evaluate(()=>lab.shot(0,[1,1.64,77],[0,1.8,52]));
console.log(await page.evaluate("("+interaction.toString()+")()"));
const buffer=await page.evaluate(()=>lab.export());console.log('size',buffer.length);fs.writeFileSync(glb,Buffer.from(buffer,'base64'));
await page.setViewportSize({width:1280,height:720});
await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
const shots=[
[0,[1.6,1.64,77],[-1.5,3.7,52]],
[1,[0,1.64,36],[0,4,15]],
[2,[7.8,1.64,-11.8],[0,1.5,-17]],
[3,[6,-2.86,-34],[-1,-1.9,-54]],
[1,[-17,3.04,23],[-17,3,9]],
[3,[3,-2.86,-46],[0,-2.5,-54]],
[0,[-15,13,82],[0,2,46]],
[3,[87,138,39],[0,0,-3],0,true],
[1,[-6,1.64,50],[-1,2,38]],
[3,[0,-2.86,-25.5],[0,-2,-45]],
[2,[1,1.64,-12],[0,1.35,-17]],
[3,[0,-2.86,-76],[0,-2,-86]],
[1,[-20,3.04,16],[-19,3.15,10]],
[1,[16,1.64,18],[19,2,10]],
[0,[1.68,1.84,73.55],[-2.6,1.88,67.81]],
[0,[1.56,1.7,60.2],[-2.7,1.72,66.22]],
[2,[.65,1.852,-13.04],[.08,1.49,-15.93]],
[3,[4.62,-2.95,-71.15],[4.85,-3.1,-72.93]],
[3,[-2.55,-2.83,-65],[0,-2,-76]],
[3,[0,-2.82,-84],[0,-2.82,-104]]
];
const subset=process.argv.slice(5).map(Number);
for(const n of subset.length?subset:shots.keys()){
const [url,stats]=await page.evaluate(([i,pos,look,t,cut])=>{
  lab.start(i);
  if(i===3&&pos[2]<-62&&pos[0]<4){lab.state.tunnel=true;lab.simulate(2,true)}
  lab.shot(-1,pos,look,t,cut);return [lab.image(),lab.stats];
},shots[n]);fs.writeFileSync(cache+'/'+n+'.jpg',Buffer.from(url,'base64'));console.log(n,stats);
}
}finally{await browser.close()}})();
