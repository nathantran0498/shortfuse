#!/bin/sh
# Run from the Shortfuse project root. The original ECHO rigs stay in the shared art directory.
set -eu
D=tools/echo/mirage
S="${ECHO_ART_DIR:-../shared/Shortfuse/ECHO}"
A="${ACTOR_DIR:-/tmp/mira}"
mkdir -p "$A" assets/textures/mirage assets/models/mirage ../shared/Shortfuse/ECHO/MIRAGE
python3 "$D/surfaces.py"
bob eval "$D/optic.pipe" --scene --out "$A/optic.glb"
blender -t 3 -b -noaudio --factory-startup -P "$D/optic.py" -- "$A/optic.glb"
for source in "$S"/Gemini/Motion/Alpha-Motion.glb "$S"/Gemini/Motion/Beta-Motion.glb "$S"/Engineer/Motion/Engineer-Actor.glb
do
  python3 tools/echo/transit/griffin.py "$source" "$A"
done
node --test tests/echo-mirage.mjs
ACTOR_DIR="$A" node "$D/build.mjs"
