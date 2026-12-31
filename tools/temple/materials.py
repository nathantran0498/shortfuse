"""Bake TEMPLE's repeatable surfaces with OpenCV. Run from the repository root."""
from pathlib import Path
import cv2 as cv
import numpy as np

out=Path('assets/textures/temple')
out.mkdir(exist_ok=True,parents=True)
rng=np.random.default_rng(2159)

def write(key,im,quality=90):
    src=np.clip(im,0,255).astype('uint8')
    channels=[2,1,0,3] if src.shape[2]==4 else [2,1,0]
    assert cv.imwrite(str(out/(key+'.webp')),src[:,:,channels],[cv.IMWRITE_WEBP_QUALITY,quality])

def field(w,h):
    y,x=np.mgrid[:h,:w].astype('f')
    def noise(a,b=None):
        b=b or a
        return cv.remap(rng.standard_normal((b,a),dtype='f'),x*a/w,y*b/h,
                        cv.INTER_CUBIC,borderMode=cv.BORDER_WRAP)
    return x,y,noise

def relief(name,surface):
    # Centre differences wrap at the tile boundaries. UV origin is bottom left.
    h=cv.GaussianBlur(surface.astype('f'),(5,5),.92)
    n=np.stack([.5*(np.roll(h,1,1)-np.roll(h,-1,1)),
                .5*(np.roll(h,-1,0)-np.roll(h,1,0)),np.ones_like(h)],axis=2)
    write(name+'-n',128+127*n/np.linalg.norm(n,axis=2,keepdims=True),92)

def stone(name,wall):
    n=1024
    x,y,f=field(n,n)
    count=8 if wall else 4
    xx=x+f(32)*1.56+f(206)*.83
    yy=y+f(29)*1.48+f(183)*.75
    row=np.floor(yy*count/n).astype(int)%count
    width=256 if not wall else 1024/3
    sx=xx+(row%2)*width*.5
    col=np.floor(sx/width).astype(int)%(3 if wall else 4)
    dist=np.minimum(np.abs(sx%width-width/2)*-1+width/2,
                    n/count/2-np.abs(yy%(n/count)-n/count/2))
    macro=f(6)
    freckles=f(n)
    vein=f(58)+.54*f(167)+.21*f(365)
    quartz=f(10,85)+.7*f(32,209)
    line=np.abs(macro+.64*f(14)+quartz*.065)
    grain=5*macro+3*f(27)+6*vein+3*quartz+6*freckles-8*np.exp(-line**2/.009)
    pits=np.maximum(f(428)*1.2+freckles-.4*macro-2.24,0)
    broken=dist-np.maximum(0,vein*.84+macro*.2-.38)*3.8
    joint=np.clip((broken-.38)/6,0,1)
    edge=1-np.clip((broken-6)/3,0,1)
    grain+=rng.normal(0,8,(count,4))[row,col]-27*pits
    sand=([182,164,138] if wall else [158,148,139])+grain[:,:,None]
    green=np.clip((f(6)+.48*vein+.3*macro+1.32*edge-.8)*.66,0,1)
    if not wall:green*=.31
    lichen=np.array([86,105,60])+((vein*9+freckles*10+f(234)*9)[:,:,None])
    rock=sand+(lichen-sand)*green[:,:,None]
    rock+=((joint-1)*80+edge*joint*19)[:,:,None]
    height=3.65*joint+.24*vein+.13*quartz+.10*freckles-.69*pits+.42*green
    write(name,rock,90)
    relief(name,height)

def finishes():
    n=512
    x,y,f=field(n,n)
    noise=f(18)*6+f(119)*5+f(n)*6
    grain=f(5,234)+.62*f(18,396)
    wear=np.clip(f(8,29)+.55*f(60)+grain*.24-1.23,0,1)
    wood=np.array([228,202,183])+(noise+grain*13)[:,:,None]
    write('lacquer',wood-69*wear[:,:,None])
    corrosion=np.clip((f(7)+f(13,32)*.69+.45*f(67)+.21*f(289)-.64)*.98,0,1)
    gold=np.array([193,123,61])+(noise+.38*grain*9+16*f(11))[:,:,None]
    patina=np.array([60,121,101])+(noise*1.8)[:,:,None]
    write('bronze',gold+(patina-gold)*corrosion[:,:,None])
    ridge=(np.cos(x*np.pi/16)*.5+.5)**3
    lap=y%64
    value=32*ridge-29*np.exp(-lap*.046)+noise+19*lap/64
    write('tile',np.array([43,74,78])+value[:,:,None])
    relief('tile',ridge*4+lap*.059+noise*.013)

def lotus():
    # A repeating gilt lotus between two running-key borders. The same
    # central motif appears on the wooden fascia and the bronze bell.
    a=np.full((256,1024,3),(18,67,72),np.uint8)
    amber,bright,dark=(213,142,66),(255,209,116),(78,42,28)
    def stroke(points,c,width=3,loop=False):
        cv.polylines(a,[np.int32(points)],loop,c,width,cv.LINE_AA)
    for y in (6,46,210,250):stroke([(0,y),(1024,y)],bright,5)
    for i in range(16):
        for s in [-1,1]:
            run=[(i*64+x,128+s*y) for x,y in [(0,113),(48,113),(48,94),(22,94),(22,102),(33,102)]]
            stroke(run,amber,6)
        stroke([(i*64+61,85),(i*64+61,108)],amber,4)
    for i in range(4):
        x=128+256*i
        for side in [-1,1]:
            pts=[(x+side*j,128+int(27*np.sin((j-50)*.05))) for j in range(48,129)]
            stroke(pts,amber,5)
            cv.circle(a,(x+side*105,126),7,bright,-1,cv.LINE_AA)
        for k in range(12):
            angle=np.pi*k/6
            def point(u,v):return [x+u*np.cos(angle)-v*np.sin(angle),128+u*np.sin(angle)+v*np.cos(angle)]
            pts=[point(12,0),point(25,10),point(47,11),point(75 if k%2==0 else 60,0),point(47,-11),point(25,-10)]
            cv.fillPoly(a,[np.int32(pts)],dark)
            stroke(pts,bright if k%2==0 else amber,3,True)
            stroke([point(20,0),point(48,0)],amber,4)
        for r,col in [(22,bright),(16,dark),(11,amber)]:cv.circle(a,(x,128),r,col,-1,cv.LINE_AA)
    _,_,f=field(1024,256)
    write('lotus',a.astype('f')+((7*f(50,26)+8*f(512,128)))[:,:,None],96)

def ivy():
    # One alpha-tested canopy strip. Leaves are drawn in overlapping layers.
    a=np.zeros((512,1024,4),np.uint8)
    for k in range(2):
        for u in range(26,1015,36):
            h=rng.uniform(135,477) if not k else rng.uniform(58,229)
            drift=rng.uniform(-46,46)
            def at(t):return np.array([u+np.sin(t*8)*8+drift*t,h*t])
            cv.polylines(a,[np.int32([at(t) for t in np.linspace(0,1,29)])],False,(76,75,38,255),4)
            for j in range(int(h/14)):
                t=j*14/h
                leaf=at(t)
                side=(-1)**j
                vec=np.array([side*rng.uniform(.23,.98),rng.uniform(.54,1.05)])*rng.uniform(25,51)
                cross=np.array([-vec[1],vec[0]])*.41
                shade=np.array([80,105,50])*(rng.uniform(.64,1.31)+k*.23)
                for s in (-1,1):
                    ps=[leaf,leaf+cross*s,leaf+vec*.42+cross*s*1.2,leaf+vec]
                    color=tuple(map(int,shade*(1+.15*s)))+(255,)
                    cv.fillPoly(a,[np.int32(ps)],color,cv.LINE_AA)
    write('ivy',a)

stone('ashlar',True)
stone('paving',False)
finishes()
lotus()
ivy()
