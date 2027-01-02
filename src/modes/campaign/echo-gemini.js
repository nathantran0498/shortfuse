// MIRAGE. Effects are reconstructed from the two local animation clocks on every sample.
import * as T from '../../../vendor/three.module.min.js';
const V=(...v)=>new T.Vector3(...v);
const clamp=x=>Math.min(1,Math.max(0,x));
const fade=(t,a,b)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q)};
const pi=Math.PI,red=0xff4222,gold=0xffbf65,blue=0x16ceff,ice=0xbfffff,white=0xfff9eb;
const data=[
 ['A_Pose','Dáng gốc',2],['Ready','Sẵn sàng',2.8],['Walk','Đi bộ',1.2],['Run','Chạy',.8],['Evade','Né ngang',1.6],
 ['Flash','Chớp sáng',2.1,0],['Dash','Lướt áp sát',1.65,0],['Combo','Liên kích',2.33,0],
 ['Precision','Ngắm và bắn',3.2,1],['Shield','Khiên quang học',3.4,1],['Heal','Hồi phục',3.2,1],
 ['Hit_Head','Trúng đầu',1.1],['Hit_Body','Trúng thân',1.2],['Hit_Leg','Trúng chân',1.35],['Fall','Gục ngã',2.23],['Revive','Đứng dậy',2.1],
 ['Crossfire','Phối hợp',5.4,2],['Link_A','Hồi sinh Alpha',14.3,2],['Link_B','Hồi sinh Beta',14.3,2],['Sever','Phá liên kết',6.5,2]
];
export const sequences=data.map(([key,title,duration,solo=-1])=>({key,title,duration,solo}));
export const windowSeconds=10;
const fallAt=1.56;
export function score(key,t,i){
  if(key==='Crossfire'){
    if(i===0)return t<.8?['Ready',t]:t<2.45?['Dash',t-.8]:t<4.78?['Combo',t-2.45]:['Ready',t-4.78];
    return t<2.2?['Shield',t*3.4/2.2]:['Precision',t-2.2];
  }
  if(key.startsWith('Link')||key==='Sever'){
    const fallen=key==='Link_B'?1:0;
    if(i===fallen)return t<fallAt+10||key==='Sever'?['Fall',Math.min(2.23,t)]:['Revive',t-fallAt-10];
    if(key==='Sever')return t<3.52?['Shield',Math.min(3.4,t)]:['Fall',t-3.52];
    if(i===1){
      if(t<3.4)return ['Shield',t];
      if(t<6.6)return ['Precision',t-3.4];
      if(t<9.4)return ['Ready',t-6.6];
      if(t<12.6)return ['Heal',t-9.4];
    }else{
      if(t<2.1)return ['Flash',t];
      if(t<4.43)return ['Combo',t-2.1];
      if(t<6.03)return ['Evade',t-4.43];
    }
    return ['Ready',t%2.8];
  }
  return [key,t];
}
export function linkState(key,t){
  if(!key.startsWith('Link')&&key!=='Sever')return null;
  const fallen=key==='Link_B'?1:0;
  const elapsed=Math.max(0,t-fallAt);
  const broken=key==='Sever'&&t>=3.52;
  return {fallen,elapsed,broken,remaining:Math.max(0,windowSeconds-elapsed),active:t>=fallAt&&!broken&&elapsed<windowSeconds};
}
export function staging(key,i,pair){
  const s=i?1:-1;
  if(!pair)return [0,0,0,0];
  if(key==='Crossfire')return [s*.62,0,i?.35:-1.45,i?-.13:.045];
  if(key.startsWith('Link')||key==='Sever')return [s*.75,0,.22,-s*.24];
  return [s*(key==='A_Pose'?.75:.635),0,0,key==='A_Pose'?0:-s*.12];
}
export function actor(file){
  const mixer=new T.AnimationMixer(file.scene),model=file.scene;
  const clips=Object.fromEntries(file.animations.map(c=>[c.name,c]));
  let current=null,action=null;
  const bones={};
  model.traverse(o=>{if(o.isBone)bones[o.name]=o;});
  function at(key,t,i,pair){
    const [name,tm]=score(key,t,i);
    const clip=clips[name];if(!clip)throw new Error('Missing motion '+name);
    if(current!==name){
      mixer.stopAllAction();action=mixer.clipAction(clip);action.reset().setLoop(T.LoopOnce,1);
      action.clampWhenFinished=true;action.play();current=name;
    }
    const [x,y,z,yaw]=staging(key,i,pair);
    model.position.set(x,y,z);model.rotation.y=yaw;
    action.paused=false;action.time=Math.min(tm,clip.duration);mixer.update(0);model.updateMatrixWorld(true);
    const point=n=>bones[n].getWorldPosition(V());
    return {name,tm,i,point,yaw};
  }
  return {at,model,bones};
}
export function frameEffects(key,t,actors){
  const lines=[],lights=[],faces=[];
  const ray=(a,b,w,c,v=1)=>{if(v>0&&w>0)lines.push(...a,...b,w,c,v)};
  const glow=(a,r,c,v=1)=>{if(v>0&&r>0)lights.push(...a,r,c,v)};
  const tri=(a,b,c,color,op)=>{if(op>0)faces.push(...a,...b,...c,color,op)};
  const offset=(a,x,y,z)=>a.clone().add(V(x,y,z));
  function ring(at,r,w,color,opacity=1,plane='xz',arc=1,start=0,N=48){
    let last;
    for(let i=0;i<=N;i++){
      const u=start+pi*2*arc*i/N,x=r*Math.cos(u),y=r*Math.sin(u);
      const q=plane==='xz'?offset(at,x,0,y):offset(at,x,y,0);
      if(i)ray(last,q,w,color,opacity);last=q;
    }
  }
  function burst(p,age,color,scale=1){
    if(age<0||age>.53)return;
    const a=age/.53,v=1-a;
    for(let j=0;j<28;j++){
      const dir=V(Math.sin(j*9.42+.14*j),Math.cos(j*3.37)+.17,Math.sin(j*2.13)).normalize();
      const q=p.clone().addScaledVector(dir,(.09+.19*(1+Math.cos(j*13)))*a*scale*2);
      q.y-=.31*a*a;
      ray(q,q.clone().addScaledVector(dir,.081*scale*v),.006*v,j%3?color:white,v);
      if(j%3===0)glow(q,.03*v,color,v);
    }
    glow(p,.32*scale*v,color,v**3);glow(p,.14*v,white,2*v**4);
  }
  for(const who of actors){
    if(!who)continue;
    const {name:k,tm:u,point:P,i,yaw}=who;
    const c=i?blue:red,core=P('Core'),eye=P('Eye'),l=P('Palm_L'),r=P('Palm_R'),base=P('Root');
    const along=(p,x,y,z)=>p.clone().add(V(x,y,z).applyAxisAngle(V(0,1,0),yaw));
    const on=k==='Fall'?1-fade(u,.31,1.56):k==='Revive'?fade(u,0,.4):1;
    if(k!=='A_Pose'){
      glow(along(core,i?.019:-.019,0,.018),.087,c,.28*on*(.83+.17*Math.cos(t*5)));
      glow(eye,.059,c,.3*on);
    }
    if(k.startsWith('Hit')||k==='Fall'){
      const p=k==='Hit_Head'?eye:k==='Hit_Leg'?along(P('Knee_L'),0,.02,.082):core;
      burst(p,u-.2,gold,.85);
      if(k==='Fall'&&u>1.55)ring(P('Hips').setY(.012),.09+(u-1.55)*1.5,.009,c,Math.max(0,1-(u-1.55)*2)*.35);
    }
    if(k==='Flash'){
      const q=fade(u,.18,.84)*(1-fade(u,1.03,1.23));
      const p=along(r,0,.073,.092);
      glow(p,.25,red,q);glow(p,.095,white,q);
      for(let j=0;j<3;j++)ring(p,.15*q,.007,gold,q,'xy',.217,u*12+j*2.094,13);
      const a=u-1.03;
      if(a>=0&&a<.55){
        const v=1-a/.55;
        glow(p,.87,red,.87*v*v);glow(p,.48,white,1.28*v*v);
        ring(p,.16+a*2.6,.011,gold,v*v,'xy');
        for(let j=0;j<12;j++){
          const f=j*pi/6,d=(j%3?.4:1)*v;
          ray(p,offset(p,Math.cos(f)*d,Math.sin(f)*d,0),.013*v,white,v*v);
        }
      }
      burst(p,a,gold,1.15);
    }
    if(k==='Dash'){
      const q=fade(u,.24,.41)*(1-fade(u,.88,1.23));
      for(const side of ['L','R']){
        const jet=P('Jet_'+side);
        glow(jet,.18,red,q);
        for(let j=0;j<7;j++){
          const a=offset(jet,Math.cos(j)*.015,Math.sin(j)*.02,0);
          const b=offset(a,Math.cos(j)*.12*q,.13*q*Math.sin(j),-(.56+.22*j)*q);
          ray(a,b,.011*(1-j*.11)*q,j%2?red:gold,.82*q);
          glow(b,.044,red,q);
        }
        const arm=P('Emit_'+side);
        for(let j=0;j<10;j++)glow(offset(arm,0,.008*j,-j*q*.135),.12,c,q*(1-j/10)*.38);
      }
      ring(offset(base,0,.017,0),.11+.32*q,.008,red,q*.66);
    }
    if(k==='Combo'){
      for(let j=0;j<3;j++){
        const a=u-[.45,.97,1.67][j],v=clamp(1-Math.abs(a+.017)/.228);
        const p=j===1?l:r;
        if(v>0){
          const other=P(j===1?'Forearm_L':'Forearm_R');
          glow(p,.157,red,v);ray(p,other,.012*v,gold,v*.8);
          for(let h=0;h<4;h++){
            const end=offset(p,(j===1?1:-1)*(.23+.03*h),.09-h*.048,-v*(.47+.06*h));
            ray(end,p,.004+h*.001,red,v);
          }
        }
        burst(p,a,gold,.53);
      }
    }
    if(k==='Precision'){
      const q=fade(u,.35,.72)*(1-fade(u,1.78,1.88)),a=u-1.78;
      const p=P('Emit_R'),end=along(p,0,-.3,6.4);
      ray(eye,end,.0026,red,q*.90);glow(eye,.09,red,q);
      ring(p,.125*(1.1-.4*q),.004,ice,q,'xy');
      glow(p,.145,blue,q);
      if(a>=0&&a<.33){
        const v=1-a/.33;
        ray(p,end,.043*v,blue,v*.6);ray(p,end,.011*v,white,v);
        glow(p,.39,blue,v*.87);glow(p,.19,white,v*v);burst(p,a,ice,.62);
      }
    }
    if(k==='Shield'){
      const q=fade(u,.33,.71)*(1-fade(u,2.66,3.15));
      if(q>0){
        const p=along(base,0,1.05,.842);
        const wrap=(x,y)=>along(p,x*q,y*q,-x*x*.24*q);
        for(const arm of ['Emit_L','Emit_R']){
          const a=P(arm);glow(a,.182,blue,q*.8);ray(a,wrap(arm.endsWith('L')?.42:-.42,0),.004,blue,.62*q);
        }
        for(let col=-3;col<=3;col++)for(let row=-3;row<=3;row++){
          const x=col*.246,y=(row+Math.abs(col%2)*.5)*.284;
          if((x/.906)**2+(y/1.033)**2>1)continue;
          const center=wrap(x,y);
          const pulse=.5+.5*Math.sin(y*7-u*6);
          for(let j=0;j<6;j++){
            const pt=k=>wrap(x+.158*Math.cos(k*pi/3),y+.158*Math.sin(k*pi/3));
            const a=pt(j),b=pt(j+1);
            ray(a,b,.003,blue,q*(.26+.4*pulse));tri(center,a,b,0x038bff,q*(.065+.075*pulse));
          }
        }
        for(let j=0;j<8;j++){
          const a=u-.84-j*.214;if(a<-.16||a>.49)continue;
          const p=wrap(.57*Math.sin(9*j+.82),.64*Math.cos(18*j+.97));
          if(a<0){
            const b=along(p,.04,0,-14*a);
            ray(b,along(b,0,0,.42),.011,gold,1);
          }else{
            burst(p,a,ice,.62);ring(p,.025+a*.73,.009,ice,1-a/.49,'xy',1,0,26);
          }
        }
      }
    }
    if(k==='Heal'||k==='Revive'){
      const rev=k==='Revive',q=rev?fade(u,0,.3)*(1-fade(u,1.52,2.08)):fade(u,.27,.71)*(1-fade(u,2.54,3.17));
      const center=along(base,0,.019,rev?-.23:0);
      if(q>0){
        const rad=rev?.8:1.01;
        ring(center,rad*q,.011,c,q);ring(center,rad*q*.92,.004,ice,.78*q);
        for(let j=0;j<8;j++)ring(center,rad*q*.77,.014,c,q,'xz',.08,t*2+j*pi/4,8);
        glow(core,.29,c,q);glow(l,.17,c,q);glow(r,.17,c,q);
        for(let j=0;j<32;j++){
          const a=j*2.4+u*1.6,h=(u*.73+j*.817)%1,v=Math.sin(pi*h)*q;
          const p=offset(center,Math.cos(a)*.65*q,1.94*h,Math.sin(a)*.65*q);
          if(j%4===0){
            ray(offset(p,-.035,0,0),offset(p,.035,0,0),.008,c,v);
            ray(offset(p,0,-.035,0),offset(p,0,.035,0),.008,c,v);
          }else ray(p,offset(p,0,.095*v,0),.005,c,v);
          glow(p,.058,c,v*.55);
        }
      }
    }
  }
  const state=linkState(key,t);
  if(state&&actors.length===2&&t>=fallAt){
    const {fallen,elapsed,remaining,broken}=state;
    const p=actors[fallen].point('Core'),q=actors[1-fallen].point('Core');
    const color=fallen?blue:red;
    if(state.active){
      const anchor=p.clone().setY(.015);
      const v=fade(elapsed,0,.31);
      ring(anchor,.68,.007,color,v*.36);
      ring(anchor,.68,.019,color,v,'xz',remaining/windowSeconds,-pi*.5,72);
      for(let strand=-1;strand<=1;strand++){
        let last=q;
        for(let j=1;j<=36;j++){
          const a=j/36;
          const u=offset(q.clone().lerp(p,a),0,Math.sin(pi*a)*(.25+.063*strand*Math.sin(12*a-6*t)),.07*strand*Math.sin(a*pi)*Math.cos(a*12-6*t));
          ray(last,u,strand?.004:.007,strand?color:ice,v*(strand?.67:.72));
          if((t*1.6+1-a)%1<.115)glow(u,.081,color,v*.64);
          last=u;
        }
      }
      glow(p,.26,color,v*(.8+.19*Math.cos(9*t)));
    }else if(broken){burst(p,t-3.52,color);burst(q,t-3.52,blue);}
    else burst(p,elapsed-10,color,1.4);
  }
  return {lines,lights,faces};
}
