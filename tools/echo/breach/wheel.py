"""Finish the Bob section in Blender. Export one wheel, axis +X, hub at the origin."""
from pathlib import Path
from math import pi,cos,sin
import bpy, sys, mathutils
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[sys.argv.index('--')+1])
base=bpy.data.objects['rubber']
rubber,alloy,olive=[bpy.data.objects[k].active_material for k in ('rubber','bead','dish')]
for m,rgb in [(rubber,(.014,.018,.023)),(alloy,(.29,.33,.36)),(olive,(.086,.105,.092))]:
    m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*rgb,1)
def rod(x,y,z,r,h,m,n=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=(x,y,z))
    bpy.context.object.data.materials.append(m)
for r,z,h,m in [(.351,.089,.046,rubber),(.121,.216,.026,alloy),(.099,.251,.052,olive),(.061,.28,.016,alloy)]:
    rod(0,0,z,r,h,m)
for i in range(10):
    a=(i+.5)*pi/5
    rod(.155*cos(a),.155*sin(a),.222,.023,.044,alloy,6)
for r,z in [(.426,.261),(.53,.269)]:
    bpy.ops.mesh.primitive_torus_add(major_segments=48,minor_segments=5,major_radius=r,minor_radius=.007,location=(0,0,z))
    bpy.context.object.data.materials.append(rubber)
# Stagger the two banks. Ease the shoulder of each lug into the sidewall.
verts=[];faces=[]
for i in range(32):
    for s in [-1,1]:
        a=(i+s*.13)*pi/16
        j=len(verts)
        for w in [-1,1]:
            for r,v in [(.616,.006),(.665,.006),(.665,.16),(.622,.225),(.573,.225)]:
                t=a+s*v*.29+s*w*.069
                verts.append((r*cos(t),r*sin(t),s*v))
        faces.append([j+k for k in range(5)])
        faces.append([j+9-k for k in range(5)])
        for k in range(5):
            l=(k+1)%5
            faces.append([j+k,j+l,j+l+5,j+k+5])
import bmesh
m=bpy.data.meshes.new('Tread')
m.from_pydata(verts,[],faces)
bm=bmesh.new();bm.from_mesh(m);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(m);bm.free()
m.materials.append(rubber)
bpy.context.collection.objects.link(bpy.data.objects.new('Tread',m))
bpy.context.view_layer.objects.active=base
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.join()
base.name='H-094 / wheel'
base.rotation_mode='XYZ'
base.rotation_euler.y=pi/2
bpy.ops.object.transform_apply(location=False,rotation=True,scale=False)
bpy.ops.export_scene.gltf(filepath=str(Path('assets/models/breach/wheel.glb').resolve()),export_animations=False,export_format='GLB',export_yup=True)
