export function checkUI(){
  const {app,state}=window.lab,{views,pose,act,eye,tick,jump}=app;
  const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
  const visit=(x,z)=>{eye.set(x,1.65,z);tick(.03);act();tick(.03)};
  for(const v of views){
    pose(v);tick(.01);
    app.keys.add('KeyW');const p=eye.clone();tick(.01);app.keys.clear();
    assert(eye.distanceTo(p)>.01,'blocked view '+v);
  }
  state.door=0;state.unlocked=false;jump(0);visit(-5.11,17);
  assert(state.running,'battery');
  visit(3.69,18.38);assert(state.branch===-1,'turnout');
  state.t=1;visit(4,3.5);assert(state.on,'breaker');
  for(const [i,x,z] of [[0,-21,-24],[1,21,-24],[2,0,-45]]){visit(x,z);tick(1.2);assert(state.armour[i]===1,'armour '+i)}
  for(let i=0;i<3;i++){
    const x=(i-1)*8;
    visit(x+1.4,-68);assert(state.fog[i]>0,'fog');
    visit(x-1.36,-79.5);tick(1.1);assert(state.gate[i]===1,'close');
    act();tick(1.1);assert(!state.gate[i],'open');
  }
  visit(2.1,-85.86);tick(1.3);assert(state.door===1,'card');
  visit(0,-112.5);tick(1.8);assert(state.pods===1,'pods');
  visit(2,-109);visit(-2,-119);tick(1.4);assert(state.post.every(v=>v===1),'columns');
  visit(0,-140.5);tick(2);assert(state.descent>.9,'end');
  console.log('PASS: views, battery, rails, breaker, cores, valves, shutters, access, pods, columns, lift');
}
