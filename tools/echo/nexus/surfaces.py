"""Build periodic lab PBR from millimetre-spaced panel grooves, tool marks & droplets."""
import cv2 as cv,numpy as np
from pathlib import Path
out=Path('assets/textures/nexus')
rng=np.random.default_rng(10019)
n=1024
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
# Tool-cut anti-slip joints at 81.25 cm intervals. The colour is tinted at the mesh.
dust=noise(23,23);grain=noise(n,n);u=x%256;v=y%256
joint=np.minimum(np.minimum(edge(u,256),edge(v,256)),(edge(u,256)+edge(v,256)-23)*.707+.01)
slot=cv.GaussianBlur(((np.abs(joint)<2.4)|(abs(edge(u,256)+edge(v,256)-23)<2)).astype('f'),(5,5),.8)
stud=abs(np.hypot(edge(u,256)-17,edge(v,256)-17)-3)<1.6
mark=(np.minimum(edge(u,256),edge(v,256))<5)*.8
scuff=np.zeros_like(x)
for i in range(420):
 a,b=rng.integers(n,size=2)
 cv.line(scuff,(a,b),(a+int(rng.normal()*29),b+int(rng.normal()*13)),rng.random(),1)
wear=noise(13,13)*.58+noise(128,144)*.28+grain*.16
pack('floor',211+wear*7-105*slot-74*stud-13*mark+scuff*40,wear*.055-1.98*slot-.64*stud-.3*scuff,158+23*wear+54*slot-scuff*58)
# Brushed titanium with stamped seams and channel fasteners
s=noise(n,25);rib=np.exp(-edge(x+2,512)**2/5)+np.exp(-edge(y,512)**2/4)
bolts=(np.hypot(edge(x,512)-21,edge(y,512)-21)<6).astype('f')
pack('titanium',224+4*s+dust*3+grain*2-rib*87-bolts*68+scuff*33,.065*s+grain*.018-.28*scuff-rib*1.25-bolts*.7,175+s*17+wear*15+63*rib)
# Satin white porcelain; narrow, rounded recessed borders
d=np.hypot(np.maximum(0,30-edge(x,512)),np.maximum(0,30-edge(y,512)))
seam=np.clip((d-24)/3,0,1)
pack('silica',239+grain*1.6+dust*2-seam*76,grain*.014-seam*2,134+noise(121,130)*6+dust*11+seam*103)
