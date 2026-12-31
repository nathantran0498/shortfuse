"""Bake the LAB surface set. Run from the project root with OpenCV and NumPy."""
from pathlib import Path
import cv2 as cv
import numpy as np

out = Path('assets/textures/lab')
out.mkdir(exist_ok=True)
rng = np.random.default_rng(7007)
ink, steel, silver, frost = '101d27', '4d6371', 'a7b7b9', 'e3f2ef'
amber, ice, dark = 'ffb442', '74f9ff', '09151e'


def rgb(value):
    return tuple(bytes.fromhex(value)) if isinstance(value, str) else value


def blank(w, h, c):
    a = np.empty((h, w, 3), np.uint8)
    a[:] = rgb(c)
    return a


def rect(a, x, y, w, h, c):
    cv.rectangle(a, (x, y), (x+w-1, y+h-1), rgb(c), -1)


def line(a, x, y, u, v, c, width=2):
    cv.line(a, (x, y), (u, v), rgb(c), width, cv.LINE_AA)


def text(a, s, x, y, k, c, w=1):
    cv.putText(a, s, (x, y), cv.FONT_HERSHEY_DUPLEX, k, rgb(c), w, cv.LINE_AA)


def plate(a, x, y, w, h, cut, c, rim=3):
    p = np.array([(x+cut,y),(x+w-cut,y),(x+w,y+cut),(x+w,y+h-cut),
                  (x+w-cut,y+h),(x+cut,y+h),(x,y+h-cut),(x,y+cut)], np.int32)
    cv.fillConvexPoly(a, p, rgb(c), cv.LINE_AA)
    cv.polylines(a, [p], True, rgb(ink), rim, cv.LINE_AA)
    if rim > 1:
        line(a, x+cut+1, y+rim, x+w-cut-1, y+rim, frost, max(1, rim//2))
        line(a, x+rim, y+cut+1, x+rim, y+h-cut-1, silver, max(1,rim//2))


def bolts(a, x, y, w, h, r=7):
    for i in (x,x+w):
        for j in (y,y+h):
            for k,c in [(r,ink),(r-2,'83969c'),(max(1,r//2),'2a404e')]:
                cv.circle(a,(i,j),k,rgb(c),-1,cv.LINE_AA)
            line(a,i-2,j+2,i+2,j-2,ink,1)


def grille(a, x, y, w, h, step):
    rect(a,x-3,y-3,w+6,h+6,steel)
    rect(a,x,y,w,h,dark)
    for v in range(y+5,y+h-step+2,step):
        rect(a,x+4,v,w-8,step//2,'374d5b')
        rect(a,x+5,v,w-10,1,'aabfc4')
    for u in range(x+90,x+w-10,95):
        rect(a,u,y,6,h,ink)


def hazard(a,x,y,w,h):
    rect(a,x,y,w,h,ink)
    for u in range(x+h,x+w-h,h):
        line(a,u,y+3,u-h+6,y+h-4,amber,max(3,h//3))


def label(a, x, y, code, accent=amber):
    rect(a,x,y,169,55,'e8eeea')
    rect(a,x,y,12,55,accent)
    text(a,code,x+17,y+20,.47,ink)
    for j in range(x+18,x+160,4):
        rect(a,j,y+26,int(rng.integers(1,4)),23,ink)


def finish(a, name, strength=1, quality=85):
    # Fine directional grain, machined edges and broader paint variation.
    h,w=a.shape[:2]
    grain=rng.standard_normal((h,w)).astype('f')
    cloud=cv.resize(rng.standard_normal((h//44,w//44)).astype('f'),(w,h),interpolation=cv.INTER_CUBIC)
    luma=cv.cvtColor(a,cv.COLOR_RGB2GRAY).astype('f')
    edge=cv.GaussianBlur(luma,(0,0),1.2)-cv.GaussianBlur(luma,(0,0),6)
    grain=grain*3.5+cv.blur(grain,(25,1))*15+cloud*2.7
    wear=(grain*strength+edge*.22)[:,:,None]
    pixels=np.clip(a.astype('f')+wear,0,255).astype(np.uint8)
    assert cv.imwrite(str(out/(name+'.webp')),pixels[:,:,::-1],[cv.IMWRITE_WEBP_QUALITY,quality])


def cladding():
    a=blank(768,2048,ink)
    for y,h,c in [(6,360,'425664'),(374,172,'2f4555'),(555,332,'9eb2b8'),
                  (894,330,'c6d3d2'),(1231,288,'9bacad'),(1526,123,'617780'),(1657,378,'344a5a')]:
        plate(a,8,y,750,h,19,c,5)
        bolts(a,38,y+26,692,h-52)
    for x in (70,386):
        grille(a,x,110,306,130,16)
        grille(a,x,1730,306,207,20)
    for x in (64,674):
        for y in (614,976,1398):
            plate(a,x,y,28,80,6,'516776')
            rect(a,x+7,y+12,14,56,'293d48')
    for x in (137,563):
        rect(a,x,464,68,11,'a2d1d6')
    plate(a,66,726,635,74,13,'728a94')
    grille(a,92,745,585,40,9)
    rect(a,23,1268,721,85,'203544')
    rect(a,23,1353,721,11,frost)
    label(a,130,1409,'PANEL   /   07')
    text(a,'L-07',513,1463,1.02,'455d69',2)
    for y in (982,1122):
        line(a,197,y,563,y,'aababa',3)
    for i in range(6):
        rect(a,130+i*14,1164,8,14,'647a81')
    v = np.interp(np.arange(2048),[0,300,483,553,840,1170,1540,1910,2047],
                  [.45,1,.6,.87,1,.84,.76,.67,.3])
    u = np.interp(np.arange(768),[0,15,70,684,735,767],[.52,.8,1,1,.91,.6])
    finish(np.clip(a*u[None,:,None]*v[:,None,None],0,255).astype('uint8'),'bulkhead')


def deck():
    # Single metre-independent greyscale tile for the colour, AO and relief passes.
    a=blank(512,512,'646464')
    plate(a,3,3,505,505,12,'ececec',3)
    for x,y in [(37,37),(37,475),(475,37),(475,475)]:
        cv.circle(a,(x,y),9,(100,)*3,-1,cv.LINE_AA)
        cv.circle(a,(x,y),6,(165,)*3,-1,cv.LINE_AA)
        line(a,x-3,y+3,x+3,y-3,(78,)*3,2)
    for y in (33,470):
        plate(a,218,y,76,10,4,'999999',1)
    for i in range(135):
        x,y=rng.integers(12,448,2)
        line(a,x,y,x+int(rng.integers(4,48)),y+int(rng.integers(-19,21)),(int(rng.integers(196,255)),)*3,1)
    finish(a,'deck',1.7,86)
    roof=blank(512,1024,'101825')
    for y in (0,512):
        plate(roof,3,y+3,505,505,19,'344452',6)
        for x in (30,456):
            rect(roof,x,y+35,25,442,'1c2b3b')
        if y:
            grille(roof,97,y+70,318,372,20)
        else:
            for i in range(5):
                plate(roof,107+i*65,40,38,430,7,'233344',1)
    finish(roof,'soffit',.7,86)


def server(a):
    plate(a,5,4,500,1526,20,'1e3341')
    rect(a,20,18,470,1498,dark)
    for x in (21,465):
        rect(a,x,16,24,1502,'617685')
        for y in range(32,1500,27):
            rect(a,x+6,y,11,14,dark)
    for n in range(9):
        y=144+n*149
        plate(a,53,y,405,137,10,'384d58')
        rect(a,62,y+9,387,27,'7b9099')
        rect(a,66,y+15,64,15,ink)
        rect(a,70,y+16,55,10,amber if n%4==0 else ice)
        text(a,'NODE   /   0'+str(9-n),152,y+29,.43,dark)
        for i in range(8):
            x=68+i*46
            rect(a,x,y+44,41,82,dark)
            grille(a,x+4,y+50,33,45,7)
            rect(a,x+4,y+102,33,18,'576d79')
            rect(a,x+10,y+107,9,6,ice if rng.random()<.6 else 'abc263')
    label(a,65,58,'SF-R   /   07',ice)
    grille(a,269,55,168,50,10)


def cabinet(a):
    plate(a,8,8,1007,1007,42,'455d6b',6)
    for n in range(2):
        x=36+n*484
        plate(a,x,46,468,937,31,'213645',5)
        bolts(a,x+30,90,408,850,10)
        for y in (132,579):
            grille(a,x+38,y,391,294,17)
        plate(a,x+24,448,420,100,14,'627987')
        label(a,x+57,468,'RELAY   /   7C',ice)
        for i in range(4):
            rect(a,x+301+i*22,478,13,38,'162937')


def freight(a):
    plate(a,9,8,1005,1007,62,'bd5b22',9)
    plate(a,66,67,892,889,76,'e48831',9)
    for x in (107,718):
        for i in range(3):
            plate(a,x+i*64,195,53,565,24,'a04c20',5)
        rect(a,x,803,180,46,'713c25')
        hazard(a,x+8,809,164,34)
    plate(a,343,132,336,746,54,'be6224',6)
    plate(a,366,319,290,372,29,'293946',5)
    text(a,'CRYO',404,404,2.5,frost,4)
    text(a,'07',389,582,6.3,'c9d5d4',12)
    text(a,'TRANSPORT',398,646,1.18,amber,2)
    label(a,423,742,'A7   /   COLD')
    bolts(a,71,68,881,882,13)
    for x in (166,727):
        rect(a,x,95,140,42,ink)
        rect(a,x+17,103,106,16,'6a7375')


def bench(a):
    for j in range(3):
        y=4+j*169
        plate(a,6,y,499,162,8,'abbfc3',4)
        plate(a,102,y+22,308,42,9,'314b56',2)
        rect(a,120,y+36,272,11,'a1b4ba')
        rect(a,28,y+100,92,24,'ebf0ec')
        text(a,'SAMPLE 0'+str(j+1),31,y+118,.38,'29414c')
        bolts(a,437,y+93,38,36)


def screen(a):
    rect(a,0,0,512,320,'072534')
    for x in range(15,490,23):
        line(a,x,59,x,259,'12404d',1)
    for y in range(59,259,19):
        line(a,15,y,490,y,'12404d',1)
    text(a,'SPECIMEN  07',16,37,.89,ice,2)
    text(a,'LIVE',415,37,.65,'c2ff70')
    cv.circle(a,(395,29),6,rgb('c2ff70'),-1,cv.LINE_AA)
    for r in (99,91,76,53):
        cv.circle(a,(131,158),r,rgb('2b7087'),2,cv.LINE_AA)
    for j in range(12):
        cv.ellipse(a,(131,158),(83,83),0,j*30,j*30+22,rgb(ice),5,cv.LINE_AA)
    for j in range(7):
        cv.ellipse(a,(131,158),(61,22),j*25,0,360,rgb('a7eac9'),1,cv.LINE_AA)
    for j in range(2):
        for x in range(229,479):
            y=118+j*96+int(13*np.sin(x*.1)+16*np.sin(.22*x+j)*np.cos(.17*x))
            line(a,x,y,x+1,y,ice if j else amber,2)
    for j in range(29):
        rect(a,20+16*j,282,12,10,ice if j<23 else steel)
    text(a,'DNA  /  07',240,84,.47,frost)
    text(a,'SPECTRAL  SCAN',240,179,.47,frost)


def atlas():
    a=blank(2048,2048,dark)
    server(a[:1536,:512])
    cabinet(a[:1024,512:1536])
    freight(a[1024:,512:1536])
    bench(a[:512,1536:])
    screen(a[1536:1856,:512])
    label(a,26,1924,'SECURE  07')
    hazard(a,270,1930,220,42)
    door=a[512:1536,1536:]
    for j in range(3):
        y=5+339*j
        plate(door,4,y,501,332,39,'728792',6)
        plate(door,30,y+58,445,225,32,'435968',5)
        for i in range(3):
            plate(door,58,y+84+54*i,386,34,11,'283d4e')
        bolts(door,44,y+42,416,235,9)
    lock=a[1536:,1536:]
    plate(lock,6,6,499,499,26,'516a79',4)
    grille(lock,48,49,416,256,14)
    hazard(lock,39,338,431,39)
    label(lock,46,403,'CORE  /  02')
    bolts(lock,32,31,450,450,9)
    finish(a,'instruments',.72,87)


if __name__=='__main__':
    cladding()
    deck()
    atlas()
