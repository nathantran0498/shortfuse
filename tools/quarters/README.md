# QUARTERS · playtest 05

The trial uses the existing 5v5 defuse loop, solo practice, a separate 3D walking tour and an in-memory profile. The build flag is set only by this tool. The main release also includes QUARTERS in normal defuse and the ranked draw. Only the standalone build has unrestricted agent selection and no rewards.

Run from the repository root with the project's normal Node dependencies installed.

```sh
node tools/quarters/build.mjs
python3 -m http.server 3017 --bind 127.0.0.1 --directory .model-build/quarters
```

Open http://127.0.0.1:3017/ for the trial. The tour in `.model-build/QUARTERS-3D.html` is self-contained. Run `python3 tools/quarters/package.py` to produce a downloadable ZIP with a local launcher.

## Geometry

The plan in `src/maps/quarters-plan.js` stores street outlines, roof footprints, cover and routes from drawing 01. Its north-west origin maps to (34,42) in the game's XZ plane. One metre equals 1.82/1.7 game units. Both wall faces and collision use the same orthogonal floor boundaries. Roof slabs provide finite collision under and above the walkable streets. The market uses half-unit strips following the vault. The loading platform uses a continuous slope under each of the two short stair flights.

The route builder takes bots through the two main streets, the bends at Ngách May and Ngách Hàn, and the rear approach through Ngõ Gạch. Only QUARTERS supplies its own door assignments.

## Regenerate fixtures and surfaces

The runtime files are included. To rebuild them with Bob 1.4, OpenCV and NumPy, run the following commands before the trial build.

```sh
bob eval tools/quarters/fixtures.pipe --scene --out assets/models/QuartersKit.glb
python3 tools/quarters/materials.py
node --test tests/quarters.mjs
node tools/quarters/check.mjs 10
```

The last command runs ten seeded bot matches under the CPU harness rules. It measures navigation and round outcomes independently of the interactive unranked trial.

## Art pass 02

The two open spans of Vòm Cầu use equal-angle finite slabs. The brick mural in the middle stays solid. The market end glazing lives in `layout.overhangs`, so it blocks high throws without adding a navigation obstacle. Use the same roof data for both visual and gameplay changes.

The material generator reads this layout with Node, then bakes occlusion, skylight spill and crown shadows in world space. Regenerate the textures after changing the layout. The shared tour and match renderer adds a 512 by 288 reflection of static façades only. It reprojects the most recent capture between camera movements. Doors, wall paint, fabric and foliage remain decorative. Hero models, equipment, HUD, smoke and other live gameplay objects are never copied into the reflection scene.

The three landing page viewpoints and walking shortcuts 1 through 3 are Sân Lụa, Vòm Cầu and Chợ Thiếc. The trial ZIP includes the self-contained tour as well as the local 5v5 build.


## Wall markings in playtest 03

Red A and blue B tags on the plaster use freehand strokes in `quarters-art.js`. Each `marks` entry in `quarters.js` identifies a wall by its world midpoint and a left-to-right bay index. The last numeric value gives the arrow direction from the street, with zero reserved for destination walls. The bridge piers have their own vertical lettering. The minimap still shows the sites and the pale outline on the ground still marks the plant zone.


## Streets and textiles in playtest 04

The tree positions in `quarters-layout.js` drive trunk collision, the procedural trunk and crown geometry and the baked shadows. The workshop shutter is recessed within its former footprint. Press 7 during the walking tour to view the motorcycle.

The tour and match share the wind animation in `quarters-fabric.js`. Press 8 in the tour to see the silk gallery. The upper edges follow fixed cables and the canvas awnings are secured along their back and front rails. Neither moving surface participates in collision or the cached reflection.

## Mid in playtest 05

The tea house splits the attack into two lanes that meet the side connectors behind the building. The approach from Vòm Cầu narrows before it opens onto that street. Press 9 and 0 in the walking tour to view the two approaches. The QUARTERS tests time unobstructed runs from the barrier with normal movement, without ability boosts.
