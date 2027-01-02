#!/bin/sh
set -eu
d=tools/echo/nexus
s="${ECHO_ART_DIR:-../shared/Shortfuse/ECHO}"
a="${ACTOR_DIR:-../scratch/nexus-map}"
mkdir -p "$a" assets/textures/nexus assets/models/nexus "$s/NEXUS"
python3 "$d/surfaces.py"
bob eval "$d/emitter.pipe" --scene --out "$a/emitter.glb"
blender -t 3 -b -noaudio --factory-startup -P "$d/emitter.py" -- "$a/emitter.glb"
for f in "$s/Replica/Motion/Replica-Motion.glb" "$s/Architect/Motion/Architect-Motion.glb"
do
 python3 tools/echo/transit/griffin.py "$f" "$a"
done
