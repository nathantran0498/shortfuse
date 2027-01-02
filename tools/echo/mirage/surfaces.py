"""Build periodic lab PBR from millimetre-spaced panel grooves, tool marks & droplets."""
import cv2 as cv,numpy as np
from pathlib import Path
out=Path('assets/textures/mirage')
rng=np.random.default_rng(7749)
n=768
y,x=np.mgrid[:n,:n].astype(np.float32)
def noise(w,h):
 return cv.remap(rng.normal(size=(h,w)).astype('f'),x*w/n,y*h/n,cv.INTER_CUBIC,borderMode=cv.BORDER_WRAP)
def edge(u,l): return abs((u+l/2)%l-l/2)
def write(name,v,q=87):
 path=out/(name+'.webp')
 assert cv.imwrite(str(path),np.clip(v,0,255).astype('uint8'),[cv.IMWRITE_WEBP_QUALITY,q])
 a=cv.imread(str(path))
 print(name,path.stat().st_size,'range',a.min(),a.max())
def pack(name,color,h,r):
 u,v=[np.roll(h,1,axis)-np.roll(h,-1,axis) for axis in [1,0]]
 norm=np.dstack((np.ones_like(h),-v,u))
 write(name,color);write(name+'-n',127.5+127*norm/np.linalg.norm(norm,axis=2,keepdims=True),92)
 write(name+'-r',r)
dust=noise(13,12);grain=noise(n,n)
scuff=np.zeros_like(dust)
for i in range(130):
 u,v=rng.integers(n,size=2)
 cv.line(scuff,(u,v),(u+int(rng.normal()*24),v+int(rng.normal()*9)),rng.random(),1)
seam=np.minimum(edge(x,384),edge(y,384))
p=np.exp(-(seam/1.35)**2);lip=np.exp(-((seam-2.5)/1.3)**2)
d=np.hypot(edge(x,384)-14,edge(y,384)-14)
hole=np.exp(-((d-4.6)/.91)**2)
f=np.clip(4-d,0,1)
pack('ceramic',228+3*dust+2.3*grain-117*p+17*lip-94*hole-25*f-31*scuff,
     -1.18*p+.12*lip-.87*hole-.32*f+.009*grain-.09*scuff,
     106+14*dust+5*grain+53*p+58*scuff-50*f)
brush=noise(7,n)*5+noise(112,n)*3+1.8*grain
pack('alloy',214+brush-23*scuff+2*dust,.003*brush-.15*scuff,124+brush*1.26+14*dust)
drops=np.zeros_like(grain)
for i in range(1250):
 u,v=rng.integers(n,size=2)
 if dust[v,u]<-.5:continue
 r=max(1,min(6,int(rng.exponential(1.37))))
 cv.ellipse(drops,(u,v),(r,round(r*1.37)),0,0,360,r*.39,-1)
drops=cv.GaussianBlur(drops,(7,7),1.2)
pack('vellum',251-12*drops+2*dust,drops+.002*grain+.015*noise(70,3),40+11*dust+21*drops+4*grain)
