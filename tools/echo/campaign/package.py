"""Build one self-contained campaign from original rigs and tracked map assets."""
import argparse
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

def package(game: Path, dest: Path):
    # Include only the index and the actual runtime data, never a scratch directory.
    files = [game / 'index.html', *sorted((game / 'data').glob('*.js'))]
    if 'data/game.js' not in files[0].read_text() or not (game/'data/game.js').is_file():
        raise ValueError('Missing ECHO runtime')
    dest.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=dest.parent) as staging:
        pending = Path(staging) / dest.name
        with ZipFile(pending, 'w', compression=ZIP_DEFLATED, compresslevel=3) as archive:
            for item in files:
                archive.write(item, 'ECHO/' + item.relative_to(game).as_posix())
        with ZipFile(pending) as archive:
            if archive.testzip() is not None or len(archive.infolist()) != len(files):
                raise ValueError('Incomplete package')
        pending.replace(dest)
    print(dest, len(files), 'files', dest.stat().st_size, 'bytes')

def main():
    args = argparse.ArgumentParser()
    args.add_argument('models', type=Path, help='ECHO source folder containing the Motion rigs')
    args.add_argument('output', type=Path)
    opt = args.parse_args()
    with TemporaryDirectory() as work:
        rigs = Path(work) / 'rigs'
        game = Path(work) / 'ECHO'
        subprocess.run([sys.executable, 'tools/echo/breach/pack.py', opt.models, rigs, '--campaign'], check=True)
        env = os.environ.copy()
        env.pop('PLAY_CHECK', None)
        subprocess.run(['node', 'tools/echo/campaign/build.mjs', rigs, game], env=env, check=True)
        package(game, opt.output)

if __name__ == '__main__':
    main()
