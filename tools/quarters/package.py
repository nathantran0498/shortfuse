"""Pack just the game preview outputs, never the repository or account configuration."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys

root = Path(__file__).resolve().parents[2]
build = root/'.model-build'
web = build/'quarters'
dest = Path(sys.argv[1]) if len(sys.argv)>1 else build
dest.mkdir(exist_ok=True,parents=True)
with ZipFile(dest/'QUARTERS-Playtest.zip','w',ZIP_DEFLATED,compresslevel=2) as z:
    z.write(root/'tools/quarters/local.py','QUARTERS/QUARTERS.py')
    z.write(root/'tools/quarters/playtest.txt','QUARTERS/HUONG-DAN.txt')
    z.write(build/'QUARTERS-3D.html','QUARTERS/QUARTERS-3D.html')
    for f in sorted(web.rglob('*')):
        if f.is_file() and not f.is_symlink() and not f.name.startswith('.'):
            z.write(f,'QUARTERS/web/'+f.relative_to(web).as_posix())
with ZipFile(dest/'QUARTERS-Playtest.zip') as z:
    assert z.testzip() is None
    print('Verified',len(z.infolist()),'files.')
