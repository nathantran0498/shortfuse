import bpy,sys,json
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
objects=bpy.data.objects
for name in ['Alpine pass','Tunnel','HELIOS / North line 7749','North / inspection 02','00 / Mirage','Cut / 05 + 06']:
    assert name in objects,name
assert all(len(m.polygons)>0 for m in bpy.data.meshes)
assert all(min(i.size)>0 for i in bpy.data.images)
coaches=[o for o in objects if o.name[:2] in ['01','02','03','04','05','06'] and o.type=='EMPTY' and o.name[2:5]==' / ']
assert len(coaches)==6
train=objects['HELIOS / North line 7749']
pts=[m.matrix_world@Vector(pt) for m in train.children_recursive if m.type=='MESH' for pt in m.bound_box]
size=[round(max(v)-min(v),3) for v in zip(*pts)]
print('OK',len(bpy.data.images),'images',len(bpy.data.meshes),'geometries', [o.name for o in coaches], size)
