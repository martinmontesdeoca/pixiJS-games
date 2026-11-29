"""RTX 5080 diagnostic of the actual PropShop model and Mixamo deformation."""
import sys
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import camera, gpu, light
from propshop_actor import create_player, attach_motion

for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
scene = bpy.context.scene
gpu(scene)
scene.render.resolution_x = 900; scene.render.resolution_y = 900
scene.cycles.samples = 48
scene.render.film_transparent = True
scene.view_settings.view_transform = 'Standard'
scene.world.color = (.24, .24, .24)
light('Soft key', 'AREA', (-3, -4, 5), 450, size=4)
light('Soft fill', 'AREA', (3, -1, 3), 250, size=3)
light('Rim', 'AREA', (0, 3, 4), 400, size=3)
root, player, rig = create_player()
attach_motion(root, rig, 'goalkeeper idle (2)')
scene.frame_set(20)
scene.camera = camera('Player inspection camera', (3, -6, 2.5), (0, 0, .95), 68)
output = ROOT / '.runtime/penalty-resources/propshop'
scene.render.filepath = str(output / 'rig-preview.png')
bpy.ops.render.render(write_still=True)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(output / 'rig-preview.blend'))
print('PROPSHOP_PREVIEW', scene.render.filepath, flush=True)
