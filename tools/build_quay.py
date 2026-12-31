"""Bake the Quay level and its gameplay metadata. See README for bake dependencies."""
from dock_mesh import beam, stripe, truss, save, seed, ink, iron, rust, yellow, white
from quay_materials import box, finish_maps, freight, part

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
# Two continuous spines separate both outer approaches from Mid. The rail wall
# bends around the orange boost stack, leaving the short exit at x=15.5 open.
ridge=8.55
block(8,13,-28.5,1.8,ridge,'warehouse')
block(13,15,-2,1,ridge,'bulkhead')
block(13,17,1,1.8,ridge,'bulkhead')
block(16.4,17,1.8,11.4,ridge,'bulkhead')
block(-13,-8,-28.5,-3.5,ridge,'brick')
block(-8,.5,-19.3,-16.4,4.9,'teal')
block(-1,8,-11,-8,4.6,'rust')
block(-8,-4,-6.5,-3.5,2.70*U,'crate',True)
block(-2,3,-1.4,1.5,3.9,'office')
block(4.5,7,-15.7,-13.4,1.2,'crate')
block(-2.7,-.1,-23.1,-21,1.23,'crate')
block(4,6.5,-5.5,-3,2.55*U,'rust',True)
# A main. Open-air rail yard, offset stacks and a rail crane.
block(14,18,-34,-31.5,2.2,'crate')
block(21,25,-30,-26,4.7,'teal')
block(13,21,-21.5,-18.3,5.6,'rust')
block(24.5,W-.45,-16.2,-13,2.55*U,'teal',True)
block(19.5,26,-10.5,-7.6,4.9,'teal')
block(13,16,-11,-5.5,1.4,'crate')
block(25,W-.45,-6.9,-5,2,'crate')
block(15,20,-2,1,2.65*U,'rust',True)
block(23.5,25,1,4,3.8,'pillar')
block(17,22,6,9.2,4.8,'rust')
block(25.7,28,6,11,1.6,'crate')
# B main. A narrow customs hall opens on a recessed inspection yard.
block(-23,-19,-36,-32,2,'crate')
block(-19,-16,-29,-25,2.55*U,'crate',True)
block(-24,-17,-20,-17,5.8,'brick')
block(-15.7,-13,-14,-10,1.3,'crate')
block(-28,-23,-13,-9.5,3.4,'office')
block(-21.5,-17,-8.7,-5.8,2.6*U,'teal',True)
block(-25.6,-23.1,-4.1,2.7,2.2,'crate')
block(-18,-12.9,-3.5,3.4,ridge,'brick')
block(-26,-19,7.1,10,4.3,'office')
# Customs house, between the sites. A 9 m ridge separates even elevated positions.
block(-4.8,5.6,7.7,24.6,9,'tower')
block(-9.8,-4.8,11.8,16,7,'brick')
block(5.6,10.5,8.2,13,6.8,'warehouse')
block(-9,-6.5,2.8,6.8,3.2,'teal')
block(8.3,11,4,6.2,1.25,'crate')
block(-16,-13,3.4,11.4,ridge,'brick')
block(9.5,12,17,22.7,4,'office')
# Site A: a yellow gantry, sunken rail tracks, two climbable freight loads.
block(22.6,27,13.5,16.4,2.55*U,'rust',True)
block(11.6,14.2,12.4,15.4,2.68*U,'crate',True)
block(15.3,22,20.7,23.45,3.6,'teal')
block(24,26,18,20,4.9,'pillar')
block(6.8,9.5,21.7,25.5,1.45,'crate')
# Site B: an L of reinforced bonded storage and slatted bullion pallets.
block(-17,-14.4,12.4,16.8,2.55*U,'crate',True)
block(-14.4,-11.8,14,16.8,1.28,'gold')
block(-28.5,-25.4,15,20,2.64*U,'teal',True)
block(-24.8,-22.8,11.6,13.9,1.22,'gold')
block(-23.8,-16.8,22.3,25,5.4,'brick')
block(-13,-10.1,19.4,23,3.6,'office')
block(-8,-4.8,20.2,23.3,1.45,'crate')
# Rotation behind the spine. Keep the crosswalk open and break spawn sightlines.
block(-8.4,6.2,29.4,33,4,'office')
block(-18,-15,27,31,3.7,'teal')
block(13,15.7,26,31,2.3,'crate')
block(-14,-9.8,33.5,36.8,1.45,'crate')
block(7,12,32,35,2.2,'rust')

outline=[]
for z1,z2,l,r in bands: outline.extend([[l,z1],[l,z2]])
for z1,z2,l,r in reversed(bands): outline.extend([[r,z2],[r,z1]])
layout=dict(name='Quay',bounds=[W,L],outline=outline,walls=walls,
    spawns=[[0,39.7],[3,39.4],[-3,39.4],[6,38.8],[-6,38.8]],
    attackSpawns=[[0,-40],[3,-39.6],[-3,-39.6],[6,-39],[-6,-39]],
    sites=[dict(name='A',x=18,z=16),dict(name='B',x=-20,z=18)],bomb=[0,-35.5])

for z1,z2,l,r in bands:
    box((l+r)/2,-.65,(z1+z2)/2,r-l,.65,z2-z1,'9b9d96',finish='quayside')
# Covered lanes and drop zones share the same slab joints as the rest of the apron.
for x,z,w,d,c in [(-19,-7,11,20,'788484'),(-19,18,12,12,'949b98')]:
    box(x,-.024,z,w,.03,d,c,finish='quayside')
for x in (-16.5,-21.9,14.5,24.7):
    for z in (-23,-11,-4,4,12,20):
        box(x,-.01,z,1.28,.029,.24,'697378',finish='drain')
for x in (15.2,16.8,22.6,24.2):
    stripe(x,1, .24,47,ink)
    stripe(x,1,.085,47,'c3b598',.014)
    for i in range(-21,25): stripe(x,i,.31,.078,'514742',.013)
for site in layout['sites']:
    x,z=site['x'],site['z']
    color=yellow if x>0 else '70f6e9'
    box(x,-.012,z,6,.029,6,'967c53' if x>0 else '487880',finish='quayside')
    for s in [-1,1]:
        stripe(x+3*s,z,.14,6.1,color,.023)
        stripe(x,z+3*s,6.1,.14,color,.023)
        for i in range(12):
            stripe(x+s*2.7,z+i*.49-2.72,.20,.20,color,.024)
for x in (-16,6,18):
    for z in range(-30,11,2):
        stripe(x,z,.105,1.14,'d4b475',.021)
# Solid return at the short bend. Uniform panels meet at the corner with
# the same endpoints as the collision boxes, without shutters in the passage.
def bulkhead(x,z,w,d,h):
    box(x,0,z,w,h,d,'507386',.65,finish='steel')
    box(x,.015,z,w+.054,.79,d+.054,'898d86',.7,finish='concrete')
    for y,c,t in [(.69,yellow,.14),(h-.24,ink,.24),(h-.46,'e8a653',.12)]:
        box(x,y,z,w+.084,t,d+.084,c)
    if d>3:
        for i in range(6):
            box(x,.1,z-d/2+.07+(d-.14)*i/5,w+.13,h-.26,.135,iron)
    if w>=4:
        for i in range(4):
            box(x-w/2+.06+(w-.12)*i/3,.1,z,.13,h-.26,d+.129,iron)

def structure(x,z,w,d,h,kind):
    # Local frontage runs along U. V points out of the wall.
    brick=kind=='brick'
    edge=kind=='edge'
    office=kind in ('office','tower')
    base=seed.choice(['aaa99b','9caeaa','bcb8a6']) if edge else 'c37956' if brick else '538a99' if office else '879fa4'
    box(x,0,z,w,h,d,base,.67,finish='brick' if brick else 'concrete' if edge else 'steel')
    box(x,.03,z,w+.048,.55,d+.048,'5c696e',.5,finish='concrete')
    box(x,h-.21,z,w+.14,.21,d+.14,ink,bottom=True)
    box(x,h-.33,z,w+.10,.08,d+.10,'c98b56' if brick else 'cad0c0')
    for axis in [0,1]:
        span,depth=(w,d) if not axis else (d,w)
        if span<1:continue
        for side in [-1,1]:
            def f(u,y,length,height,thick,color,offset=0,fade=1,finish=None):
                v=side*(depth/2+offset)
                if not axis: box(x+u,y,z+v,length,height,thick,color,fade,finish=finish)
                else: box(x+v,y,z+u,thick,height,length,color,fade,finish=finish)
            if edge and (abs(x if axis else z)>20 and side*(x if axis else z)>0):continue
            n=max(1,round(span/3.3))
            for i in range(n+1):
                f((i/n-.5)*(span-.18),.08,.17,h-.19,.16,iron if not brick else '713f34')
            f(0,.62,span,.09,.11,yellow if x>0 else '55c0b5')
            if kind=='pillar':
                for y in [.8,1.2,3.8,4.2]:f(0,y,span,.18,.08,yellow)
                continue
            for i in range(n):
                u=span*((i+.5)/n-.5)
                width=span/n-.43
                if width<.5:continue
                if office or brick or (not edge and i%2==0):
                    y=h-1.68
                    f(u,y-.08,width+.14,1.05,.081,ink,.03)
                    for j in range(3):
                        f(u+width*(j-1)/3,y,width/3-.052,.85,.045,seed.choice(['86aeba','618da3','4c7386','a8c9c4']),.07,1,'glass')
                    f(u,y+.54,width,.053,.08,ink,.079)
                    f(u,y-.19,width+.30,.13,.24,iron,.04)
                if (i%3==0 or office) and width>1.35 and h>3.6:
                    f(u,.045,width,2.49,.07,ink,.02)
                    f(u,.12,width-.2,2.29,.04,'778e99' if x<0 else 'ae7561',.042,.76,'roller')
                    f(u,.09,width-.07,.09,.1,iron,.082)
                    f(u,.865,.41,.075,.06,ink,.092)
                    f(u,.885,.29,.037,.078,'aeb1a9',.099)
                    f(u,2.49,width+.24,.14,.24,iron,.045)
                    f(u,2.494,width+.1,.098,.042,'ffc355',.155,1,'hazard')
                    if edge:
                        f(u,2.72,.74,.094,.09,'ffdc9c',.04)
                    else:
                        px,pz=(x+u,z+side*depth/2) if not axis else (x+side*depth/2,z+u)
                        for name,col,off in [('shade',ink,.068),('lens','ffe5b0',.114)]:
                            part(name,px+side*off*axis,2.77,pz+side*off*(1-axis),col,'y' if not axis else 'side')
                elif not edge and width>1.2 and i%2:
                    f(u,.94,.90,.56,.088,ink,.044)
                    for j in range(5):
                        f(u,1+j*.091,.81,.04,.07,'76919a',.079)
    if not edge and w>3 and d>2 and h>4:
        box(x,h,z,1.86,.68,1.4,iron)
        for i in range(6):box(x,h+.08+.092*i,z,1.61,.043,1.46,ink)
        box(x,h+.60,z,2,.13,1.58,'829395')

for x,z,w,d,h,_,base,kind in walls:
    if kind!='edge':
        stripe(x,z,w+.44,d+.44,'676d69',.009)
        stripe(x,z,w+.19,d+.19,'444f52',.011)
    if kind in ['rust','teal','crate','gold']: freight(x,z,w,d,h,kind)
    elif kind=='bulkhead': bulkhead(x,z,w,d,h)
    else: structure(x,z,w,d,h,kind)

# A: a disused gantry spanning the rail heads, with its legs on solid cover.
# Slabs above head level block arcing throws but are not navigation obstacles.
canopies=layout['canopies']=[]
def canopy(x,y,z,w,h,d,color):
    box(x,y,z,w,h,d,color,bottom=True)
    canopies.append([x,z,w,d,y+h,y])

for z in [18.5,19.5]:
    truss(8,34,z,8.15,1.53,21)
    for y in (8.15,9.68): canopies.append([21,z,26,.32,y+.19,y])
    for x in (10.72,25):
        beam((x-.57,3.99,z),(x+.3,8.33,z),.42,'dd9536')
        beam((x+.56,3.99,z),(x-.35,8.33,z),.39,yellow)
canopy(23,8.05,19,2.34,1.18,2.17,'e4972f')
box(23,8.42,19,2.38,.61,2.21,ink)
for x in (17.68,18.32):beam((x,9.74,19),(x,8.36,19),.049,ink)
canopy(18,8.04,19,1.18,.4,.68,yellow)
# Profiled pulleys and striped trolley fascia around the existing gantry.
for x in (17.69,18.31,22.52,23.48):
    part('wheel',x,9.14,18.24,iron,'z')
    part('wheel',x,9.14,19.50,iron,'z')
    box(x,9.055,19,.16,.17,1.66,'efae42')
box(23,8.11,19,2.39,.246,2.203,'ffbe47',finish='hazard')
for x in (10.72,25):
    for y in (4.56,6.04,7.52):
        box(x,y,19,1.41,.21,1.54,'d88b21',bottom=True)
    for z in (18.31,19.69):
        beam((x-.48,4.66,z),(x+.43,6.02,z),.115,iron)
        beam((x+.43,6.1,z),(x-.48,7.54,z),.115,iron)
# Maintenance handrail and a suspended glazed cab on the rail crane.
for z in [18.5,19.5]:
    for y in (10.23,10.67):box(21,y,z,26,.056,.058,'f5c270',bottom=True)
    for x in range(8,35,2):box(x,9.81,z,.059,.91,.059,iron)
for x in (22.16,22.72,23.28,23.84):
    box(x,8.45,19,.49,.5,2.24,'8bb2bd',finish='glass')
for x in (21.79,24.21):
    box(x,8.45,19,.03,.5,1.88,'80a6af',finish='glass')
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
            canopies.append([x,z+2.385,.12,5.13,y+.03,y-.09])
    canopy(-19,8.41,z,2.25,.1,.29,'ffe6a9')
for x in [-21.6,-21,-16]:
    part('duct',x,8.275,-10,'db7941','z',20)
    canopies.append([x,-10,.24,20,8.38,8.17])
    for z in (-19,-14,-9,-4,-.2):
        part('flange',x,8.275,z,iron,'z')
# Warehouse B faces the customs gate. Industrial vent stacks mark it from a distance.
for x in (-22.7,-21,-19.3):
    part('stack',x,5.4,23.4,'b26147')
    for y in (6.52,7.87,8.76):part('collar',x,y,23.4,white if y<8 else iron)
canopy(-20,5.36,23.42,7.8,.25,3.8,'466464')
for x in (-23.6,-21.8,-20,-18.2,-16.4):
    box(x,5.55,21.69,.059,.82,.059,iron)
for y in (5.94,6.31):box(-20,y,21.69,7.25,.055,.057,white)
# Service pipes along the high warehouse fascia.
for x,z in [(12.78,-14),(-12.78,-23)]:
    for y in (5.2,5.59):
        part('duct',x*1.025,y,z,'bd8055' if y>5.5 else 'a6bdc0','z',7.4)
        for delta in (-3.68,-1.83,0,1.82,3.57):
            part('flange',x*1.025,y,z+delta,iron,'z')
# Navigation tower at the split.
box(.4,9,14.5,6.7,2.37,6,'b0afa3')
box(.4,9.48,14.5,6.86,1.4,6.17,'2a4856')
canopy(.4,11.34,14.5,7.4,.31,6.79,'c06443')
for i in range(6):box(-2.7+i*1.25,9.43,14.5,.12,1.6,6.22,'ded5bc')
for x,h in [(-1,3),(1,5.3)]:
    box(x,11.6,14,.12,h,.12,iron)
    box(x,11.6+h,14,.22,.18,.22,'ff6e45')
    for i in [1,2]:box(x,11.5+h-i*.63,14,1.5,.08,.09,'b6bcb0')
# Sea, distant breakwater, cargo cranes and abandoned port skyline.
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

if __name__=='__main__':
    save('Quay',layout,finish_maps())
