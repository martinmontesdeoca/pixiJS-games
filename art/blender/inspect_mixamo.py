"""Inspect legitimately downloaded Mixamo FBX files without publishing sources.

Run with Blender --background --factory-startup --disable-autoexec --python
art/blender/inspect_mixamo.py. The report is local working data, not game art.
"""
import hashlib
import json
from pathlib import Path

import bpy


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / '.runtime/penalty-resources/mixamo/soccer'
OUTPUT = ROOT / '.runtime/penalty-resources/mixamo/inspection.json'
TRACKED_BONES = ('Hips', 'Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot')
CLIPS = (
    'soccer penalty kick',
    'goalkeeper idle', 'goalkeeper idle (2)',
    'goalkeeper diving save', 'goalkeeper diving save (2)',
    'goalkeeper catch', 'goalkeeper catch (2)',
    'goalkeeper catch (3)', 'goalkeeper catch (4)',
    'goalkeeper body block', 'goalkeeper body block (2)',
    'goalkeeper body block (3)', 'goalkeeper miss',
)


def reset_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for action in list(bpy.data.actions):
        bpy.data.actions.remove(action)


def inspect_clip(path):
    reset_scene()
    bpy.ops.import_scene.fbx(filepath=str(path))
    rigs = [obj for obj in bpy.context.scene.objects if obj.type == 'ARMATURE']
    if len(rigs) != 1:
        raise ValueError(f'{path.name}: expected one armature, found {len(rigs)}')
    rig = rigs[0]
    if not rig.animation_data or not rig.animation_data.action:
        raise ValueError(f'{path.name}: missing active animation')
    action = rig.animation_data.action
    start, end = (round(value) for value in action.frame_range)
    bones = {}
    for semantic in TRACKED_BONES:
        matches = [bone for bone in rig.pose.bones if bone.name.split(':')[-1] == semantic]
        if len(matches) != 1:
            raise ValueError(f'{path.name}: missing or ambiguous {semantic}')
        bones[semantic] = matches[0]
    samples = []
    for index in range(9):
        frame = round(start + (end - start) * index / 8)
        bpy.context.scene.frame_set(frame)
        samples.append({
            'frame': frame,
            'positionsMeters': {
                name: [round(value, 4) for value in rig.matrix_world @ bone.head]
                for name, bone in bones.items()
            },
        })
    fps = bpy.context.scene.render.fps / bpy.context.scene.render.fps_base
    return {
        'file': path.name,
        'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
        'fps': fps,
        'startFrame': start,
        'endFrame': end,
        'durationSeconds': (end - start) / fps,
        'boneCount': len(rig.data.bones),
        'meshCount': sum(obj.type == 'MESH' for obj in bpy.context.scene.objects),
        'samples': samples,
    }


def main():
    if not SOURCE.is_dir():
        raise FileNotFoundError(f'Download and extract the authorized Mixamo pack to {SOURCE}')
    clips = []
    for name in CLIPS:
        clip = inspect_clip(SOURCE / f'{name}.fbx')
        clips.append(clip)
        print('MIXAMO_CLIP', json.dumps({key: value for key, value in clip.items() if key != 'samples'}), flush=True)
    report = {
        'version': 1,
        'source': 'Adobe Mixamo Soccer Game Pack; downloaded through the authenticated UI',
        'blenderVersion': bpy.app.version_string,
        'coordinateSystem': 'Blender world, Z up, meters; no retargeting applied',
        'clips': clips,
    }
    OUTPUT.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print('MIXAMO_REPORT', OUTPUT, flush=True)


if __name__ == '__main__':
    main()
