"""Bake PropShop + real Mixamo clips on RTX 5080; raw FBX stays private/local."""
import json
import argparse
import math
import sys
import time
from pathlib import Path
import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import gpu, material
from football_ball import create_ball
from football_stage import build_stage
from propshop_actor import create_player, attach_motion
from striker_wait import prepend_wait
from keeper_contacts import choose_contact, contact_position, ground_position

OUT = ROOT / '.runtime/propshop-bake'
WIDTH, HEIGHT = 1360, 640
CLIPS = [
    ('keeper-idle', 'goalkeeper idle', 1, 139, 3, 10, True, None, False),
    ('keeper-left-high', 'goalkeeper diving save (2)', 1, 64, 1.5, 20, False, 28, False),
    ('keeper-left-low', 'goalkeeper diving save', 1, 64, 1.5, 20, False, 31, True),
    ('keeper-center-high', 'goalkeeper catch (4)', 1, 61, 1.5, 20, False, 20, False),
    ('keeper-center-low', 'goalkeeper catch', 1, 61, 1.5, 20, False, 30, False),
    ('striker-kick', 'soccer penalty kick', 1, 44, 1.5, 30, False, 24, False),
]


def project(scene, point):
    view = world_to_camera_view(scene, scene.camera, Vector(point))
    return {'x': round(view.x * WIDTH, 3), 'y': round((1 - view.y) * HEIGHT, 3)}


def render(scene, name, enabled=True):
    if not enabled:
        return
    scene.render.filepath = str(OUT / f'{name}.png')
    bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--clip', choices=[clip[0] for clip in CLIPS])
    parser.add_argument('--metadata-only', action='store_true')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    OUT.mkdir(parents=True, exist_ok=True)
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    scene = bpy.context.scene
    devices = gpu(scene); scene.cycles.samples = 32
    ground, net = build_stage(scene)
    stage = list(scene.objects)
    started = time.perf_counter()
    for obj in net:
        obj.hide_render = True
    scene.render.film_transparent = False
    if args.clip in (None, 'keeper-idle'):
        render(scene, 'background', not args.metadata_only)
    for obj in stage:
        obj.hide_render = obj not in net and obj != scene.camera
    scene.render.film_transparent = True
    if args.clip in (None, 'keeper-idle'):
        render(scene, 'net', not args.metadata_only)
    for obj in net:
        obj.hide_render = True
    root, player, rig = create_player()
    # White keeper gloves on the existing hands, with skin retained for the striker.
    glove = material('Keeper gloves', (.75, .79, .82), .65)
    player.data.materials.append(glove)
    hands = [face.index for face in player.data.polygons
             if all(abs(player.data.vertices[index].co.x) > .79 for index in face.vertices)
             and face.material_index == 0]
    clips, targets = {}, {}
    for name, source, first, last, step, fps, loop, contact, mirror in CLIPS:
        if args.clip and name != args.clip:
            continue
        root.location = (0, -.15, 0); root.rotation_euler.z = 0; root.scale = (1, 1, 1)
        motion = attach_motion(root, rig, source)
        for index in hands:
            player.data.polygons[index].material_index = 0 if name == 'striker-kick' else 4
        if name == 'striker-kick':
            root.rotation_euler.z = math.pi
            scene.frame_set(contact); bpy.context.view_layer.update()
            foot = rig.matrix_world @ rig.pose.bones['mixamorig:RightFoot'].head
            root.location += Vector((0, -10.7, .12)) - foot
        frames = []
        if name == 'striker-kick':
            frames, idle_clip = prepend_wait(scene, root, rig, motion,
                lambda key: render(scene, key, not args.metadata_only))
            clips['striker-idle'] = idle_clip
        prefix_count = len(frames)
        hand_mode, hand_positions, ground_positions = None, [], []
        contact_index = prefix_count + round((contact - first) / step) if contact is not None else None
        if name.startswith('keeper-') and contact_index is not None:
            contact_source = first + (contact_index - prefix_count) * step
            scene.frame_set(math.floor(contact_source), subframe=contact_source % 1)
            bpy.context.view_layer.update()
            hand_mode = choose_contact(rig, 'center' in name, mirror, 'high' in name)
        count = round((last - first) / step) + 1
        for index in range(count):
            frame = min(last, first + index * step)
            scene.frame_set(math.floor(frame), subframe=frame % 1)
            if name.startswith('keeper-'):
                bpy.context.view_layer.update()
                ground_point = project(scene, ground_position(rig))
                if mirror:
                    ground_point['x'] = WIDTH - ground_point['x']
                ground_positions.append(ground_point)
            if hand_mode:
                bpy.context.view_layer.update()
                point = project(scene, contact_position(rig, hand_mode))
                if mirror:
                    point['x'] = WIDTH - point['x']
                hand_positions.append(point)
            key = f'{name}-{index:03d}'; render(scene, key, not args.metadata_only); frames.append(key)
        clip = {'frames': frames, 'fps': fps, 'loop': loop, 'source': source,
                'sourceFirstFrame': first, 'sourceStep': step, 'mirror': mirror}
        if ground_positions:
            clip['groundPositions'] = ground_positions
        if contact is not None:
            clip['contactFrame'] = contact_index
            if hand_mode:
                clip['handPositions'] = hand_positions
                clip['saveStyle'] = 'hold' if 'center' in name else 'parry'
                targets[name] = hand_positions[contact_index]
        clips[name] = clip
        bpy.data.objects.remove(motion, do_unlink=True)
        print('CLIP_BAKED', name, len(frames), flush=True)
    player.hide_render = True
    ball = create_ball((0, -10.7, .12))
    if args.clip in (None, 'striker-kick'):
        render(scene, 'ball', not args.metadata_only)
        ball_frames = []
        for index in range(16):
            ball.rotation_euler = (index / 16 * math.tau, .27, .18)
            key = f'ball-roll-{index:03d}'
            render(scene, key, not args.metadata_only); ball_frames.append(key)
        clips['ball-roll'] = {'frames': ball_frames, 'fps': 32, 'loop': True, 'mirror': False}
    tl, br = project(scene, (-3.66, 0, 2.44)), project(scene, (3.66, 0, 0))
    metadata = {'version': 1, 'width': WIDTH, 'height': HEIGHT, 'devices': devices,
                'goal': {'x': tl['x'], 'y': tl['y'], 'width': br['x'] - tl['x'], 'height': br['y'] - tl['y']},
                'ballOrigin': project(scene, (0, -10.7, .12)), 'ballRadius': 25,
                'clips': clips, 'contactTargets': targets,
                'elapsedSeconds': round(time.perf_counter() - started, 3)}
    filename = f'metadata-{args.clip}.json' if args.clip else 'bake.json'
    (OUT / filename).write_text(json.dumps(metadata, indent=2), encoding='utf-8')
    print('PROPSHOP_BAKE_COMPLETE', metadata['elapsedSeconds'], flush=True)


if __name__ == '__main__':
    main()
