"""Rebake only the static pitch/background, retaining all actor/crowd/net atlases."""
import json
import sys
import time
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import gpu
from football_stage import build_stage

for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
scene = bpy.context.scene
devices = gpu(scene)
scene.cycles.samples = 64
scene.cycles.seed = 5080
scene.render.use_persistent_data = False
ground, net = build_stage(scene)
for obj in net:
    obj.hide_render = True
output = ROOT / '.runtime/turf-bake'
output.mkdir(parents=True, exist_ok=True)
scene.render.film_transparent = False
scene.render.filepath = str(output / 'background.png')
started = time.perf_counter()
bpy.ops.render.render(write_still=True)
report = {'devices': devices, 'engine': 'CYCLES', 'backend': 'OPTIX', 'samples': 64,
          'width': 1360, 'height': 640, 'offlineBlades': 85000, 'runtimeExtraObjects': 0,
          'seconds': round(time.perf_counter() - started, 3)}
(output / 'render.json').write_text(json.dumps(report, indent=2), encoding='utf8')
print('TURF_BAKED', json.dumps(report), flush=True)
