"""Prepare cached, offline copies. All transforms, skeletons and clips stay original."""
import sys, json, struct, gzip
from pathlib import Path
import cv2 as cv
import numpy as np
source,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
files={k:source/k/'Motion'/(name+'.glb') for k,name in {
    'Trooper':'Trooper-STV380','Specter':'Specter-Motion','Marksman':'Marksman-Motion','Bulwark':'Bulwark-Motion',
    'Wasp':'Wasp-Motion','Sentinel':'Sentinel-Motion','Engineer':'Engineer-Actor'}.items()}
files['Sentry']=source/'Engineer/Motion/Engineer-Sentry.glb'
for k in ['Scout','MythArms','Bastion','Miro','WeaponDriver','Hands','Arsenal']:
    files[k]=Path('assets/models')/(k+'.glb')

if '--campaign' in sys.argv:
    for arms in Path('assets/models').glob('*Arms.glb'):
        files[arms.stem]=arms
        files[arms.stem[:-4]]=arms.with_name(arms.name.replace('Arms',''))
    for k in ['Griffin','Juggernaut','Alpha','Beta','Replica','Architect']:
        files[k]=source/('Gemini' if k in ['Alpha','Beta'] else k)/'Motion'/(k+'-Motion.glb')
for k,path in files.items():
    raw=path.read_bytes()
    end=20+struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:end])
    original=memoryview(raw)[end+8:]
    resized={im['bufferView']:im for im in doc.get('images',[])}
    data=bytearray()
    for i,b in enumerate(doc['bufferViews']):
        pos=b.get('byteOffset',0)
        chunk=original[pos:pos+b['byteLength']]
        if i in resized:
            im=cv.imdecode(np.frombuffer(chunk,np.uint8),cv.IMREAD_UNCHANGED)
            limit=1024 if k.endswith('Arms') or k in ['Sentinel','MythArms','Hands','Arsenal'] else 768
            factor=min(1,limit/max(im.shape[:2]))
            if factor<1: im=cv.resize(im,None,fx=factor,fy=factor,interpolation=cv.INTER_AREA)
            if im.ndim==3 and im.shape[2]==4 and np.all(im[:,:,3]==255): im=im[:,:,:3]
            ok,encoded=cv.imencode('.webp',im,[cv.IMWRITE_WEBP_QUALITY,91])
            assert ok
            chunk=encoded.tobytes()
            resized[i]['mimeType']='image/webp'
        b.update(byteLength=len(chunk),byteOffset=len(data))
        data+=chunk
        data+=bytes((-len(data))%4)
    doc['buffers'][0]['byteLength']=len(data)
    header=json.dumps(doc,separators=(',',':')).encode()
    header+=b' '*((-len(header))%4)
    file=struct.pack('<4sIII4s',b'glTF',2,len(header)+len(data)+28,len(header),b'JSON')+header+struct.pack('<I4s',len(data),b'BIN\0')+data
    compressed=gzip.compress(file,compresslevel=4,mtime=0)
    (out/(k+'.gz')).write_bytes(compressed)
    print(k,len(compressed),flush=True)
