"""Offline material and hardware bake for DOCK (Quay). No dependency at play time."""
from collections import defaultdict
import json
from pathlib import Path
import subprocess
import tempfile
import cv2
import numpy as np
import dock_mesh as mesh

batches=defaultdict(list)

def batch(name,start):
    batches[name].extend(mesh.indices[start:])
    del mesh.indices[start:]

def box(x,y,z,w,h,d,col,fade=1,bottom=False,finish=None):
    first=len(mesh.vertices)
    start=len(mesh.indices)
    mesh.box(x,y,z,w,h,d,col,fade,bottom)
    if not finish: return
    batch(finish,start)
    for i in range(first,len(mesh.vertices)):
        v=mesh.vertices[i]
        a,b,c,_,ny,_,_,_,_,u,t=v
        if ny and finish=='quayside':
            # Align joints across the entire floor, including strip boundaries.
            u,t=a/8,-c/8
        elif finish in ('glass','roller','manifest','stamp','hazard','drain'):
            u,t=float(u>0),float(t>0)
            if finish=='hazard': u*=max(1,round(max(w,d)/1.55))
        elif finish=='planks':
            u,t=u*.86,t*1.38
        elif finish=='steel':
            u,t=u*.9,t*.72
        elif finish=='brick':
            u,t=u*.82,t*.82
        mesh.vertices[i]=(*v[:9],u,t)

def load_hardware():
    with tempfile.TemporaryDirectory() as folder:
        target=Path(folder)/'quay.glb'
        subprocess.run(['bob','eval',str(Path(__file__).with_name('quay.pipe')),
                        '--scene','--out',str(target)],check=True,stdout=subprocess.DEVNULL)
        glb=target.read_bytes()
    end=20+int.from_bytes(glb[12:16],'little')
    gltf=json.loads(glb[20:end])
    def read(i):
        a=gltf['accessors'][i]
        view=gltf['bufferViews'][a['bufferView']]
        assert 'byteStride' not in view
        offset=end+8+view.get('byteOffset',0)+a.get('byteOffset',0)
        dtype={5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        size={'SCALAR':1,'VEC3':3}[a['type']]
        return np.frombuffer(glb,dtype=dtype,count=a['count']*size,offset=offset)
    result={}
    for obj in gltf['meshes']:
        p=obj['primitives'][0]
        result[obj['name']]=(*[read(p['attributes'][k]).reshape(-1,3) for k in ('POSITION','NORMAL')],
                             read(p['indices']).astype(int))
    return result

parts=load_hardware()

def part(key,x,y,z,color,axis='y',length=1):
    """Place a Bob prototype. Apply the inverse transpose to its normals."""
    pos,norm,ids=parts[key]
    rotate={'y':np.eye(3),'z':np.array([[1,0,0],[0,0,1],[0,-1,0]]),
            'side':np.array([[0,0,-1],[0,1,0],[1,0,0]])}[axis]
    points=(pos*[1,length,1])@rotate
    normals=(norm/[1,length,1])@rotate
    normals/=np.linalg.norm(normals,axis=1)[:,None]
    base=len(mesh.vertices)
    rgb=mesh.rgb(color)
    for p,n in zip(points,normals):
        mesh.vertices.append((*(p+[x,y,z]),*n,*rgb,p[0]+p[2],-p[1]))
    mesh.indices.extend((ids+base).tolist())

def jpeg(pixels,quality=90):
    bgr=np.clip(pixels,0,255).astype(np.uint8)[:,:,::-1]
    return cv2.imencode('.jpg',bgr,[cv2.IMWRITE_JPEG_QUALITY,quality])[1].tobytes()

def relief(height):
    # U runs right, V runs down on a glTF face. Differencing wraps at tile seams.
    h=cv2.GaussianBlur(height.astype('f'),(3,3),.78)
    n=np.stack([(np.roll(h,1,1)-np.roll(h,-1,1))*.5,
                (np.roll(h,-1,0)-np.roll(h,1,0))*.5,np.ones_like(h)],axis=2)
    return jpeg(128+126*n/np.linalg.norm(n,axis=2,keepdims=True),91)

def finish_maps():
    rng=np.random.default_rng(7017)
    for name,faces in sorted(batches.items()):
        size=1024 if name in ('quayside','brick','planks') else 512
        y,x=np.mgrid[:size,:size].astype('f')/size
        def noise(w,h=None):
            field=rng.standard_normal((h or w,w),dtype=np.float32)
            # Periodic bicubic interpolation avoids bright seams in tiled surfaces.
            return cv2.remap(field,x*w,y*(h or w),cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)
        fine=noise(size)
        cloud=noise(8)*6+noise(32)*5+noise(98)*4
        worn=cloud+fine*6+noise(270,12)*3
        metal,rough=.02,.89
        rgb=None
        height=None
        if name=='quayside':
            grit=noise(512)
            oil=np.clip(-noise(6)*.42+noise(76)*.12-.45,0,1)
            # Poured slabs with aggregate, worn tyre tracks and narrow expansion joints.
            sx,sy=np.minimum(x%.5,.5-x%.5),np.minimum(y%.5,.5-y%.5)
            dist=np.minimum(sx,sy)*size+grit*.7
            tyre=np.minimum(abs(x-.27-.16*y),abs(x-.49-.16*y))
            track=np.clip((.027-tyre)*115,0,1)*np.clip(noise(32,6)+.3,0,1)
            level=223+cloud+fine*12+grit*9-38*oil-19*track-52*np.exp(-dist**2/7)
            level-=np.maximum(fine-1.42,0)*35
            height=.16*grit+.10*fine-2.5*np.exp(-dist**2/6)
            rgb=np.stack([level+4,level+1,level-3+9*oil],2)
        elif name=='brick':
            # Stagger the bed joints and let individual bricks vary in kiln colour.
            row=np.floor(y*18).astype(int)
            q=x*8+(row%2)*.5
            tone=rng.normal(0,1,(18,8))[row,np.floor(q).astype(int)%8]
            dist=np.minimum((.5-abs(q%1-.5))*128,(.5-abs((y*18)%1-.5))*57)
            dist+=noise(350)*.86
            face=np.clip((dist-1.45)*.5,0,1)
            level=221+16*tone+worn+fine*4-45*np.exp(-((dist-3)/1.9)**2)
            clay=np.stack([level,level-12+5*tone,level-20+6*tone],2)
            rgb=clay*face[:,:,None]+(1-face[:,:,None])*([175,205,228]+cloud[:,:,None])
            height=face*2.1+noise(180)*.18+fine*.08
        elif name=='planks':
            yy=y*8
            grain=noise(15,420)+noise(3,200)
            knot=np.sqrt(((x-.62)*.38)**2+(y-.32)**2)
            band=np.sin((yy+.04*noise(5,10)+.09*np.exp(-knot*33))*59)
            dist=(.5-abs(yy%1-.5))*128
            level=222+grain*9+band*6+fine*5+cloud-92*np.exp(-dist**2/7)
            level+=rng.normal(0,14,8)[yy.astype(int)]-np.exp(-knot*50)*103
            height=grain*.17+band*.05-2.2*np.exp(-dist**2/10)
        elif name=='steel':
            # Folded, zinc-coated sheet, with runoff and exposed edges.
            q=(x*10)%1
            rib=np.clip((.34-abs(q-.5))*8,0,1)
            rust=np.clip((noise(130,6)+noise(21,4)+.09*fine-1.75)*.7,0,1)
            level=207+36*rib+worn-45*rust
            rgb=np.stack([level+28*rust,level,level-18*rust],2)
            height=rib*4+fine*.045
            metal,rough=.21,.57
        elif name=='roller':
            slat=(y*15)%1
            seam=np.clip(slat*12,0,1)
            level=seam*(243-44*slat+worn)-51*(abs(x-.5)*2)**7
            height=2.5*seam*(1-slat)
            metal,rough=.32,.52
        elif name=='concrete':
            seam=np.minimum(x%1,1-x)*size+fine*.25
            hole=np.hypot((abs(x-.5)-.44)*size,((y*2)%1-.5)*size*.5)
            level=222+worn+noise(188)*6-55*np.exp(-seam**2/6)-82*np.exp(-hole**2/9)
            height=worn*.013-2*np.exp(-seam**2/5)-2.6*np.exp(-hole**2/9)
        elif name=='glass':
            line=x+.76*y
            level=232-130*y+cloud*.45+27*((line>.44)&(line<.68))+19*((line>.71)&(line<.75))
            rgb=np.stack([level*.84,level,level+19],2)
            metal,rough=.16,.27
        elif name=='hazard':
            level=np.where((x*5+y*.5)%1<.5,246,45)+worn
            metal,rough=.24,.64
        elif name=='drain':
            slot=(np.abs(x*14%1-.5)<.28)&(np.abs(y-.5)<.42)
            level=np.where(slot,58,210)+worn
            height=slot*(-6.)
            metal,rough=.4,.56
        elif name in ('stamp','manifest'):
            rgb=placard(name,size)+worn[:,:,None]*.8
        else:
            raise ValueError(name)
        if rgb is None: rgb=np.repeat(level[:,:,None],3,axis=2)
        yield name,faces,jpeg(rgb),relief(height) if height is not None else None,metal,rough

def placard(key,n):
    # Painted shipping stencils, baked once rather than repeated geometry.
    fg,bg=(35,46,51),(242,225,187)
    if key=='manifest': fg,bg=bg,fg
    mat=np.full((n,n,3),bg,dtype=np.uint8)
    def text(msg,x,y,s,t=4):
        cv2.putText(mat,msg,(x,y),cv2.FONT_HERSHEY_DUPLEX,s,fg,t,cv2.LINE_AA)
    cv2.rectangle(mat,(13,14),(498,497),fg,5)
    if key=='manifest':
        text('Q U A Y',37,115,2.19,6)
        text('07',317,118,3.8,9)
        cv2.line(mat,(38,152),(472,152),fg,5)
        text('SFCU  842615  7',37,228,1.54)
        text('MAX. GROSS   30 480 KG',40,310,1.03,3)
        text('TARE          2 140 KG',40,366,1.03,3)
        for i in range(39):
            cv2.line(mat,(46+i*11,403),(46+i*11,466),fg,(2,6,3,7,2)[i%5])
    else:
        for x in [158,339]:
            cv2.arrowedLine(mat,(x,270),(x,59),fg,25,tipLength=.36)
        cv2.line(mat,(74,308),(430,308),fg,18)
        text('UP',77,460,4.4,12)
        text('/ 07',300,453,2,6)
    return mat

def freight(x,z,w,d,h,kind):
    timber=kind in ('crate','gold')
    layers=2 if h>4 else 1
    height=h/layers
    for layer in range(layers):
        y=layer*height
        color='dbab74' if timber else 'cf603a' if kind=='rust' else '23929d'
        if layer: color=mesh.seed.choice(['edac44','577789','b25237'])
        rim='76533a' if timber else '324956'
        box(x,y,z,w,height,d,color,.71,finish='planks' if timber else 'steel')
        for j in [.03,height-.13]:
            box(x,y+j,z,w+.086,.101,d+.086,rim)
        for axis in [0,1]:
            span,depth=(w,d) if not axis else (d,w)
            def rail(u,j,ww,hh,c,off=.048,finish=None):
                if not axis: box(x+u,y+j,z,ww,hh,depth+off*2,c,finish=finish)
                else: box(x,y+j,z+u,depth+off*2,hh,ww,c,finish=finish)
            for k in [-1,1]:
                rail(k*(span/2-.073),.028,.144,height-.056,rim,.051)
                for j in (.05,height-.236):
                    rail(k*(span/2-.096),j,.192,.184,'485159',.064)
                    rail(k*(span/2-.096),j+.054,.097,.065,'172731',.068)
            if timber:
                for j in (.155,height-.274):
                    rail(0,j,span-.17,.115,'daa363',.032,'planks')
                for k in (-1,1):
                    rail(k*(span*.33),.01,.088,height-.02,'343b41',.067)
                    rail(k*(span*.33),height*.42,.124,.153,'a39173',.081)
                    u=k*(span*.288)
                    # A diagonal plank runs across the centre of each face.
                    if not axis:
                        a,b=(x-u,y+.30,z+k*(depth/2+.015)),(x+u,y+height-.30,z+k*(depth/2+.015))
                    else:
                        a,b=(x+k*(depth/2+.015),y+.30,z-u),(x+k*(depth/2+.015),y+height-.30,z+u)
                    mesh.beam(a,b,.104,'b98251')
                tag=min(.35,height*.25)
                rail(-span*.206,height*.60,tag,tag,'fff8e4',.078,'stamp')
                if kind=='gold':rail(0,height*.29,span,.098,'ffbb48',.085,'hazard')
            elif span<=depth:
                rail(0,.13,.067,height-.26,mesh.ink)
                for u in (-.36,-.13,.13,.36):
                    rail(u*span,.13,.056,height-.26,'c4c6ba',.081)
                    for j in (.19,height-.31):
                        rail(u*span,j,.122,.102,'61727a',.09)
                    rail(u*span,.65,.32,.058,'e7dcc2',.095)
                rail(-.244*span,height*.57,min(.53,.17*span),.47,'ffffff',.061,'manifest')
            else:
                rail(-.32*span,height*.55,min(1.16,.24*span),.74,'ffffff',.04,'manifest')
                rail(.34*span,.19,min(1.02,.25*span),.135,'ffc355',.043,'hazard')
