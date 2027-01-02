"""Finish the Bob lens with vanes, copper contacts and a ruby ring in Blender."""
from math import sin,cos,tau
from pathlib import Path
import bpy,sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(sys.argv[-1]).resolve()))
o=bpy.data.objects
base=o['sleeve']
graph=o['iris'].active_material
for name,color,lit in [('Copper',(.77,.29,.084,1),False),('Helios • emitter',(1,.025,.008,1),True)]:
 mat=bpy.data.materials.new(name);mat.use_nodes=True
 bs=mat.node_tree.nodes.get('Principled BSDF')
 bs.inputs['Base Color'].default_value=color
 bs.inputs['Metallic'].default_value=.71
 bs.inputs['Roughness'].default_value=.25
 if lit:
  bs.inputs['Emission Color'].default_value=color
  bs.inputs['Emission Strength'].default_value=2
  glow=mat
 else:cu=mat
for radius,z,w,m in [(.353,.16,.009,cu),(.23,.219,.012,glow),(.19,.239,.005,graph),(.437,-.122,.009,cu),(.432,-.066,.014,graph),(.407,-.211,.012,glow)]:
 bpy.ops.mesh.primitive_torus_add(major_radius=radius,minor_radius=w,major_segments=64,minor_segments=6,location=(0,0,z))
 bpy.context.object.data.materials.append(m)
for i in range(24):
 a=tau*i/24
 bpy.ops.mesh.primitive_cube_add(size=1,location=(.431*cos(a),.431*sin(a),.006))
 v=bpy.context.object;v.scale=(.023,.051,.089);v.rotation_euler.z=a;v.data.materials.append(cu if i%6==0 else graph)
 bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=.013,depth=.016,location=(.32*cos(a),.32*sin(a),.164))
 bpy.context.object.data.materials.append(cu)
bpy.context.view_layer.objects.active=base
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.join()
base.name='NEXUS / ruby collimator'
bpy.ops.object.transform_apply(location=False,rotation=True,scale=False)
bpy.ops.export_scene.gltf(filepath=str(Path('assets/models/nexus/emitter.glb').resolve()),export_animations=False,export_format='GLB',export_yup=True)
