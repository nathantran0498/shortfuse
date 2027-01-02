"""Run from the project root with Blender 4.3, after building the Bob barrier."""
from pathlib import Path
import bpy,math,sys
from mathutils import Vector,Euler
from math import sin,cos,pi
root=Path.cwd()
assets=root/'assets/models/breach'
work=Path(sys.argv[sys.argv.index('--')+1])
work.mkdir(exist_ok=True,parents=True)
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def export(path):
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,export_animations=False,export_texcoords=True,export_apply=True)
clear()
def paint(name,color,metal=0,r=.48):
    m=bpy.data.materials.new(name);m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Metallic'].default_value=metal
    bs.inputs['Roughness'].default_value=r
    return m
white=paint('Frost enamel',(.64,.74,.83),.22)
orange=paint('Rescue orange',(.92,.1,.025),.26)
black=paint('Gunmetal',(.045,.08,.12),.54)
silver=paint('Nickel',(.24,.33,.43),.58)
def assign(mat):
    obj=bpy.context.object;obj.data.materials.append(mat);return obj
def rod(a,b,r,mat,verts=10):
    d=Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=d.length,location=Vector(a)+d/2)
    o=assign(mat);o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
def ring(radius,z,thick,mat):
    bpy.ops.mesh.primitive_torus_add(major_segments=48,minor_segments=6,major_radius=radius,minor_radius=thick,location=P(radius,0,z)-rot@Vector((radius,0,0)),rotation=rot.to_euler())
    assign(mat)
rot=Euler((-.96,.14,.66)).to_matrix()
def P(r,a,z=None):
    return Vector((0,0,3.6))+rot@Vector((r*cos(a),r*sin(a),r*r*.122 if z==None else z))
def hub(r,z,end,m):
    rod(P(0,0,z),P(0,0,end),r,m,28)
for i in range(24):
    coords=[P(.25+j*.43,(i+k/3)*pi/12) for j in range(7) for k in range(4)]
    faces=[]
    for j in range(6):
        for k in range(3):
            a=4*j+k;faces.append([a,a+4,a+5,a+1])
    mesh=bpy.data.meshes.new('Sector');mesh.from_pydata(coords,[],faces);mesh.materials.append(white);mesh.materials.append(orange)
    for k,f in enumerate(mesh.polygons):f.material_index=int(i%6<2 and k>=12)
    o=bpy.data.objects.new('Sector',mesh);bpy.context.collection.objects.link(o)
    o.modifiers.new('Backing','SOLIDIFY').thickness=.04
    a=i*pi/12
    rod(P(.28,a,-.2),P(2.83,a,.948),.035,silver)
    rod(P(1.6,a,.005),P(1.6,a,.316),.035,black)
    if i%6==0:
        rod(P(2.38,a),P(.12,a,2.17),.043,black)
for r,z in ((2.83,.976),(1.55,-.005),(.93,-.22)):ring(r,z,.064,black)
hub(.72,-.45,.11,silver);hub(.4,-.05,.24,black);hub(.27,1.96,2.53,orange);hub(.34,2.31,2.42,black);hub(.2,2.53,2.63,white)
for r,z,b,mat in [(1,0,.18,black),(.72,.18,.36,orange),(.55,.36,2.02,silver),(.62,1.85,2.08,black),(.44,2.08,3.5,black)]:
    rod((0,0,z),(0,0,b),r,mat,32)
for i in (-1,1):
    rod((i*.46,0,1.2),(i*.66,.12,3.5),.14,silver)
    rod((i*.9,0,3.5),(0,0,3.5),.28,orange)
for ob in list(bpy.context.scene.objects):
    bpy.context.view_layer.objects.active=ob
    for mod in ob.modifiers:bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.join()
bpy.context.object.name='HELIOS / tracking dish'
export(assets/'dish.glb')
# The static scale reference is independent of the rig used for combat.
clear()
source=Path(sys.argv[sys.argv.index('--')+2])
bpy.ops.import_scene.gltf(filepath=str(source))
bpy.context.scene.frame_set(1)
dg=bpy.context.evaluated_depsgraph_get()
originals=list(bpy.context.scene.objects)
for o in originals:
    if o.type!='MESH' or o.data.name.startswith('Icosphere'):continue
    m=bpy.data.meshes.new_from_object(o.evaluated_get(dg),depsgraph=dg)
    ob=bpy.data.objects.new('Sentinel',m);bpy.context.collection.objects.link(ob);ob.matrix_world=o.matrix_world.copy()
for o in originals:bpy.data.objects.remove(o,do_unlink=True)
for im in bpy.data.images:
    if im.size[0]>1024:
        im.scale(1024,1024);im.pack()
export(work/'sentinel.glb')
for f in (work/'sentinel.glb',assets/'jersey.glb',assets/'dish.glb'):
    clear()
    bpy.ops.import_scene.gltf(filepath=str(f))
    ps=[o.matrix_world@Vector(p) for o in bpy.context.scene.objects if o.type=='MESH' for p in o.bound_box]
    print(f.name,[(round(min(v),2),round(max(v),2)) for v in zip(*ps)])
