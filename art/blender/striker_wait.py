"""Bake an upright Mixamo wait pose and a short skeletal blend into the run-up."""
import bpy
from propshop_actor import import_fbx, MOTIONS


def prepend_wait(scene, root, rig, kick_motion, render_frame):
    scene.frame_set(1); bpy.context.view_layer.update()
    kick_hips = kick_motion.matrix_world @ kick_motion.pose.bones['mixamorig:Hips'].head
    idle = next(obj for obj in import_fbx(MOTIONS / 'offensive idle.fbx') if obj.type == 'ARMATURE')
    idle.scale *= 1.014; idle.parent = root
    scene.frame_set(1); bpy.context.view_layer.update()
    pose = {bone.name: bone.matrix_basis.copy() for bone in idle.pose.bones}
    idle.animation_data_clear()
    for bone in idle.pose.bones:
        bone.matrix_basis = pose[bone.name]
    bpy.context.view_layer.update()
    idle_hips = idle.matrix_world @ idle.pose.bones['mixamorig:Hips'].head
    shift = kick_hips - idle_hips; shift.z = 0
    idle.location += root.matrix_world.inverted().to_3x3() @ shift
    blends = []
    for bone in rig.pose.bones:
        for constraint in list(bone.constraints):
            bone.constraints.remove(constraint)
        kinds = ['COPY_ROTATION', 'COPY_LOCATION'] if bone.name.endswith(':Hips') else ['COPY_ROTATION']
        for kind in kinds:
            base = bone.constraints.new(kind); base.target = idle; base.subtarget = bone.name
            base.target_space = 'WORLD'; base.owner_space = 'WORLD'
            blend = bone.constraints.new(kind); blend.target = kick_motion; blend.subtarget = bone.name
            blend.target_space = 'WORLD'; blend.owner_space = 'WORLD'; blend.influence = 0
            blends.append(blend)
    bpy.context.view_layer.update()
    idle_name = 'striker-idle-000'; render_frame(idle_name)
    frames = []
    for index in range(4):
        for constraint in blends:
            constraint.influence = index / 3
        bpy.context.view_layer.update()
        name = f'striker-start-{index:03d}'; render_frame(name); frames.append(name)
    return frames, {'frames': [idle_name], 'fps': 1, 'loop': True, 'mirror': False}
