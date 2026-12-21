"""Bake the Quay level and its gameplay metadata. Run with Python, numpy and Pillow."""
import io, json, random, struct, math
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
U = 1.82 / 1.70
W, L = 29*U, 40*U
# West and east limits for each strip of dock. Attackers face +Z, with A on their left.
bands = [
    (-L,-36,-10,13),(-36,-32,-23,20),(-32,-24,-27,25),(-24,-13,-24,30),
    (-13,-5,-29,W),(-5,4,-29,25),(4,11,-26,28),(11,20,-W,27),
    (20,25,-25,30),(25,31,-22,19),(31,36,-14,19),(36,L,-14,9)]
walls = []
def block(x1,x2,z1,z2,h,style,perch=False):
    walls.append([(x1+x2)/2,(z1+z2)/2,x2-x1,z2-z1,h,'perch' if perch else style,0,style])

# Close off each recess with solid geometry. Border structures never allow landings.
for i,(z1,z2,left,right) in enumerate(bands):
    if left>-W: block(-W,left,z1,z2,[6,5,7,5,6,7,5,6,5.5,8,6,7][i],'edge')
    if right<W: block(right,W,z1,z2,[6,8,5,4.8,6,5,5,6,4.8,6,7,6][i],'edge')
block(-10,13,-L,-L+.45,6,'edge')
block(-14,9,L-.45,L,6,'edge')
block(-W,-W+.45,11,20,5,'edge')
block(W-.45,W,-13,-5,5,'edge')

# Freight intake and Mid, broken up by two alternating stacks.
block(-4,3,-28,-25,3.9,'office')
block(8,13,-25,1.8,7,'warehouse')
block(-13,-8,-28,-3.5,6.5,'brick')
block(-8,.5,-19.3,-16.4,4.9,'teal')
block(-1,8,-11,-8,4.6,'rust')
block(-7.99,-4,-6.5,-3.5,2.70*U,'crate',True)
block(-2,3,-1.4,1.5,3.9,'office')
block(4.5,7,-15.7,-13.4,1.2,'crate')
block(-2.7,-.1,-23.1,-21,1.23,'crate')
block(4,6.5,-5.5,-3,2.55*U,'rust',True)
# A main. Open-air rail yard, offset stacks and a rail crane.
block(14,18,-34,-31.5,2.2,'crate')
block(21,25,-30,-26,4.7,'teal')
block(13,21,-21.5,-18.3,5.6,'rust')
block(24.5,30,-16.2,-13,2.55*U,'teal',True)
block(19.5,26,-10.5,-7.6,4.9,'teal')
block(13,16,-11,-5.5,1.4,'crate')
block(25,30,-6.9,-5,2,'crate')
block(15,20,-2,1,2.65*U,'rust',True)
block(23.5,25,1,4,3.8,'pillar')
block(17,22,6,9.2,4.8,'rust')
block(25.7,28,6,11,1.6,'crate')
# B main. A narrow customs hall opens on a recessed inspection yard.
block(-23,-19,-35.8,-32,2,'crate')
block(-19,-16,-29,-25,2.55*U,'crate',True)
block(-24,-17,-20,-17,5.8,'brick')
block(-15.7,-13,-14,-10,1.3,'crate')
block(-28,-23,-12.8,-9.5,3.4,'office')
block(-21.5,-17,-8.7,-5.8,2.6*U,'teal',True)
block(-25.6,-23.1,-4.1,2.7,2.2,'crate')
block(-18,-13,-2,3.4,6.2,'brick')
block(-26,-19,7.1,10,4.3,'office')
# Customs house, between the sites. A 9 m ridge separates even elevated positions.
block(-4.8,5.6,7.7,24.6,9,'tower')
block(-9.8,-4.8,11.8,16,7,'brick')
block(5.6,10.5,8.2,13,6.8,'warehouse')
block(-9,-6.5,2.8,6.8,3.2,'teal')
block(8.3,11,4,6.2,1.25,'crate')
block(-16,-13,6.6,11.4,4.2,'brick')
block(9.5,12,17,22.7,4,'office')
# Site A: a yellow gantry, sunken rail tracks, two climbable freight loads.
block(22.6,26.9,13.5,16.4,2.55*U,'rust',True)
block(11.6,14.2,12.4,15.4,2.68*U,'crate',True)
block(15.3,22,20.7,23.45,3.6,'teal')
block(24,26,18,20,4.9,'pillar')
block(6.8,9,21.7,25.5,1.45,'crate')
# Site B: an L of reinforced bonded storage and slatted bullion pallets.
block(-17,-14.4,12.4,16.8,2.55*U,'crate',True)
block(-14.4,-11.8,14,16.8,1.28,'gold')
block(-28.5,-25.4,15,19.9,2.64*U,'teal',True)
block(-24.8,-22.8,11.6,13.9,1.22,'gold')
block(-23.8,-16.8,22.3,24.85,5.4,'brick')
block(-13,-10.1,19.4,23,3.6,'office')
block(-8,-4.8,20.2,23.3,1.45,'crate')
# Rotation behind the spine. Keep the crosswalk open and break spawn sightlines.
block(-8.4,6.2,29.4,33,4,'office')
block(-18,-15,27,31,3.7,'teal')
block(13,15.7,26,31,2.3,'crate')
block(-13.9,-9.8,33.5,36.8,1.45,'crate')
block(7,12,32,35,2.2,'rust')

outline=[]
for z1,z2,l,r in bands: outline.extend([[l,z1],[l,z2]])
for z1,z2,l,r in reversed(bands): outline.extend([[r,z2],[r,z1]])
layout=dict(name='Quay',bounds=[W,L],outline=outline,walls=walls,
    spawns=[[0,39.7],[3,39.4],[-3,39.4],[6,38.8],[-6,38.8]],
    attackSpawns=[[0,-40],[3,-39.6],[-3,-39.6],[6,-39],[-6,-39]],
    sites=[dict(name='A',x=18,z=16),dict(name='B',x=-20,z=18)],bomb=[0,-35.5])

# Batched, indexed geometry with shared weathering, baked colour gradients and contact shade.
vertices, indices = [], []
seed=random.Random(719)
def rgb(col):
    return tuple((int(col[i:i+2],16)/255)**2.2 for i in (0,2,4))
def face(pts,col,shade=1,uv=(1,1),fade=1):
    start=len(vertices)
    a,b,c=pts[:3]
    ax,ay,az=[v-u for u,v in zip(a,b)]
    bx,by,bz=[v-u for u,v in zip(a,c)]
    n=(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)
    length=math.hypot(*n)
    normal=[i/length for i in n]
    u,v=uv
    for i,(x,y,z) in enumerate(pts):
        light=shade*(fade if i<2 else 1)
        vertices.append((x,y,z,*normal,*(k*light for k in rgb(col)),u if i in (1,2) else 0,v if i<2 else 0))
    indices.extend((start,start+1,start+2,start,start+2,start+3))
def box(x,y,z,w,h,d,col,fade=1,bottom=False):
    a,b=x-w/2,x+w/2
    j,k=z-d/2,z+d/2
    l,t=y,y+h
    face([(a,l,k),(b,l,k),(b,t,k),(a,t,k)],col,.99,(w/3,h/3),fade)
    face([(b,l,j),(a,l,j),(a,t,j),(b,t,j)],col,.95,(w/3,h/3),fade)
    face([(a,l,j),(a,l,k),(a,t,k),(a,t,j)],col,.91,(d/3,h/3),fade)
    face([(b,l,k),(b,l,j),(b,t,j),(b,t,k)],col,.98,(d/3,h/3),fade)
    face([(a,t,k),(b,t,k),(b,t,j),(a,t,j)],col,1,(w/3,d/3))
    if bottom: face([(a,l,j),(b,l,j),(b,l,k),(a,l,k)],col,.61,(w/3,d/3))
def beam(a,b,width,col):
    a,b=np.array(a),np.array(b)
    t=b-a
    t=t/np.linalg.norm(t)
    right=np.cross(t,[0,1,0] if abs(t[1])<.95 else [1,0,0])
    right=right/np.linalg.norm(right)*(width/2)
    up=np.cross(t,right)
    sides=[right+up,-right+up,-right-up,right-up]
    for u,v in zip(sides,sides[1:]+sides[:1]): face([a+u,a+v,b+v,b+u],col)
    face([b+i for i in sides],col)
    face([a+i for i in sides[::-1]],col)
def stripe(x,z,w,d,c,y=.012):
    a,b=x-w/2,x+w/2
    j,k=z-d/2,z+d/2
    face([(a,y,k),(b,y,k),(b,y,j),(a,y,j)],c,1,(w/3,d/3))
ink='253742';iron='445868';rust='b85536';yellow='ffc35b';white='f4ebce';sea='21828a'
for z1,z2,l,r in bands:
    box((l+r)/2,-.65,(z1+z2)/2,r-l,.65,z2-z1,'828984')
    for x in range(-30,31,4):
        if l<x<r: stripe(x,(z1+z2)/2,.027,z2-z1,'545d5b',.003)
    for z in range(-40,41,4):
        if z1<=z<z2: stripe((l+r)/2,z,r-l,.026,'545d5b',.003)
# Different ground finishes for the bonded warehouse and the loading rails.
stripe(-19,-7,11,20,'646c69',.006)
stripe(-19,18,12,12,'727574',.006)
for x in (15.2,16.8,22.6,24.2):
    stripe(x,1, .24,47,ink)
    stripe(x,1,.085,47,'c3b598',.014)
    for i in range(-21,25): stripe(x,i,.31,.078,'514742',.013)
for site in layout['sites']:
    x,z=site['x'],site['z']
    color=yellow if x>0 else '70f6e9'
    stripe(x,z,6,6,'74654c' if x>0 else '436269',.017)
    for s in [-1,1]:
        stripe(x+3*s,z,.14,6.1,color,.023)
        stripe(x,z+3*s,6.1,.14,color,.023)
        for i in range(12):
            stripe(x+s*2.7,z+i*.49-2.72,.20,.20,color,.024)
for x in (-16,6,18):
    for z in range(-30,11,2):
        stripe(x,z,.105,1.14,'d4b475',.021)
for i in range(540):
    x,z=seed.uniform(-28,28),seed.uniform(-34,36)
    if any(l+1<x<r-1 and z1<z<z2 for z1,z2,l,r in bands):
        stripe(x,z,seed.uniform(.03,.44),seed.uniform(.025,.12),seed.choice(['8b8d84','6a716d','959991']),.008)

def structure(x,z,w,d,h,kind):
    # Local frontage runs along U. V points out of the wall.
    brick=kind=='brick'
    edge=kind=='edge'
    office=kind in ('office','tower')
    base=seed.choice(['93948b','909996','a4a798']) if edge else 'a15d44' if brick else '487482' if office else '70898c'
    box(x,0,z,w,h,d,base,.5)
    box(x,.03,z,w+.048,.55,d+.048,'4b5757')
    box(x,h-.21,z,w+.14,.21,d+.14,ink,bottom=True)
    box(x,h-.33,z,w+.10,.08,d+.10,'c98b56' if brick else 'cad0c0')
    for axis in [0,1]:
        span,depth=(w,d) if not axis else (d,w)
        if span<1:continue
        for side in [-1,1]:
            def f(u,y,length,height,thick,color,offset=0,fade=1):
                v=side*(depth/2+offset)
                if not axis: box(x+u,y,z+v,length,height,thick,color,fade)
                else: box(x+v,y,z+u,thick,height,length,color,fade)
            if edge and (abs(x if axis else z)>20 and side*(x if axis else z)>0):continue
            n=max(1,round(span/3.3))
            for i in range(n+1):
                f((i/n-.5)*(span-.18),.08,.17,h-.19,.16,iron if not brick else '713f34')
            f(0,.62,span,.09,.11,yellow if x>0 else '55c0b5')
            if kind=='pillar':
                for y in [.8,1.2,3.8,4.2]:f(0,y,span,.18,.08,yellow)
                continue
            if brick:
                for i in range(1,int(h/.27)):
                    f(0,i*.27,span,.022,.024,'734b3c')
            for i in range(n):
                u=span*((i+.5)/n-.5)
                width=span/n-.43
                if width<.5:continue
                if office or brick or (not edge and i%2==0):
                    y=h-1.68
                    f(u,y-.08,width+.14,1.05,.081,ink,.03)
                    for j in range(3):
                        f(u+width*(j-1)/3,y,width/3-.052,.85,.045,seed.choice(['57737b','405969','263e4a','94ada8']),.07,.56)
                    f(u,y+.54,width,.053,.08,ink,.079)
                    f(u,y-.19,width+.30,.13,.24,iron,.04)
                if (i%3==0 or office) and width>1.35 and h>3.6:
                    f(u,.045,width,2.49,.07,ink,.02)
                    f(u,.12,width-.2,2.29,.04,'58656a' if x<0 else '806055',.045,.6)
                    for j in range(13):f(u,.22+j*.17,width-.2,.041,.04,'384b53',.07)
                    f(u,2.59,width+.28,.1,.28,iron,.06)
                    f(u,2.72,.74,.094,.09,'ffdc9c',.04)
                elif not brick and width>1.0:
                    for j in range(int(width/.33)):
                        f(u-width/2+.18+.33*j,.84,.05,min(1.93,h-1.4),.035,'646f70')
    if not edge and w>3 and d>2 and h>4:
        box(x,h,z,1.86,.68,1.4,iron)
        for i in range(6):box(x,h+.08+.092*i,z,1.61,.043,1.46,ink)
        box(x,h+.60,z,2,.13,1.58,'829395')

def freight(x,z,w,d,h,kind):
    layers=2 if h>4 else 1
    for layer in range(layers):
        y=layer*h/layers
        height=h/layers
        timber=kind in ('crate','gold')
        color='a5764c' if timber else rust if kind=='rust' else sea
        if layer:color=seed.choice(['b47b38','486775','874939'])
        rim='5e4939' if timber else '314854'
        box(x,y,z,w,height,d,color,.61)
        for k in [.035,height-.12]:box(x,y+k,z,w+.056,.086,d+.056,rim)
        for axis in [0,1]:
            span,depth=(w,d) if not axis else (d,w)
            def f(u,j,ww,hh,c,off=.018):
                if not axis:box(x+u,y+j,z,ww,hh,depth+off*2,c)
                else:box(x,y+j,z+u,depth+off*2,hh,ww,c)
            # Narrow battens on both sides.
            for side in [-1,1]:
                f(side*(span/2-.08),.03,.14,height-.06,rim,off=.04)
            if timber:
                for t in range(1,int(height/.26)):f(0,t*.26,span-.17,.018,'715238')
                for t in [-1,0,1]:f(t*span*.33,.02,.103,height-.04,'403c36',off=.039)
                f(0,height*.57,span,.13,'e9ae4c' if kind=='gold' else 'cb9761',off=.041)
            else:
                count=max(3,int(span/.275))
                for i in range(count-1): f(span*((i+1)/count-.5),.17,.072,height-.34,'944534' if color==rust else '1e5861',off=.026)
                if span<=depth:
                    for u in [-.34,-.12,.12,.34]:
                        f(u*span,.13,.05,height-.26,'b7b7a4',off=.072)
                        for j in [.34,height-.46]:f(u*span,j,.13,.09,ink,off=.083)
                f(-span*.26,height*.67,span*.19,height*.19,white,off=.039)
                for i in range(4):f(-span*.32+i*.038*span,height*.69,.022*span,.12*height,ink,off=.046)
                f(span*.31,.27,.21,.2,yellow,off=.052)
for x,z,w,d,h,_,base,kind in walls:
    if kind!='edge':
        stripe(x,z,w+.44,d+.44,'676d69',.009)
        stripe(x,z,w+.19,d+.19,'444f52',.011)
    if kind in ['rust','teal','crate','gold']: freight(x,z,w,d,h,kind)
    else: structure(x,z,w,d,h,kind)

# A: a disused gantry spanning the rail heads, with its legs on solid cover.
def truss(x1,x2,z,y,h,n):
    for top in [0,h]:box((x1+x2)/2,y+top,z,x2-x1,.19,.32,yellow,bottom=True)
    for i in range(n):
        a=x1+(x2-x1)*i/n
        b=a+(x2-x1)/n
        beam((a,y+.1+(i%2)*h,z),(b,y+.1+(1-i%2)*h,z),.126,yellow)
# Slabs above head level block arcing throws but are not navigation obstacles.
canopies=layout['canopies']=[]
def canopy(x,y,z,w,h,d,color):
    box(x,y,z,w,h,d,color,bottom=True)
    canopies.append([x,z,w,d,y+h,y])

for z in [18.5,19.5]:
    truss(8,34,z,8.15,1.53,21)
    canopies.append([21,z,26,.32,8.34,8.15])
    for x in (10.72,25):
        beam((x-.57,3.99,z),(x+.3,8.33,z),.42,'dd9536')
        beam((x+.56,3.99,z),(x-.35,8.33,z),.39,yellow)
canopy(23,8.05,19,2.34,1.18,2.17,'e4972f')
box(23,8.42,19,2.38,.61,2.21,ink)
for x in (17.68,18.32):beam((x,9.74,19),(x,8.36,19),.049,ink)
canopy(18,8.04,19,1.18,.4,.68,yellow)
# B main: a roof of spaced steel ribs, skylights and exposed pipework.
for z in [-19,-14,-9,-4]:
    # The east truss is bolted to the customs hall. Reinforced cross-beams
    # tie the exposed side to the perimeter behind the recessed loading lane.
    beam((-12.64,6.43,z),(-12.64,8.55,z),.31,iron)
    beam((-12.64,6.43,z),(-15.1,8.55,z),.22,iron)
    beam((-25.5,8.51,z),(-29.55,8.51,z),.27,iron)
    beam((-29.55,5,z),(-29.55,8.6,z),.34,iron)
    for s in [-1,1]:
        beam((-19,10.64,z),(-19+s*6.5,8.49,z),.29,'524747')
        beam((-19,8.61,z),(-19+s*6.5,8.49,z),.17,iron)
        beam((-19,10.54,z),(-19+s*3,8.56,z),.15,iron)
        for j in range(4):
            x=-19+s*(j+.5)*1.63
            y=10.70-(j+.5)*.534
            canopy(x,y,z+1.84,1.65,.10,3.74,'51636a')
            beam((x,y-.03,z-.18),(x,y-.03,z+4.95),.12,iron)
    canopy(-19,8.41,z,2.25,.1,.29,'ffe6a9')
for x in [-21.6,-21,-16]:
    canopy(x,8.17,-10,.24,.21,20,'bb673b')
# Warehouse B faces the customs gate. Industrial vent stacks mark it from a distance.
for x in (-22.7,-21,-19.3):
    box(x,5.4,23.4,1.1,3.2,1.1,'947369')
    for y in [6.6,8.27]:box(x,y,23.4,1.18,.19,1.18,white)
box(-20,5.36,23.42,7.8,.25,3.8,'466464',bottom=True)
# Navigation tower at the split.
box(.4,9,14.5,6.7,2.37,6,'b0afa3')
box(.4,9.48,14.5,6.86,1.4,6.17,'2a4856')
box(.4,11.34,14.5,7.4,.31,6.79,'c06443',bottom=True)
for i in range(6):box(-2.7+i*1.25,9.43,14.5,.12,1.6,6.22,'ded5bc')
for x,h in [(-1,3),(1,5.3)]:
    box(x,11.6,14,.12,h,.12,iron)
    box(x,11.6+h,14,.22,.18,.22,'ff6e45')
    for i in [1,2]:box(x,11.5+h-i*.63,14,1.5,.08,.09,'b6bcb0')
# Sea, distant breakwater, cargo cranes and abandoned port skyline.
# Worn paint and damp seams collect along the feet of the older structures.
for x,z,w,d,h,_,base,kind in walls:
    if kind not in ('brick','rust','warehouse','edge','office'):continue
    for side in (-1,1):
        for axis in (0,1):
            length,depth=(w,d) if axis==0 else (d,w)
            for i in range(int(length*2.6)):
                u=seed.uniform(-.47,.47)*length
                v=(depth/2+.034)*side
                hue=seed.choice(['5d6548','455640','595745','6a603e','836744'])
                size=seed.uniform(.045,.42)
                height=seed.uniform(.04,.27)
                if kind=='rust':hue=seed.choice(['713624','824737','995438'])
                if axis==0:box(x+u,.04,z+v,size,height,.012,hue)
                else:box(x+v,.04,z+u,.012,height,size,hue)
stripe(0,0,205,210,'417a85',-1.38)
for s in [-1,1]:
    for i in range(22):
        x=s*seed.uniform(48,65)
        z=seed.uniform(-51,50)
        box(x,-2,z,seed.uniform(4,10),seed.uniform(6,17),seed.uniform(5,11),'637c86')
    for x in range(-37,39,8):
        box(x,-1.6,s*54,8,seed.uniform(4,14),7,'73838b')
for x,z in [(38,-11),(-38,16),(-34,-32),(19,47)]:
    for sign in [-1,1]:
        beam((x+sign*3.1,-2,z),(x+.82*sign,14,z),.92,rust)
        beam((x,22,z),(x+sign*10.2,15,z),.09,ink)
    box(x,13,z,3.2,3.15,3.2,rust,bottom=True)
    box(x,16,z,.35,6,.39,rust)
    truss(x-12,x+13,z,13.6,1.16,22)
    beam((x+8,14,z),(x+8,5,z),.063,ink)
    box(x+8,5,z,1.2,.57,.6,rust,bottom=True)

# One indexed primitive and one tileable, neutral texture for the whole dock.
def save():
    rng=np.random.default_rng(314)
    noise=np.full((512,512),243,dtype='f')
    for count,amplitude in [(16,6),(64,5),(256,4),(512,5)]:
        tile=Image.fromarray(rng.normal(size=(count,count)).astype('f'))
        noise+=amplitude*np.asarray(tile.resize((512,512),Image.Resampling.BICUBIC))
    noise-=rng.exponential(4,(512,512))
    noise-=np.maximum(0,rng.normal(0,1,(1,512))-1.5)*21
    im=Image.fromarray(noise.clip(120,255).astype('uint8')).convert('RGB')
    stream=io.BytesIO()
    im.save(stream,format='JPEG',quality=92)
    data=bytearray()
    views=[]
    def add(buf):
        views.append(dict(buffer=0,byteOffset=len(data),byteLength=len(buf)))
        data.extend(buf)
        data.extend(bytes(-len(data)%4))
        return len(views)-1
    v=np.array(vertices,dtype='<f4')
    accessors=[]
    for lo,hi in [(0,3),(3,6),(6,9),(9,11)]:
        part=v[:,lo:hi]
        accessors.append(dict(bufferView=add(part.tobytes()),componentType=5126,count=len(v),type='VEC'+str(hi-lo),min=part.min(0).tolist(),max=part.max(0).tolist()))
    accessors.append(dict(bufferView=add(np.array(indices,dtype='<u4').tobytes()),componentType=5125,count=len(indices),type='SCALAR'))
    gltf=dict(asset=dict(version='2.0',generator='Shortfuse Quay'),scene=0,scenes=[dict(nodes=[0])],
        nodes=[dict(name='Quay',mesh=0,extras=layout)],meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,COLOR_0=2,TEXCOORD_0=3),indices=4,material=0)])],
        images=[dict(bufferView=add(stream.getvalue()),mimeType='image/jpeg')],textures=[dict(source=0)],
        materials=[dict(name='Salt and steel',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=.07,roughnessFactor=.87))],
        bufferViews=views,accessors=accessors,buffers=[dict(byteLength=len(data))])
    meta=json.dumps(gltf,separators=(',',':')).encode()
    meta+=b' '*(-len(meta)%4)
    glb=struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(data),len(meta),b'JSON')+meta+struct.pack('<I4s',len(data),b'BIN\0')+data
    (root/'models'/'Quay.glb').write_bytes(glb)
    print(len(walls),'colliders,',len(indices)//3,'triangles,',len(glb),'bytes')
if __name__=='__main__':
    save()
