import bpy, sys
from math import sin,cos,tau
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(sys.argv[-1]).resolve()))
root=bpy.data.objects['shell']
print('housing',root.dimensions[:])
def finish(obj,mat):
    obj.data.materials.append(mat)
    for p in obj.data.polygons:p.use_smooth=len(p.vertices)==4
dark=bpy.data.objects['back'].active_material
trim=bpy.data.materials.new('Helios • anodised copper')
trim.use_nodes=True
bs=trim.node_tree.nodes.get('Principled BSDF')
bs.inputs['Base Color'].default_value=(.93,.297,.032,1)
bs.inputs['Metallic'].default_value=.7;bs.inputs['Roughness'].default_value=.24
for radius,z,wire,material in [(.306,.082,.009,trim),(.197,.17,.006,trim),(.344,-.11,.007,dark),(.345,-.146,.007,dark)]:
    bpy.ops.mesh.primitive_torus_add(major_radius=radius,minor_radius=wire,major_segments=48,minor_segments=6,location=(0,0,z))
    finish(bpy.context.object,material)
for i in range(16):
    a=i*tau/16
    bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=.011,depth=.015,location=(.312*cos(a),.312*sin(a),.075))
    finish(bpy.context.object,dark)
    bpy.ops.mesh.primitive_cube_add(size=1,location=(.346*cos(a),.346*sin(a),-.023))
    rib=bpy.context.object;rib.rotation_euler.z=a;rib.scale=(.014,.036,.104);finish(rib,dark)
bpy.context.view_layer.objects.active=root
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.join()
root.name='HELIOS / Helix projector'
bpy.ops.object.transform_apply(location=False,rotation=True,scale=False)
bpy.ops.export_scene.gltf(filepath=str(Path('assets/models/mirage/optic.glb').resolve()),export_animations=False,export_format='GLB',export_yup=True)
