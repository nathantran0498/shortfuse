"""Tileable worn enamel and non-slip service plate for HELIOS equipment."""
import cv2 as cv
import numpy as np
from pathlib import Path
rng=np.random.default_rng(94207)
n=768
y,x=np.mgrid[:n,:n].astype('f')
def noise(w,h=None):
    a=rng.normal(size=(h or w,w)).astype('f')
    return cv.remap(a,x*w/n,y*len(a)/n,cv.INTER_CUBIC,borderMode=cv.BORDER_WRAP)
def write(name,diffuse,height,rough):
    vx,vy=[(np.roll(height,-1,j)-np.roll(height,1,j)) for j in [1,0]]
    norm=np.dstack([np.ones_like(x),vy,-vx])
    norm=127.5+127*norm/np.linalg.norm(norm,axis=2,keepdims=True)
    for suf,a in [('',diffuse),('-n',norm),('-r',rough)]:
        out=Path('assets/textures/breach')/(name+suf+'.webp')
        assert cv.imwrite(str(out),np.clip(a,0,255).astype('uint8'),[cv.IMWRITE_WEBP_QUALITY,88])
        print(out,out.stat().st_size)
grain=noise(n)
chips=np.clip((.62*noise(142)+.44*grain+.71*noise(28)-1.86)*2,0,1)
drain=noise(164,6)*.55+noise(49,5)*.45
wear=noise(9)+drain+.4*noise(83,20)
# Wrapped scratches and pits with distinct albedo, normal and gloss responses.
scuff=np.zeros_like(x)
for i in range(265):
    a=rng.integers(0,n,size=2)
    b=a+(int(rng.normal(0,17)),int(rng.normal(0,7)))
    for offset in [(0,0),(n,0),(-n,0),(0,n),(0,-n)]:
        cv.line(scuff,a+offset,b+offset,float(rng.uniform(.08,1)),1)
wear+=.62*noise(27)
write('enamel',220+wear*9+grain*5-chips*52+scuff*45,grain*.035+wear*.028-.53*chips-.23*scuff,171+wear*13+chips*68+grain*6-scuff*53)
# Punched grille. Staggered holes with a rolled edge and a darker core.
r=np.hypot((x+12*(y//24%2))%24-12,y%24-12)
lip=np.exp(-((r-9)/1.5)**2)
holes=np.clip(8-r,0,1)
write('grille',164+grain*4+wear*8-138*holes+68*lip,.63*lip-1.6*holes+.02*grain,183+wear*8+holes*61-58*lip)
