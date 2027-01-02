"""Reject blank or corrupt offline survey frames and measure scene contrast."""
from pathlib import Path
import sys,cv2 as cv,numpy as np
d=Path(sys.argv[1])
for name in ['0','2','5','6','10','14','15','home','ga','orb','mobile']:
    a=cv.imread(str(d/(name+'.jpg')))
    assert a is not None, name
    y=cv.cvtColor(a,cv.COLOR_BGR2GRAY)
    hi,lo=np.percentile(y,[99,1])
    edges=cv.Canny(y,62,143)
    assert hi-lo>75 and edges.mean()>.2, name
    print(name, a.shape[1],a.shape[0], int(lo),int(hi), round(float(edges.mean()/2.55),2))
