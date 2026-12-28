// Keep the colour and countdown together. A glancing hit cannot recolour a
// longer flash, including one seen through a controlled device.
export function applyFlash(kit,source,seconds) {
  if(kit.flash>seconds) return;
  kit.flash=kit.flashDuration=seconds;
  kit.flashSource=source;
}

export const flashColors={
  flash:{core:'#fff1b6',rim:'#ffac28',edge:'#f5670a',light:0xffb135},
  prism:{core:'#d8ffe3',rim:'#54f18c',edge:'#0fb25b',light:0x67ffa6},
  atomizer:{core:'#ffd7e8',rim:'#ffb1d3',edge:'#ee77aa',light:0xffb2d2}
};

export function glare(el,kit,alive) {
  const time=alive?kit.flash:0;
  const oil=kit.flashSource==='atomizer';
  el.style.opacity=time?(oil?1:Math.min(1,time*3)):0;
  if(!time) return;
  const source=kit.flashSource||'flash';
  if(el.dataset.source!==source) {
    el.dataset.source=source;
    const colors=flashColors[source];
    for(const key of ['core','rim','edge']) el.style.setProperty('--'+key,colors[key]);
  }
  const age=(kit.flashDuration||time)-time;
  if(oil) {
    let layer=el.firstElementChild;
    if(!layer) {
      layer=document.createElement('canvas');
      layer.width=960;layer.height=540;
      el.append(layer);
    }
    paintOil(layer.getContext('2d'),age);
    return;
  }
  // A single white bloom rolls back to a coloured afterimage. The base
  // layer stays opaque through exactly the same blind interval as before.
  el.style.setProperty('--bloom',Math.max(0,1-age/.45).toFixed(3));
}

// A continuous film covers the lens from the first hit to the last tick.
// Shape and velocity are deterministic, including when switching feeds.
function paintOil(c,t) {
  const spread=1-Math.exp(-t*13),fall=t*t;
  const base=c.createRadialGradient(452,235,20,480,270,574);
  base.addColorStop(0,'#ffdaea');base.addColorStop(.63,'#ffbdda');base.addColorStop(1,'#f088ae');
  c.fillStyle=base;c.fillRect(0,0,960,540);
  c.lineCap='round';
  // An expanding, scalloped splash spreads over the film. Its outer
  // lobes sag at different speeds as the initial impulse dissipates.
  const tau=Math.PI*2;
  for(let layer=0;layer<2;layer++) {
    c.save();
    c.translate(463,218+fall*24);
    c.scale(.35+spread*.72,.31+spread*.78);
    c.beginPath();
    for(let i=0;i<=360;i++) {
      const a=tau*i/360,phase=a+.3*layer;
      const ray=Math.sin(7*phase)+.65*Math.cos(12*phase)+.45*Math.sin(19*phase);
      const radius=315-layer*107+38*ray+57*Math.max(0,ray)**2;
      const x=radius*Math.cos(a),y=.68*radius*Math.sin(a);
      c.lineTo(x,y+Math.max(0,Math.sin(a))*fall*(14+9*ray));
    }
    c.closePath();
    const tint=c.createRadialGradient(0,-27,60,0,0,355-layer*76);
    tint.addColorStop(0,'#ffdaeb88');tint.addColorStop(1,'#ff92bda6');
    c.strokeStyle='#e7699c40';c.lineWidth=9;c.stroke();
    c.fillStyle=tint;c.fill();
    c.strokeStyle='#ffe6f0ba';c.lineWidth=2;c.stroke();
    c.restore();
  }
  c.beginPath();c.moveTo(-48,-32);
  for(let j=0;j<14;j++) {
    const x=22+72*j+15*Math.sin(j*12.3);
    const h=42+(1+Math.cos(j*4.3))*(48+fall*22)*spread;
    const w=10+6*Math.sin(j*7);
    c.bezierCurveTo(x-19,-38,x-w,h-35,x-w,h);
    c.bezierCurveTo(x-w,h+2*w,x+w,h+2*w,x+w,h);
    c.bezierCurveTo(x+w,h-35,x+17,-23,x+35,-32);
  }
  c.closePath();c.strokeStyle='#e76b9c66';c.lineWidth=5;c.stroke();
  c.fillStyle='#ffb6d3';c.fill();c.strokeStyle='#ffe7f3c9';c.lineWidth=1.8;c.stroke();
  for(let j=0;j<65;j++) {
    const a=2.4*j,r=4+(j%9)**2*.28,d=(74+j*8.7)*(.2+.84*spread);
    const x=472+1.36*d*Math.sin(a),y=226+d*Math.cos(a)+fall*(6+r*1.3);
    if(x<-35 || x>995 || y<-40 || y>580) continue;
    c.save();c.translate(x,y);
    c.rotate(-a*(1-spread));c.scale(r,r*(1+.8*(1-spread)+.18*t));
    const drop=c.createLinearGradient(0,-1,0,1);
    drop.addColorStop(0,'#df659a8c');drop.addColorStop(.62,'#ffafcb9e');drop.addColorStop(1,'#ffe4ef');
    c.fillStyle=drop;c.beginPath();c.arc(0,0,1,0,Math.PI*2);c.fill();
    c.strokeStyle='#ffe7f3';c.lineWidth=.15;
    c.beginPath();c.arc(0,0,.72,3.65,4.35);c.stroke();
    c.restore();
  }
}
