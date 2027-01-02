"""Painted railcar plate, periodic sealant, rain streaks, chipped edges and bolt wells."""
from pathlib import Path
import numpy as np, cv2 as cv
rng=np.random.default_rng(2607)
n=1024
y,x=np.mgrid[:n,:n].astype('f')
def noise(w,h):
    return cv.remap(rng.normal(size=(h,w)).astype('f'),x*w/n,y*h/n,cv.INTER_CUBIC,borderMode=cv.BORDER_WRAP)
def edge(t,l):
    return abs((t+l/2)%l-l/2)
p=np.minimum(edge(x,512),edge(y,512))
seam=np.clip(2.6-p,0,1)
lip=np.exp(-((p-4)/2)**2)
d=np.hypot(edge(x,512)-28,edge(y,512)-28)
bolts=np.exp(-((d-9)/1.8)**2)
heads=np.clip(7-d,0,1)
dust=noise(14,16); fine=noise(n,n)
streak=noise(200,7)*.68+noise(46,5)*.43
wear=np.clip((noise(100,140)+fine*.44+1.4*np.exp(-p/18)-2)*2,0,1)
scuff=np.zeros_like(p)
for i in range(300):
    u,v=rng.integers(n,size=2)
    cv.line(scuff,(u,v),(u+int(rng.normal()*30),v+int(rng.normal()*14)),.5+rng.random(),1)
grit=streak*6+dust*4+fine*3.7
albedo=223+grit-23*np.exp(-p/16)-117*seam+18*lip-118*bolts-36*heads-36*wear-27*scuff
height=.02*grit-2.7*seam+.6*lip-1.6*bolts+.42*heads-.48*wear-.45*scuff
a,b=[np.roll(height,-1,k)-np.roll(height,1,k) for k in [1,0]]
normal=np.dstack([np.ones_like(p),b,-a])
normal=127.5+127*normal/np.linalg.norm(normal,axis=2,keepdims=True)
rough=158+1.9*grit+42*seam-55*heads+32*bolts+23*wear+20*scuff
for suffix,data in [('',albedo),('-n',normal),('-r',rough)]:
    f=Path('assets/textures/transit')/('hull'+suffix+'.webp')
    assert cv.imwrite(str(f),np.clip(data,0,255).astype('uint8'),[cv.IMWRITE_WEBP_QUALITY,88])
    print(f, f.stat().st_size)
