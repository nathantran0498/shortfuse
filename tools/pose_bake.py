"""Use Blender Studio Pose Shape Keys to convert posed corrections to bind space.
Run in background via rig_pipeline.py. Never edit a source armature or file.
"""

from pathlib import Path
import sys
import bpy
import numpy as np
from mathutils import Matrix


def evaluated(obj):
    bpy.context.view_layer.update()
    mesh = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    out = np.empty((len(mesh.vertices), 3), dtype='f4')
    mesh.vertices.foreach_get('co', out.ravel())
    return out


def make_object(name, mesh):
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    return ob


def bake(file):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # The extension is installed in the project's user-resources directory.
    if not hasattr(bpy.types.Mesh, 'pose_keys'):
        bpy.ops.preferences.addon_enable(module='bl_ext.user_default.pose_shape_keys')
    data = np.load(file)
    ctx = bpy.context
    mesh = bpy.data.meshes.new(file.stem)
    base = (data['base'] * 0.001).astype('f4')
    mesh.from_pydata(base.tolist(), [], data['faces'].tolist())
    mesh.update()
    obj = make_object(file.stem, mesh)
    arm = bpy.data.armatures.new('Grip')
    rig = make_object('Grip', arm)
    ctx.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    # The runtime has already solved the hierarchy. Reproduce each world
    # transform directly, preserving the source per-vertex weights.
    for name, p in zip(data['names'], data['heads'] * 0.001):
        bone = arm.edit_bones.new(str(name))
        bone.head = p
        bone.tail = p + (0, 0.015, 0)
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.animation_data_create()
    action = bpy.data.actions.new(file.stem)
    rig.animation_data.action = action
    weights, joints = data['weights'], data['joints']
    for j, (name, transform) in enumerate(zip(data['names'], data['transforms'])):
        g = obj.vertex_groups.new(name=str(name))
        for i, col in zip(*np.where((joints == j) & (weights > 0))):
            g.add([int(i)], float(weights[i, col]), 'REPLACE')
        transform[:3, 3] *= 0.001
        pb = rig.pose.bones[str(name)]
        pb.matrix = Matrix(transform.tolist()) @ pb.bone.matrix_local
        pb.keyframe_insert('location', frame=1)
        pb.keyframe_insert('rotation_quaternion', frame=1)
    ctx.scene.frame_set(1)
    ctx.view_layer.objects.active = obj
    obj.select_set(True)
    deform = obj.modifiers.new('Game skin', 'ARMATURE')
    deform.object = rig
    obj.shape_key_add(name='Basis')
    key = obj.shape_key_add(name='Volume')
    posed = evaluated(obj)
    err = np.max(np.abs(posed * 1000 - data['sample']))
    if err > 0.02:
        raise RuntimeError(f'{file.stem}: pose differs by {err:.4f} mm')
    # DQ is a reference for local curvature. Keep this change small at the
    # glove seams and lock the entire weapon-facing contact patch.
    deform.use_deform_preserve_volume = True
    volume = evaluated(obj)
    correct = obj.modifiers.new('Soften folds', 'CORRECTIVE_SMOOTH')
    correct.factor = 0.32
    correct.iterations = 3
    correct.smooth_type = 'LENGTH_WEIGHTED'
    smooth = evaluated(obj)
    obj.modifiers.remove(correct)
    deform.use_deform_preserve_volume = False
    shift = (volume - posed) * 0.32 + (smooth - volume) * 0.52
    shift *= np.minimum(1, 0.0009 / np.maximum(1e-8, np.linalg.norm(shift, axis=1)))[:, None]
    sculpt = (posed + shift * data['mask'][:, None]).astype('f4')
    storage = make_object('Sculpt', bpy.data.meshes.new('Sculpt'))
    storage.data.from_pydata(sculpt.tolist(), [], data['faces'].tolist())
    storage.data.update()
    pose = mesh.pose_keys.add()
    pose.name, pose.action, pose.frame = file.stem, action, 1
    pose.storage_object = storage
    pose.target_shapes.add().shape_key_name = key.name
    mesh.active_pose_key_index = 0
    ctx.view_layer.update()
    if bpy.ops.object.posekey_push() != {'FINISHED'}:
        raise RuntimeError('Pose key transfer failed: ' + file.stem)
    shape = np.empty_like(base)
    key.data.foreach_get('co', shape.ravel())
    delta = (shape - base) * 1000
    if not np.isfinite(delta).all() or np.abs(delta).max() < 0.001:
        raise ValueError('Invalid corrective: ' + file.stem)
    print(
        file.stem,
        'match mm',
        round(float(err), 5),
        'max PSK mm',
        round(float(np.abs(delta).max()), 3),
        flush=True,
    )
    np.save(file.with_suffix('.npy'), delta)


folder = Path(sys.argv[sys.argv.index('--') + 1])
for file in sorted(folder.glob('*.npz')):
    bake(file)
