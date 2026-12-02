"""Pack six manifest-defined identities; run after render_racing.py -- --variants."""
import json
import math
from pathlib import Path
from PIL import Image
from racing_sprite_pack import contact_frame

root = Path.cwd()
target = root / 'public/themes/raceway'
theme = json.loads((target / 'theme.json').read_text(encoding='utf8'))
spec = theme['atlas']
width, height = spec['frameWidth'], spec['frameHeight']
atlas = Image.new('RGBA', (spec['columns'] * width, math.ceil(spec['totalFrames'] / spec['columns']) * height))
preview = Image.new('RGB', (480 * 3, 400 * 2), '#263d33')
for runner in theme['runners']:
    folder = root / f'.runtime/racing-source/variants/{runner["id"]}'
    for local in range(max(spec['frames'], spec['idleFrame'] + 1)):
        filename = 'idle.png' if local == spec['idleFrame'] else f'horse-{local:02}.png'
        frame = contact_frame(folder / filename)
        if frame.size != (width, height): raise ValueError(f'Unexpected frame size: {folder / filename}')
        index = runner['frameOffset'] + local
        atlas.paste(frame, ((index % spec['columns']) * width, (index // spec['columns']) * height))
    portrait = contact_frame(folder / 'portrait.png')
    portrait.save(root / 'public' / runner['portrait'].lstrip('/'), quality=92, method=6)
    preview.paste(portrait, (runner['id'] % 3 * 480, runner['id'] // 3 * 400), portrait)
atlas.save(root / 'public' / spec['src'].lstrip('/'), quality=90, method=6)
preview.save(root / '.runtime/racing-source/runner-appearances.jpg', quality=94)
print(f'Atlas: {atlas.size}, {spec["totalFrames"]} frames; six portraits; {atlas.width * atlas.height * 4 / 1048576:.1f} MiB RGBA')
