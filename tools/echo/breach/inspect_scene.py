"""Blender check of the self-contained base map without the renderer effects."""
import bpy, sys, json
from pathlib import Path
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
path=Path(sys.argv[sys.argv.index('--')+1])
bpy.ops.import_scene.gltf(filepath=str(path))
items=list(bpy.context.scene.objects)
meshes=[o for o in items if o.type=='MESH']
names={o.name for o in items}
assert {'main','side','front','rear','tunnel','control','west','east','Freight platform','Fortress','Ridgeline','Cutaway','Sentinel / scale reference'}<=names
assert all(len(m.data.polygons)>0 for m in meshes)
assert all(i.size[0] and i.size[1] for i in bpy.data.images)
def dimensions(o):
    co=[ob.matrix_world @ Vector(p) for ob in o.children_recursive if ob.type=='MESH' for p in ob.bound_box]
    return [(round(min(t),2),round(max(t),2)) for t in zip(*co)]
print('REPORT',json.dumps(dict(objects=len(items),images=len(bpy.data.images),meshCount=len(meshes),materials=len(bpy.data.materials),tris=sum(len(o.data.polygons) for o in meshes),sentinel=dimensions(bpy.data.objects['Sentinel / scale reference']),truck=dimensions(bpy.data.objects['HELIOS / utility truck']))))
