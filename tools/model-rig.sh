#!/bin/sh
# Local asset processing only. Blender's extension directory is project-specific.
set -eu
cd "$(dirname "$0")/.."
root=$PWD/.model-build
export BLENDER_USER_RESOURCES="$root/blender"
export MPLCONFIGDIR="$root/matplotlib"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
if [ -d "$root/native/usr/lib/x86_64-linux-gnu" ]; then
  export LD_LIBRARY_PATH="$root/native/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
fi
if [ ! -x "$root/rig-env/bin/python" ] || [ ! -f "$root/hand_landmarker.task" ]; then
  echo 'Set up the local rig environment first. See docs/model-cv.md.' >&2
  exit 1
fi
exec "$root/rig-env/bin/python" -B tools/rig_pipeline.py "$@"
