"""Build the three-lane Port arena. Run with Python, numpy and Pillow."""
from dock_mesh import box, beam, stripe, freight, truss, save, seed, ink, iron, yellow, white

W,L,G=24,34,27
walls,canopies,overhangs=[],[],[]
layout=dict(bounds=[W,L],walls=walls,canopies=canopies,overhangs=overhangs,baseLine=G,
            spawns=[[0,31.6],[-12,31.6],[12,31.6]],
            patrol=[[0,15],[8,9],[12,0],[19,-11],[0,-15],[-8,-9],[-12,0],[-19,11]])

def overhead(x,y,z,w,h,d,color):
    box(x,y,z,w,h,d,color,bottom=True)
    overhangs.append([x,z,w,d,y+h,y])

# Water, concrete deck, panel joints, stencilled cargo lanes and embedded tracks.
stripe(0,0,190,190,'367f92',-1.1)
box(0,-1.1,0,48,1.1,68,'989892')
for x in range(-24,25,4):stripe(x,0,.032,68,'606e70',.003)
for z in range(-32,33,4):stripe(0,z,48,.032,'606e70',.003)
for x in (-20,20):
    for r in (-.83,.83):
        stripe(x+r,0,.28,54,ink,.005)
        stripe(x+r,0,.14,54,'b7b7ac',.007)
for x in (-16,-4,4,16):
    for z in range(-24,26,3):stripe(x,z,.1,1.62,'ffe09b',.006)
for i in range(540):
    stripe(seed.uniform(-23,23),seed.uniform(-26,26),seed.uniform(.03,.45),
           seed.uniform(.02,.11),seed.choice(['b4b5ab','7e8484','828783']),.008)

def cargo(x,z,w,d,h,kind):
    walls.append([x,z,w,d,h,'perch' if h<2.9 else kind])
    stripe(x,z,w+.48,d+.48,'707573',.009)
    stripe(x,z,w+.19,d+.19,'455359',.011)
    freight(x,z,w,d,h,kind)

# A double stack in the central crossing. The two sides rotate through 180°.
cargo(0,0,5.6,4.5,5.5,'teal')
for side in (1,-1):
    for x,z,w,d,h,kind in [
        (-13,21,6.4,2.7,2.7,'teal'),(1.4,20,6.8,2.7,2.7,'rust'),(15,20,3,5.8,5.4,'teal'),
        (-21,15,3.6,2.6,1.45,'gold'),(-7,15,3.2,5.6,5.4,'rust'),(6.8,14,3.8,3,1.35,'crate'),
        (12,12,6.6,2.6,2.8,'teal'),(20,8,5.3,3,2.7,'rust'),(-14,8,6.8,3,2.7,'teal'),
        (-1.5,9,6,2.7,2.75,'teal'),(7,4,3,6,5.4,'rust'),(-8,2.7,3.5,2.8,1.35,'gold'),
        (-17,0,3.3,6,5.25,'rust'),(-13,3.6,2,2,1.55,'crate')]:
        cargo(side*x,side*z,w,d,h,kind)
    tint='22b7d4' if side==1 else 'eb6237'
    deep='15637b' if side==1 else 'a0422e'
    # The end warehouse encloses all three spawns. Each shutter faces one lane.
    box(0,0,side*(L+.22),48.7,6,.45,deep,.61)
    box(0,5.5,side*30.5,48.7,.42,8.6,iron,bottom=True)
    canopies.append([0,side*30.5,48.7,8.6,5.92,5.5])
    box(0,4.15,side*G,48,1.36,.72,deep,bottom=True)
    canopies.append([0,side*G,48,.72,5.51,4.15])
    box(0,5.15,side*G,48,.22,.84,tint)
    for x,w in [(-19.5,9),(-6,6),(6,6),(19.5,9)]:
        walls.append([x,side*G,w,.66,5.5,'bay'])
        box(x,0,side*G,w,5.45,.66,'425867',.68)
        for dz in [-.34,.34]:
            z=side*(G+dz)
            box(x,.2,z,w,.84,.038,deep)
            for i in range(w):box(x-w/2+.5+i,1.05,z,.065,3.1,.037,'536975')
            box(x,1.1,z,w,.15,.047,tint)
        for dx in (-1,1):
            u=x+dx*(w/2-.14)
            box(u,0,side*G,.26,4.19,.85,ink)
            for i in range(5):box(u,.12+i*.34,side*G,.27,.16,.88,yellow)
    for i,x in enumerate((-12,0,12),1):
        overhead(x,4.17,side*G,6.1,.12,1,'a1f6fc')
        overhead(x,3.99,side*G,6,.16,.56,tint)
        box(x,4.39,side*G,3,.64,.8,ink)
        for n in range(i):box(x+(n-(i-1)/2)*.38,4.48,side*G,.21,.45,.83,white)
        for z in (28.5,32):
            overhead(x,5.25,side*z,5,.2,.7,ink)
            overhead(x,5.19,side*z,4.7,.07,.38,'d1fbff')
        for dx in (-2.9,2.9):stripe(x+dx,side*30.5,.14,7,tint)
        for j in range(3):
            z=side*(28.5+j*.78)
            for dx in (-1,1):beam((x,.019,z),(x+.83*dx,.019,z+.4*side),.095,white)
        stripe(x,side*G,6,.22,tint)
        box(x,0,side*34,9,4.75,.11,ink)
        for k in range(20):box(x,.09+k*.22,side*33.93,8.6,.205,.04,iron)
    for x in range(-24,25,6):
        overhead(x,4.91,side*30.6,.29,.51,7.3,ink)
        box(x,0,side*34,.36,5.5,.46,tint)
    # Port skyline, safety rail, warning stripes and dockside cranes.
    x=side*(W+.18)
    box(x,0,0,.36,1.08,68,'637784',.52)
    box(x,1.08,0,.39,.1,68,yellow)
    box(x,1.18,0,.1,.075,68,ink)
    for j in range(-32,33,4):
        box(x,0,j,.42,1.38,.22,ink)
        stripe(side*23.68,j,.24,3.4,yellow)
    for z in (-30.6,30.6):box(x,0,z,.45,5.6,7.6,iron)
    for j in range(14):
        box(side*seed.uniform(41,57),-1.6,seed.uniform(-43,43),seed.uniform(4,10),
            seed.uniform(4,16),seed.uniform(4,8),'728895')
    for z in (-16*side,14*side):
        x=side*28
        truss(x-13,x+13,z,14,1.42,17)
        for dx in (-1,1):
            beam((x+dx*3,-1,z),(x+dx*.95,14,z),.85,'d98e32')
            beam((x,19,z),(x+dx*12,15.35,z),.085,ink)
        box(x,13,z,1.7,6,1.25,yellow,bottom=True)
        box(x,11.5,z,3.4,2.4,2.25,'db8036',bottom=True)
        box(x,12,z,3.5,1.35,2.35,'284957')
        for dx in (-.3,.3):beam((x-side*9+dx,14,z),(x-side*9+dx,8,z),.05,ink)
        box(x-side*9,7.65,z,1.6,.54,1,yellow,bottom=True)
    for x in range(-26,27,5):
        box(x,-1,side*44,5,seed.uniform(5,11),6,'829497')
save('Port',layout)
