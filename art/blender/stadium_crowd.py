"""Distant spectators made from the licensed player mesh, baked into the backdrop."""
import random
import bpy
from mathutils import Vector
from propshop_actor import create_player, attach_motion, costume_material

PALETTE = [(0.8, .09, .08), (.04, .22, .68), (.8, .78, .72), (.08, .13, .18),
           (.83, .49, .06), (.06, .43, .35), (.37, .12, .38), (.24, .29, .35)]


def crowd_meshes(scene, celebrate=False):
    root, player, rig = create_player()
    variants = []
    poses = [('offensive idle', 1), ('offensive idle', 80), ('offensive idle', 120),
             ('goalkeeper directing', 40), ('goalkeeper directing', 90), ('goalkeeper directing (2)', 45)]
    if celebrate:
        poses = [('throw in', frame) for frame in [10, 15, 20, 25, 30, 35]]
    for index, (source, frame) in enumerate(poses):
        motion = attach_motion(root, rig, source)
        scene.frame_set(frame); bpy.context.view_layer.update()
        evaluated = player.evaluated_get(bpy.context.evaluated_depsgraph_get())
        mesh = bpy.data.meshes.new_from_object(evaluated)
        faces = [face for face in mesh.polygons if sum(mesh.vertices[v].co.z for v in face.vertices) / len(face.vertices) > .86]
        used = sorted({v for face in faces for v in face.vertices})
        remap = {old: new for new, old in enumerate(used)}
        body = bpy.data.meshes.new(f'Spectator upper body {index}')
        body.from_pydata([tuple(mesh.vertices[v].co - Vector((0, 0, .86))) for v in used], [],
                         [[remap[v] for v in face.vertices] for face in faces])
        body.uv_layers.new(name='UVMap')
        original_uv = mesh.uv_layers.active.data
        for new_face, original in zip(body.polygons, faces):
            new_face.material_index = original.material_index; new_face.use_smooth = True
            for new_loop, old_loop in zip(new_face.loop_indices, original.loop_indices):
                body.uv_layers.active.data[new_loop].uv = original_uv[old_loop].uv
        for mat in player.data.materials:
            body.materials.append(mat)
        variants.append(body)
        bpy.data.meshes.remove(mesh)
        bpy.data.objects.remove(motion, do_unlink=True)
    # Material variants share geometry and retain source skin/hair/UV detail.
    colored = []
    for index, color in enumerate(PALETTE):
        body = variants[index % len(variants)].copy()
        body.materials[1] = costume_material(player.data.materials[0], f'Spectator shirt {index}', color)
        colored.append(body)
    for obj in [player, rig, root]:
        bpy.data.objects.remove(obj, do_unlink=True)
    return colored


def add_crowd(scene, width=1360, height=640, celebrate=False):
    variants = crowd_meshes(scene, celebrate)
    rng = random.Random(7023)  # Offline visual variation only; never used for game outcomes.
    inverse = scene.camera.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(), x=width, y=height).inverted()
    count = 0
    rows = [(104 + row * 4.35, 132 + row * .7) for row in range(23)]
    rows += [(4 + row * 5.0, 182 + row) for row in range(4)]
    for row, (baseline, distance) in enumerate(rows):
        for column in range(198):
            x = column * 7.0 + (row % 2) * 3.5
            # Keep the photographed stair aisles clear instead of covering them with fans.
            aisle = [210 - (baseline - 100) * .7, 475 - (baseline - 100) * .22,
                     1040 + (baseline - 100) * .7]
            if any(abs(x - center) < 12 for center in aisle) or rng.random() < .10:
                continue
            x += rng.uniform(-.8, .8); y = baseline + rng.uniform(-.6, .6)
            ray = inverse @ Vector((x / width * 2 - 1, 1 - y / height * 2, -1, 1))
            local = Vector((ray.x, ray.y, ray.z)); local *= -distance / local.z
            obj = bpy.data.objects.new('Baked spectator', rng.choice(variants))
            scene.collection.objects.link(obj)
            obj.location = scene.camera.matrix_world @ local
            size = rng.uniform(.86, 1.09); obj.scale = (size, size, size)
            obj.rotation_euler.z = rng.uniform(-.18, .18)
            count += 1
    return count
