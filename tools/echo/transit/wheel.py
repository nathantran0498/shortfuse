"""Press the hub, brake ring and rim into one reusable wheel. X is the axle."""
import bpy,sys
from pathlib import Path
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
wheel=bpy.data.objects['tyre']
hub=bpy.data.objects['bearing']
for j in range(8):
    a=j*pi/4
    bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=.019,depth=.029,location=(.126*cos(a),.126*sin(a),.116))
    bpy.context.object.data.materials.append(wheel.active_material)
bpy.ops.mesh.primitive_torus_add(major_segments=36,minor_segments=6,major_radius=.32,minor_radius=.019,location=(0,0,.044))
bpy.context.object.data.materials.append(hub.active_material)
bpy.context.view_layer.objects.active=wheel
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.join()
wheel.name='HLX / brake rotor'
wheel.rotation_mode='XYZ'
wheel.rotation_euler.y=pi/2
bpy.ops.object.transform_apply(location=False,rotation=True,scale=False)
bpy.ops.export_scene.gltf(filepath=str(Path('assets/models/transit/wheel.glb').resolve()),export_animations=False,export_format='GLB',export_yup=True)
