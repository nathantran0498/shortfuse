"""Check luminance and frame content in the offline browser probes."""
from pathlib import Path
import sys, cv2 as cv, numpy as np
root=Path(sys.argv[1])
views={0:'gate',1:'courtyard',2:'control',3:'freight',4:'bridge',5:'sentinel',6:'approach',7:'overview',8:'warehouse',9:'lift',10:'console',11:'tunnel',12:'A',13:'B',
       14:'tailgate',15:'cab',16:'keyboards',17:'access',18:'portal',19:'last bay'}
for i,name in views.items():
    im=cv.imread(str(root/f'{i}.jpg'))
    assert im is not None,name
    gray=cv.cvtColor(im,cv.COLOR_BGR2GRAY)
    lo,hi=np.percentile(gray,[2,98])
    clipped=np.mean(gray>=252)
    dark=np.mean(gray<4)
    assert hi-lo>30 and clipped<.28 and dark<.28, name
    if i in [11,19]:
        h,w=gray.shape
        centre=gray[int(.46*h):int(.54*h),int(.47*w):int(.53*w)]
        sides=gray[int(.4*h):int(.6*h),int(.04*w):int(.26*w)]
        assert np.median(centre)<5 and sides.mean()>np.mean(centre)+12,name
    print(f'{name:<11} • P02 {lo:.0f} • P98 {hi:.0f} • white {100*clipped:.2f}% • black {100*dark:.2f}%')
