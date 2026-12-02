"""Render the Home cover from the same baked runners/stalls and manifest as the game."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

root = Path.cwd()
theme = json.loads((root / 'public/themes/raceway/theme.json').read_text(encoding='utf8'))
target = root / 'public/themes/raceway/cover-gates.webp'


def asset(path):
    return Image.open(root / 'public' / path.lstrip('/')).convert('RGBA')


cover = Image.new('RGBA', (720, 446))
panorama = asset(theme['background']).resize((720, 446), Image.Resampling.LANCZOS)
cover.alpha_composite(panorama, (0, -65))
ground = asset(theme['ground']).resize((720, 266), Image.Resampling.LANCZOS)
cover.alpha_composite(ground, (0, 86))
cover.alpha_composite(ImageOps.flip(ground), (0, 352))
back, front = asset(theme['gates']['back']), asset(theme['gates']['front'])
doors = asset(theme['gates']['doors']).crop((0, 0, 384, 320))
width, height = 240, 200
spec = theme['atlas']
origins = [(360, 138 + runner['id'] * 52) for runner in theme['runners']]


def place(image, origin):
    image = image.resize((width, height), Image.Resampling.LANCZOS)
    x = round(origin[0] - spec['pivotX'] * width)
    y = round(origin[1] - spec['pivotY'] * height)
    cover.alpha_composite(image, (x, y))


for origin in origins: place(back, origin)
for runner, origin in zip(theme['runners'], origins): place(asset(runner['portrait']), origin)
for origin in origins:
    place(front, origin)
    place(doors, origin)
font_path = Path('C:/Windows/Fonts/arialbd.ttf')
font = ImageFont.truetype(str(font_path), 16) if font_path.exists() else ImageFont.load_default(size=16)
draw = ImageDraw.Draw(cover)
for runner, origin in zip(theme['runners'], origins):
    x, y = origin[0] - 105, origin[1] - 65
    draw.ellipse((x - 12, y - 12, x + 12, y + 12), fill=runner['color'])
    draw.text((x, y), str(runner['id'] + 1), font=font, anchor='mm', fill='#ffffff')
cover.convert('RGB').save(target, quality=92, method=6)
print(f'{target.name}: {cover.size}, {target.stat().st_size} bytes')
