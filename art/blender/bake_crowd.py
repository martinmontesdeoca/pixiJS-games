"""Bake the base, two audience poses and fixed posts; no 3D spectators ship."""
import json
import sys
import time
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import gpu
from football_stage import build_stage
from stadium_crowd import add_crowd

for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
scene = bpy.context.scene
devices = gpu(scene); scene.cycles.samples = 32
ground, net = build_stage(scene)
for obj in net:
    obj.hide_render = True
started = time.perf_counter()
scene.render.film_transparent = False
scene.render.filepath = str(ROOT / '.runtime/propshop-bake/background.png')
bpy.ops.render.render(write_still=True)
stage = list(scene.objects)
for obj in stage:
    if obj.type != 'CAMERA':
        obj.hide_render = True
scene.render.film_transparent = True
for name, celebrate in [('crowd-idle', False), ('crowd-cheer', True)]:
    before = set(scene.objects)
    count = add_crowd(scene, celebrate=celebrate)
    scene.render.filepath = str(ROOT / f'.runtime/propshop-bake/{name}.png')
    bpy.ops.render.render(write_still=True)
    for obj in set(scene.objects) - before:
        bpy.data.objects.remove(obj, do_unlink=True)
for obj in stage:
    obj.hide_render = not obj.name.startswith(('Goal upright', 'Goal crossbar'))
scene.render.filepath = str(ROOT / '.runtime/propshop-bake/foreground.png')
bpy.ops.render.render(write_still=True)
report = {'spectators': count, 'devices': devices, 'samples': 32, 'engine': 'CYCLES',
          'backend': 'OPTIX', 'runtimeSpectatorObjects': 0, 'seconds': round(time.perf_counter() - started, 3)}
(ROOT / '.runtime/propshop-bake/crowd.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
print('CROWD_BAKED', json.dumps(report), flush=True)
