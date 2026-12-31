import * as T from '../../vendor/three.module.min.js';
import {batch,texture} from './map-geometry.js';

// One print run per material, even for the loose sheets scattered in Mid.
function statement(c) {
  c.fillStyle='#f8f0db';c.fillRect(0,0,256,352);
  c.fillStyle='#184448';c.fillRect(16,20,224,52);
  c.font='800 26px "Be Vietnam"';c.fillStyle='#f9d992';
  c.fillText('A U R E L I A',29,55);
  for(let i=0;i<9;i++) {
    c.fillStyle=i%2?'#c4c9c1':'#e4ddd2';c.fillRect(16,93+21*i,224,21);
    c.fillStyle='#506568';c.fillRect(24,101+21*i,76+i*6,4);c.fillRect(174,101+21*i,48,4);
  }
  c.strokeStyle='#b7382b';c.lineWidth=4;
  c.beginPath();c.arc(191,275,37,0,Math.PI*2);c.stroke();
  c.fillStyle='#b7382b';c.font='800 30px "Be Vietnam"';c.fillText('A',179,286);
}

function display(c) {
  c.fillStyle='#0a282e';c.fillRect(0,0,512,276);
  c.fillStyle='#236065';c.fillRect(0,0,512,45);
  c.fillStyle='#ffdf98';c.font='800 23px "Be Vietnam"';
  c.fillText('AURELIA',20,31);
  c.fillStyle='#c7eff1';c.font='800 14px "Be Vietnam"';c.fillText('VAULT   /   ACCESS',351,29);
  for(let i=0;i<9;i++) {
    c.fillStyle='#356871';c.fillRect(26,72+i*19,273,1);
    c.fillStyle='#78aba6';c.fillRect(26,80+i*19,80+(i*107)%135,5);
    c.fillStyle=i===5?'#f9bc64':'#71ddd4';c.fillRect(254,80+i*19,37,5);
  }
  c.fillStyle='#183b42';c.fillRect(317,65,177,178);
  c.strokeStyle='#e6ad53';c.lineWidth=9;
  c.beginPath();c.arc(405,155,64,0,Math.PI*2);c.stroke();
  c.strokeStyle='#88d7cb';c.strokeRect(375,146,60,49);
  c.beginPath();c.arc(405,145,19,Math.PI,2*Math.PI);c.stroke();
}

function panes(c,cold) {
  const g=c.createLinearGradient(0,0,0,512);
  for(const [i,col] of (cold?['#376482','#b6f6ff','#527693']:['#eea956','#fff5c3','#f3b670']).entries())
    g.addColorStop(i/2,col);
  c.fillStyle=g;c.fillRect(0,0,768,512);
  if(cold) {
    for(let i=0;i<512;i+=14) {
      c.fillStyle='#13375172';c.fillRect(0,i,768,5);
      c.fillStyle='#ffffff95';c.fillRect(0,i+5,768,2);
    }
  } else {
    // Leaded sunburst over the opal glass. The verticals join the mullions.
    for(let i=-11;i<=11;i++) {
      const a=i*Math.PI/23;
      c.lineWidth=i%3?5:10;c.strokeStyle=i%3?'#e0aa59':'#745344';
      c.beginPath();c.moveTo(384,512);c.lineTo(384+650*Math.sin(a),512-650*Math.cos(a));c.stroke();
    }
    for(let r=186;r>=142;r-=22) {
      c.fillStyle='#fff6cb';c.strokeStyle='#b78147';c.lineWidth=6;
      c.beginPath();c.arc(384,512,r,Math.PI,Math.PI*2);c.fill();c.stroke();
    }
  }
  for(const n of [8,29,36]) {
    c.lineWidth=5;c.strokeStyle=cold?'#406079':'#57382c';c.strokeRect(n,n,768-2*n,512-2*n);
  }
}

export function bankPrint(scene) {
  const card=texture(256,352,statement);
  const papers=batch(scene,new T.MeshLambertMaterial({map:card,vertexColors:true}),false,false);
  const lit=(map)=>batch(scene,new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide}),false,false);
  const screens=lit(texture(512,276,display));
  const glass=[false,true].map(cold=>lit(texture(768,512,c=>panes(c,cold))));
  function windowPane(x,y,z,cold) {
    const corner=(u,v)=>[x,y+v*1.48,z+u*2.175];
    glass[+cold].quad(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),0xffffff);
  }
  function screen(x,y,z,a) {
    const at=(u,v)=>[x+Math.cos(a)*u-.052*Math.sin(a),y+v,z-Math.sin(a)*u-.052*Math.cos(a)];
    screens.quad(at(.43,-.235),at(-.43,-.235),at(-.43,.235),at(.43,.235),0xffffff);
  }
  function paper(x,y,z,a,w,d,color) {
    const at=(u,v)=>[x+Math.cos(a)*u*w+Math.sin(a)*v*d,y,z-Math.sin(a)*u*w+Math.cos(a)*v*d];
    papers.quad(at(-.5,.5),at(.5,.5),at(.5,-.5),at(-.5,-.5),color);
  }
  function finish() {
    for(const b of [papers,screens,...glass]) b.finish();
  }
  return {paper,screen,windowPane,finish};
}
