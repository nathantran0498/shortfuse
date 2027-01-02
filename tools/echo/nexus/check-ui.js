export function checkUI(){
 const {app,state}=window.lab,{keys,views,tick,act,pose,eye,jump}=app;
 const ok=(q,msg)=>{if(!q)throw new Error('NEXUS • '+msg)};
 const wait=n=>{for(let i=0;i<n*30;i++)tick(1/30)};
 for(const v of views){
  pose(v);tick(.01);const a=eye.clone();keys.add('KeyW');tick(.025);keys.clear();
  ok(a.distanceTo(eye)>.01,'blocked view '+v[0]);
 }
 jump(0);act();wait(1);ok(state.beam>0,'laser');
 pose(['bridge',0,-8.1,0,-13,1.65]);act();wait(1.3);ok(state.swing>.99,'turntable');wait(3);ok(!state.swing,'return bridge');
 jump(1);act();wait(2);ok(!state.shutters[0]&&state.shutters[1]===1,'crossfire');
 jump(2);act();wait(1.3);ok(state.scan>0&&state.printLock>.99&&state.shield===1,'laser scan');
 wait(3.2);ok(state.shield===0&&state.printLock===1,'4v4');wait(3);ok(!state.printLock,'unlock');
 jump(3);act();wait(3.4);ok(state.lock===1&&state.slides.every(x=>x===1),'cover');
 act();wait(4.2);ok(state.override===1,'breach');act();wait(2);ok(!state.lock&&!state.override,'unlock');
 pose(views[12]);act();ok(state.relay[0],'terminal A');
 jump(4);act();ok(eye.z>0,'return');
 console.log('PASS interactive tour, '+views.length+' cameras')
}
