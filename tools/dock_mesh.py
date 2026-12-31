"""Shared geometry, materials and GLB writer for the two docks."""
import io, json, random, struct, math
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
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
def truss(x1,x2,z,y,h,n):
    for top in [0,h]:box((x1+x2)/2,y+top,z,x2-x1,.19,.32,yellow,bottom=True)
    for i in range(n):
        a=x1+(x2-x1)*i/n
        b=a+(x2-x1)/n
        beam((a,y+.1+(i%2)*h,z),(b,y+.1+(1-i%2)*h,z),.126,yellow)
# Port uses the default finish. Quay batches additional faces by material
# and shares the vertex buffers, with no extra runtime texture requests.
def save(name,layout,finishes=()):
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
    gltf=dict(asset=dict(version='2.0',generator='Shortfuse '+name),scene=0,scenes=[dict(nodes=[0])],
        nodes=[dict(name=name,mesh=0,extras=layout)],meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,COLOR_0=2,TEXCOORD_0=3),indices=4,material=0)])],
        images=[dict(bufferView=add(stream.getvalue()),mimeType='image/jpeg')],textures=[dict(source=0)],
        materials=[dict(name='Salt and steel',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=.07,roughnessFactor=.87))],
        bufferViews=views,accessors=accessors,buffers=[dict(byteLength=len(data))])
    def texture(pixels):
        index=len(gltf['textures'])
        gltf['images'].append(dict(bufferView=add(pixels),mimeType='image/jpeg'))
        gltf['textures'].append(dict(source=index))
        return dict(index=index)
    triangles=len(indices)//3
    for label,faces,diffuse,normal,metal,rough in finishes:
        triangles+=len(faces)//3
        mat=dict(name=label,pbrMetallicRoughness=dict(baseColorTexture=texture(diffuse),
                 metallicFactor=metal,roughnessFactor=rough))
        if normal: mat['normalTexture']=texture(normal)
        primitive=dict(attributes=gltf['meshes'][0]['primitives'][0]['attributes'],
                       indices=len(accessors),material=len(gltf['materials']))
        accessors.append(dict(bufferView=add(np.asarray(faces,dtype='<u4').tobytes()),
                              componentType=5125,count=len(faces),type='SCALAR'))
        gltf['materials'].append(mat)
        gltf['meshes'][0]['primitives'].append(primitive)
    gltf['buffers'][0]['byteLength']=len(data)
    meta=json.dumps(gltf,separators=(',',':')).encode()
    meta+=b' '*(-len(meta)%4)
    glb=struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(data),len(meta),b'JSON')+meta+struct.pack('<I4s',len(data),b'BIN\0')+data
    target=root/'assets'/'models'/(name+'.glb')
    tmp=target.with_suffix('.glb.tmp')
    tmp.write_bytes(glb)
    tmp.replace(target)
    print(len(layout['walls']),'colliders,',triangles,'triangles,',len(glb),'bytes')
