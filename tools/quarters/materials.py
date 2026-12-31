"""Tileable wet paving, brickwork and plaster for QUARTERS. No source photos."""
from pathlib import Path
import numpy as np
import cv2 as cv

root = Path('assets/textures/quarters')
root.mkdir(exist_ok=True, parents=True)
rng = np.random.default_rng(4207)
N = 768
y, x = np.mgrid[:N, :N].astype('f')/N

def noise(width, height=None):
    height = height or width
    return cv.remap(rng.standard_normal((height, width), dtype='f'), x*width, y*height,
                    cv.INTER_CUBIC, borderMode=cv.BORDER_WRAP)

def save(key, values):
    if values.ndim == 2:
        values = cv.cvtColor(values.astype('f'), cv.COLOR_GRAY2RGB)
    pixels = values.clip(0, 255).astype('uint8')
    assert cv.imwrite(str(root/(key+'.webp')), pixels[:, :, ::-1], [cv.IMWRITE_WEBP_QUALITY, 90])

grit = noise(638)
worn = noise(4)+noise(13)*.33+noise(43)*.19+noise(120)*.07
# Old lime wash over rough, mottled grey masonry. Dark exposure at the
# base of each storey, with narrow rain tracks and small islands of paint.
rain = noise(52, 3) + .8*noise(154, 6) + .3*noise(313,13)
island = noise(4, 6)+noise(18, 20)*.46+noise(80)*.28+.21*grit
erosion = np.clip((island + .4*rain + np.exp(-10*(1-y))*2.35 - 1.39)*2.35,0,1)
ground = np.exp(-13*(1-y))
wash = 241 + 9*worn + grit*9 + 6*noise(123) - np.maximum(rain,0)*10
save('lime', wash-erosion*(68+grit*16)-ground*42)
save('stone', 190+18*worn+11*grit+13*island-31*erosion+9*noise(136))
grain = noise(90,4)*10+noise(183,13)*8+noise(507,6)*7+8*grit
gap = np.minimum((x*8)%1,1-(x*8)%1)
save('wood', (192+grain+12*worn+12*noise(8,1))*(.48+.52*np.clip(gap*29,0,1))+22*(abs(gap-.04)<.012))
p = (x*22)%1
save('iron', (184+6*grit+7*rain+10*worn-43*erosion)*(1+.16*np.cos(p*6.28)) + 29*(p<.035))
fold = 14*np.sin(56.54*x+2*noise(4,1))+10*noise(38,4)+8*grit+6*noise(129,38)
flower = np.hypot(np.sin(x*25.13),np.sin(y*25.13))
save('damask', 200+fold+29*(abs(flower-.78)<.066)+42*(abs(flower-.41)<.09)+33*(abs(flower-.92)<.04))
for key, cols, rows in [('street', 7, 10), ('silk', 9, 9), ('kiln', 13, 30)]:
    u = (x*cols + (np.floor(y*rows)%2)*(.5 if cols!=rows else 0)) % cols
    v = y*rows
    d = np.minimum(abs(u-u.round())/cols,abs(v-v.round())/rows)*N + grit*.68
    joints = np.clip(d*.55, 0, 1)
    glaze = np.clip(worn*.55+.43,0,1)
    glint = np.clip(1-abs(d-2.2),0,1)
    stone = rng.uniform(-28, 20, (rows,cols))[v.astype(int),u.astype(int)]
    grain = 4*grit + 6*noise(88)+worn*8
    save(key, (194 + grain*1.4 + stone)*(.47+.53*joints) + glint*38 - 24*glaze + 8*island)
    if key=='kiln':
        continue
    h = 1.7*joints+.012*grain + .22*noise(17)
    dx = np.roll(h,1,1)-np.roll(h,-1,1)
    dz = np.roll(h,-1,0)-np.roll(h,1,0)
    normal = np.stack((dx,dz,np.ones_like(h)*2),axis=2)
    save(key+'-n', 128+127*normal/np.linalg.norm(normal,axis=2)[:,:,None])
    save(key+'-s', (glaze*188+49)*joints)

# Ambient occlusion and soft bounce under roofed areas, sampled in world
# space. Export the actual collision layout so this never drifts from AI.
import json, subprocess
plan = json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {quartersLayout,streetTrees} from './src/maps/quarters-layout.js'; console.log(JSON.stringify({...quartersLayout(),streetTrees}));"]))
scale = 20
W,H=68*scale,84*scale
def coverage(rects):
    mask=np.zeros((H,W),np.uint8)
    for cx,cz,w,d,*_ in rects:
        mask[round((cz+42-d/2)*scale):round((cz+42+d/2)*scale),
             round((cx+34-w/2)*scale):round((cx+34+w/2)*scale)]=255
    return mask
def blur(m,r):
    return cv.GaussianBlur(m.astype('f'),(0,0),scale*r)/255
m=coverage(plan['walls'])
occlusion=cv.distanceTransform(255-m,cv.DIST_L2,5)/scale
room=blur(coverage(plan['canopies']),.84)
ao = 1-.46*np.exp(-occlusion*4.4)-.22*np.exp(-occlusion*.79)-.19*blur(m,1.41)
Z,X=np.mgrid[:H,:W].astype('f')/scale
X-=34;Z-=42
glass=np.exp(-((X+24.2)*.39)**4)*np.exp(-((Z-20)/9)**8)
# Occlusion, roof coverage, clerestory spill.
save('light-map',255*np.dstack((np.clip(ao,0,1),room,glass)))

# Scatter a second, fine leaf layer for the penumbra of the tree crowns.
# The red channel holds a signed variation around a neutral 50% grey.
tone=np.full((H,W),.5,dtype='f')
def crown(cx,cz,r):
    area=int(scale*r)
    d=2*area
    a,b=round((cx+34)*scale)-area,round((cz+42)*scale)-area
    local=np.zeros((d,d),np.float32)
    for i in range(200):
        fx,fz = rng.normal(area,area*.47,2)
        for _ in range(35):
            px,pz = rng.normal([fx,fz],.32*scale,2).astype(int)
            cv.ellipse(local,(px,pz),(int(rng.integers(1,4)),int(rng.integers(1,3))),
                        float(rng.random()*180),0,360,.79,-1)
    iy,ix=np.mgrid[-area:area,-area:area]/area
    alpha=np.clip((1-ix**2-iy**2)*1.56,0,1)
    cut=(slice(max(0,-b),min(d,H-b)),slice(max(0,-a),min(d,W-a)))
    portion=tone[max(b,0):b+d,max(a,0):a+d]
    lit=cv.GaussianBlur(1-local,(7,7),1.1)
    portion[:]=portion*(1-alpha[cut])+np.clip(lit[cut]**1.3*1.36,.04,1)*alpha[cut]
# Project from the trunk towards the actual branching centre. Match the
# direction of the sun at (-23, 34, -13), leaving soft shade at the foot.
for x0,z0,dx,dz,size in plan['streetTrees']:
    crown(x0+dx+.5*5.8*23/34,z0+dz+.5*5.8*13/34,4.78*size)
save('leaf-map',tone*255)
cloud=noise(4,7)+noise(11,13)*.56+noise(28,43)*.23+noise(55,84)*.15+noise(129,202)*.09
save('clouds',np.clip(.68-.57*cloud,0,1)*255)

# Handloom silk. A dense twill, warp slubs and woven flower medallions
# use the same continuous coordinates as the stitched selvedges.
rng=np.random.default_rng(5211)
tau=np.pi*2
weave=np.sin(192*tau*x)*np.sin(192*tau*y)+.54*np.sin(116*tau*(x-y))
thread=noise(270,5)+.49*noise(7,193)+.48*noise(511)
px,py=x*5,y*7
mx=(px+.5*(np.floor(py)%2))%1-.5
my=py%1-.5
r=np.hypot(mx,my)
theta=np.arctan2(my,mx)
petal=.224+.082*np.cos(6*theta)
def cord(distance,w=.012):
    return np.clip(1-np.abs(distance)/w,0,1)
pattern=cord(r-petal,.018)+cord(r-.098)+.65*cord(r-.359)+.72*cord(r-.41,.009)
pattern+=.45*cord(np.abs(mx)+np.abs(my)-.54,.018)
save('loom',197+weave*15+6.9*thread+34*pattern+19*(r<petal)+6*noise(10,5))
height=.068*weave+.014*thread+.15*pattern+.13*noise(20,3)
dx,dz=np.roll(height,1,1)-np.roll(height,-1,1),np.roll(height,-1,0)-np.roll(height,1,0)
normal=np.dstack((dx,dz,np.ones_like(dx)))
save('loom-n',128+127*normal/np.linalg.norm(normal,axis=2)[:,:,None])
save('canvas', 217+weave*17+thread*8+noise(21,4)*7+noise(11)*8)
furrow=noise(43,4)+.58*noise(113,18)+.29*noise(199,7)
save('bark',163+25*furrow+17*noise(16,3)+8*noise(511)-np.clip(furrow-1,0,1)*64)
