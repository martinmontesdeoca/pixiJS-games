"""Offline contact sheet from the shipped atlas, not a browser screenshot."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps
from preview_football import recolor

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'public/themes/football-stadium'
art = json.loads((SOURCE / 'art.json').read_text())
pages = [Image.open(ROOT / 'public' / path.lstrip('/')).convert('RGBA') for path in art['pages']]
background = Image.open(SOURCE / 'background.webp').convert('RGBA')
background.alpha_composite(Image.open(SOURCE / 'net.webp').convert('RGBA'))
goal = art['goal']
bounds = (int(goal['x']) - 25, int(goal['y']) - 25,
          int(goal['x'] + goal['width']) + 25, int(goal['y'] + goal['height']) + 40)
panel_width, panel_height = bounds[2] - bounds[0], bounds[3] - bounds[1]
sheet = Image.new('RGB', (panel_width * 3, panel_height * 2), '#172438')


def atlas_frame(key):
    frame = art['frames'][key]
    return pages[frame['page']].crop((frame['x'], frame['y'], frame['x'] + frame['width'], frame['y'] + frame['height']))


for zone in range(6):
    side = zone % 3
    name = f"keeper-{'center' if side == 1 else 'left'}-{'high' if zone < 3 else 'low'}"
    clip = art['clips'][name]
    key = clip['frames'][clip['contactFrame']]
    frame = art['frames'][key]
    actor = Image.new('RGBA', background.size)
    actor.alpha_composite(recolor(atlas_frame(key), [(1, .48, .1), (.1, .15, .2), (1, .48, .1)]),
                          (frame['offset']['x'], frame['offset']['y']))
    hand = clip['handPositions'][clip['contactFrame']]
    x = art['width'] - hand['x'] if side == 2 else hand['x']
    if side == 2:
        actor = ImageOps.mirror(actor)
    canvas = background.copy(); canvas.alpha_composite(actor)
    ball = atlas_frame(art['ballFrame']).resize((16, 16), Image.Resampling.LANCZOS)
    canvas.alpha_composite(ball, (round(x) - 8, round(hand['y']) - 8))
    panel = canvas.crop(bounds).convert('RGB')
    ImageDraw.Draw(panel).text((12, 10), f'ZONE {zone + 1} | {clip["saveStyle"]}', fill='white')
    sheet.paste(panel, (side * panel_width, (zone // 3) * panel_height))
output = ROOT / '.runtime/propshop-bake/keeper-contact-sheet.png'
sheet.save(output)
print(output)
