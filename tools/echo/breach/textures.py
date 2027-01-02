"""Material authoring. Run from the project root with the raw cache as argv[1].
Inputs are Poly Haven CC0. Use --fetch once to populate an empty cache.
OpenCV works in BGR, so ARM is written in metalness/roughness/occlusion order.
"""
import sys, subprocess
from pathlib import Path
import cv2 as cv, numpy as np
cv.setNumThreads(2)
out=Path('assets/textures/breach')
out.mkdir(exist_ok=True,parents=True)
cache=Path(sys.argv[1])
cache.mkdir(exist_ok=True,parents=True)
rng=np.random.default_rng(17207)
n=1024
y,x=np.mgrid[:n,:n].astype('f')
def fetch(name,k):
    if k=='hdr':
        f=cache/(name+'.hdr')
        url=f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/{name}_2k.hdr'
    else:
        f=cache/f'{name}-{k}.jpg'
        url=f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{name}/{name}_{k}_1k.jpg'
    if not f.exists() and '--fetch' in sys.argv:
        subprocess.run(['curl','-fLSs','--retry','2',url,'-o',str(f)],check=True)
    assert f.exists(),name
    return cv.imread(str(f),-1).astype('f')
def noise(w,h=None):
    ar=rng.normal(0,1,(h or w,w)).astype('f')
    return cv.remap(ar,x*w/n,y*len(ar)/n,cv.INTER_CUBIC,borderMode=cv.BORDER_WRAP)
def save(name,a,q=84):
    assert cv.imwrite(str(out/(name+'.webp')),np.uint8(np.clip(a,0,255)),[cv.IMWRITE_WEBP_QUALITY,q])
def normal(h,amt):
    vx,vy=[(np.roll(h,-1,j)-np.roll(h,1,j))*amt for j in [1,0]]
    return np.dstack([np.ones_like(h),vy,-vx])
def unit(m):return m/np.maximum(.00001,np.linalg.norm(m,axis=2,keepdims=True))
def byte_norm(m):return 127.5+127.4*unit(m)
def grey(a):return cv.cvtColor(a,cv.COLOR_BGR2GRAY)
def pbr(name):
    raw=fetch(name,'diff')
    return grey(raw),unit((fetch(name,'nor_gl')-127.5)/127.5),fetch(name,'arm')
def mix(a,b,t):return a+(b-a)*t
def tonal(a,base,contrast):
    return base+np.clip((a-a.mean())/a.std(),-3.4,2.85)*contrast
def output(name,dif,nor,rough,size=768):
    assert np.isfinite(dif).all() and np.isfinite(nor).all()
    a=np.clip(rough,0,255)
    for suffix,data in [('',dif),('-n',byte_norm(nor)),('-r',a)]:
        if size!=n:data=cv.resize(data,(size,size),interpolation=cv.INTER_AREA)
        save(name+suffix,data,84 if suffix!='-n' else 88)
fine=noise(950);grain=noise(325);rock=noise(47);haze=noise(9);streak=noise(145,8)
# Wind scallops, snow crust, packed tyre grooves and smoother wet asphalt.
s,ns,rs=pbr('snow_02')
drift=noise(19,4)+.45*noise(61,12)
snow=tonal(s,229,10)+3*rock+3*fine+drift*4
# Sintered patches glint at low sun angles. Wind ridges break up the smooth apron.
crust=np.clip(.42*haze+.21*rock+.17*drift-.19,0,1)
snow-=crust*13
ns=.79*ns+.21*normal(snow,.051)
output('snow',snow,ns,rs[:,:,1]+haze*12-58*crust,1024)
a,na,ra=pbr('asphalt_snow');t,nt,rt=pbr('snow_04')
mask=np.clip((t-63)/158,0,1)
# Average tyre paths at roughly 2.35 m separation on the 6.4 m road tile.
tracks=np.zeros_like(x)
for lane in [324,700]:
    dx=x-lane-7*np.sin(2*np.pi*y/n)
    tracks+=np.where(abs(dx)<41,np.where((y+abs(dx)*.56)%16<8,.84,.52),0)
edge=np.minimum(x,n-x)/n
frost=np.clip(mask*.51+noise(12,4)*.16+noise(27,9)*.12+rock*.06+fine*.06-.06+np.maximum(.168-edge,0)*4.45-.52*tracks,0,1)
wet=np.clip(noise(13,7)*.54+noise(58,24)*.23+.6-frost*.82,0,1)
asph=tonal(a,111,20)-wet*21
rut=np.clip(tracks*.94+streak*.09,0,1)
road=mix(asph,snow,frost)-tracks*15-7*rut+4*grain
# Compacted frost on both sides of the cut made by the tread.
road+=np.clip(cv.GaussianBlur(rut,(0,0),4)-rut,0,1)*39
normal_road=mix(na,nt,frost[:,:,None])*.81+.19*normal(road,.014)
output('slush',road,normal_road,mix(ra[:,:,1]*.68,rt[:,:,1],frost)-wet*81+tracks*16,1024)
d,m,r=pbr('concrete_layers')
# Hairline seams and water stains under form ties.
runoff=np.clip(streak*.35+rock*.13+haze*.19,0,1)
cement=tonal(d,204,19)+streak*5+fine*4+rock*2+grain*3-runoff*21
for k in (0,512):
    cement[:,k:k+4]-=39;cement[k:k+4,:]-=45
    for j in (0,512):
        for a in (37,475):
            for b in (37,475):
                dy=(y-j-b)%1024
                cement-=np.exp(-((x-k-a+2*haze)/6)**2-dy/63)*(19+streak*4)
                cv.circle(cement,(k+a,j+b),7,91,-1)
                cv.ellipse(cement,(k+a,j+b),(6,6),0,0,180,238,1)
output('cement',cement,.76*m+.24*normal(cement,.021),r[:,:,1]*.91+streak*12-34*runoff,1024)
d,m,r=pbr('box_profile_metal_sheet')
wear=grey(fetch('worn_corrugated_iron','diff'))
sheet=tonal(d,214,9)+tonal(wear,0,11)-.26*(255-r[:,:,2])+streak*4.2
salt=np.clip((187-wear)*.014+.14*streak,0,1)
output('sheet',sheet-19*salt,m*.9+.1*normal(sheet,.021),r[:,:,1]+14+16*streak+noise(55,12)*12+42*salt,1024)
d,m,r=pbr('blue_metal_plate')
oxid=grey(fetch('rusty_metal_sheet','diff'))
specks=np.clip((oxid.mean()-oxid)/oxid.std()-1.58,0,1)
steel=tonal(d,224,11)+rock*3+grain*3+specks*23+streak*4
output('steel',steel,m*.86+.14*normal(steel,.019),105+specks*118+streak*15+r[:,:,1]*.32+grain*6)
for label,source,base,contrast,rough,size in [
    ('rock','rock_face_04',163,40,1,1024),('grip','metal_plate',180,22,.95,512),('deck','metal_plate_02',204,21,.85,768)]:
    d,m,r=pbr(source)
    a=tonal(d,base,contrast)
    gloss=r[:,:,1]*rough
    if label=='deck':
        # Recessed steel access tiles. Edge wear catches the control-room light.
        seam=np.minimum(x%512,y%512)
        a+=np.where(seam<4,-82,np.where(seam<7,26,0))
        dist=np.hypot(np.abs((x+256)%512-256)-26,np.abs((y+256)%512-256)-26)
        a+=np.where(dist<6,-75,np.where(dist<8,21,0))
        m=.76*m+.24*normal(a,.031)
        gloss=np.where(seam<5,236,gloss+6*haze)
        size=1024
    output(label,a,m,gloss,size)
# A woven dull truck cover with a broken vertical seam and canvas grain.
wave=noise(19,5)*8+noise(41,3)*4
cloth=209+wave+5*noise(134,59)+fine*4+6*np.sin(x*np.pi*.5)*np.cos(y*np.pi*.5)
cloth[:,506:518]-=29
cloth[np.mod(y[:,0],12)<6,509:512]+=58
folds=np.sin(x*.02454+.52*rock+streak*.07)
cloth+=7*folds-15*np.clip(streak*.6-haze*.34,0,1)
output('canvas',cloth,normal(cloth,.029),218+haze*8+7*folds,768)
# Dusk sky is also the environment reflection source. Keep the natural cloud detail.
sky=fetch('belfast_sunset_puresky','hdr')
linear=np.maximum(0,sky)*np.asarray([.73,.60,.58],'f')
ldr=linear/(.94+linear)
ldr=np.power(np.clip(ldr,0,1),1/2.2)
save('sky',ldr*255,93)
# A crossed pair of these cutouts forms one bough. The trunk is 3D.
bough=np.zeros((512,768,4),'uint8')
def twig(p,q,bgr,w):
    cv.line(bough,tuple(p.astype('i')),tuple(q.astype('i')),(*bgr,255),int(w),cv.LINE_AA)
def branch(p,q,gen,brightness):
    vec=q-p
    limb=np.linalg.norm(vec)
    side=np.array([-vec[1],vec[0]])/limb
    twig(p,q,(51,52,45),max(1,gen*5))
    for i in range((9,7,16)[gen]):
        frac=(i+.5)/(9,7,16)[gen]
        for s in (-1,1):
            A=p+vec*frac
            length=limb*rng.uniform(.175,.411)*(1-.79*frac)
            B=A+side*s*length+vec*.24*(1-.72*frac)
            if gen>0:branch(A,B,gen-1,brightness*rng.uniform(.76,1.17))
            else:
                twig(A,B,(57,63,41),4)
                if rng.random()<.75:
                    C=np.array((219,209,197))*brightness
                    twig(A,B,np.clip(C,70,255).astype('i').tolist(),rng.integers(2,6))
branch(np.array([2.,256]),np.array([694.,248]),2,1.04)
save('bough',bough,94)
# Ground contact is derived from the same footprint as gameplay. Only static
# architecture contributes. Do not paint the shadow of the moving truck here.
import json
walls=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {walls} from './src/maps/breach-layout.js';console.log(JSON.stringify(walls))"]))
height=np.zeros((2112,768),'f')
for cx,cz,w,d,top,name,lo in walls:
    if name in ['footing','rail']:continue
    a,b=int((cx+32-w/2)*12),int((cx+32+w/2)*12)
    c,e=int((cz+88-d/2)*12),int((cz+88+d/2)*12)
    cv.rectangle(height,(a,c),(b,e),float(min(1,(top-lo)*.55)),-1)
for x,z,w,d in [(-19,18,8,16),(-19,9,8,5)]:
    cv.rectangle(height,(int((x+32-w/2)*12),int((z+88-d/2)*12)),(int((x+32+w/2)*12),int((z+88+d/2)*12)),1.,-1)
ao=1-.64*cv.GaussianBlur(height,(0,0),4)-.48*cv.GaussianBlur(height,(0,0),15)-.32*cv.GaussianBlur(height,(0,0),46)
save('contact',255*np.clip(ao,.24,1),93)
