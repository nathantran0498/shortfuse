"""Check packaged scene data and display exposure in the exported shots."""
from pathlib import Path
import json,struct
import cv2 as cv
import numpy as np
root=Path('../shared/Shortfuse/ECHO/MIRAGE')
for shot in sorted(root.glob('*.jpg')):
    img=cv.imread(str(shot))
    y=cv.cvtColor(img,cv.COLOR_BGR2GRAY)
    assert y.shape==(720,1280),shot
    white=(y>248).mean()
    assert white < .05 and y.std()>17 and (y<8).mean()<.2,shot
    print(shot.stem, 'luma', round(y.mean(),1),'contrast', round(y.std(),1),'white %',round(100*white,2))
blob=(root/'MIRAGE.glb').read_bytes()
magic,version,size,length,kind=struct.unpack_from('<4sIII4s',blob)
assert magic==b'glTF' and version==2 and size==len(blob) and kind==b'JSON'
g=json.loads(blob[20:20+length])
assert len(g['scenes'][0]['nodes'])==4
data=memoryview(blob)[28+length:]
assert not g['buffers'][0].get('uri')
for view in g['bufferViews']:
    assert view.get('byteOffset',0)+view['byteLength']<=len(data)
for item in g['images']:
    view=g['bufferViews'][item['bufferView']]
    off=view.get('byteOffset',0)
    assert cv.imdecode(np.frombuffer(data[off:off+view['byteLength']],np.uint8),cv.IMREAD_UNCHANGED) is not None
for a in g['accessors']:
    for k in ('min','max'):
        if k in a:assert np.isfinite(a[k]).all()
lights=g['extensions']['KHR_lights_punctual']['lights']
assert len(lights)==24
print('Map',len(g['nodes']),'nodes,',len(g['images']),'textures,',len(lights),'lights')
