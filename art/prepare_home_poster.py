"""Small static Home poster from the existing attributed football bake, no new 3D assets."""
import json
from pathlib import Path
from PIL import Image
from preview_football import recolor

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'public/themes/football-stadium'
art = json.loads((SOURCE / 'art.json').read_text(encoding='utf8'))
canvas = Image.open(SOURCE / 'background.webp').convert('RGBA')
crowd = art['crowd']
with Image.open(ROOT / 'public' / crowd['image'].lstrip('/')) as sheet:
    frame = crowd['idle']; bounds = crowd['bounds']
    image = sheet.crop((frame['x'], frame['y'], frame['x'] + frame['width'], frame['y'] + frame['height']))
    canvas.alpha_composite(image.resize((bounds['width'], bounds['height']), Image.Resampling.LANCZOS), (bounds['x'], bounds['y']))
canvas.alpha_composite(Image.open(SOURCE / 'foreground.webp').convert('RGBA'))
canvas.alpha_composite(Image.open(SOURCE / 'net.webp').convert('RGBA'))
pages = [Image.open(ROOT / 'public' / path.lstrip('/')).convert('RGBA') for path in art['pages']]
kick = art['clips']['striker-kick']
# The ball is farther from the camera than the striking boot and shin.
# Match the game's layer order rather than painting it over the player's leg.
frame = art['frames']['ball']; x, y = frame['x'], frame['y']
ball = pages[frame['page']].crop((x, y, x + frame['width'], y + frame['height'])).resize((50, 50), Image.Resampling.LANCZOS)
canvas.alpha_composite(ball, (round(art['ballOrigin']['x']) - 25, round(art['ballOrigin']['y']) - 25))
for key, colors in [('keeper-idle-000', [(1, .48, .1), (.1, .15, .2), (1, .48, .1)]),
                    (kick['frames'][kick['contactFrame']], [(.08, .3, .68), (.95, .97, 1), (.08, .3, .68)])]:
    frame = art['frames'][key]
    x, y, width, height = [frame[field] for field in ['x', 'y', 'width', 'height']]
    player = pages[frame['page']].crop((x, y, x + width, y + height))
    canvas.alpha_composite(recolor(player, colors), (frame['offset']['x'], frame['offset']['y']))
destination = ROOT / 'public/themes/home'; destination.mkdir(exist_ok=True)
canvas.crop((260, 0, 1100, 640)).resize((720, 548), Image.Resampling.LANCZOS).convert('RGB').save(destination / 'football.webp', quality=85, method=6)
print('Home football poster:', (destination / 'football.webp').stat().st_size, 'bytes')
