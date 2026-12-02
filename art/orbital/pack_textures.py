"""Optimize the generated Orbital textures; preserve alpha and aspect ratios."""
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / 'public/themes/orbital'
OUTPUT.mkdir(parents=True, exist_ok=True)

for name, size in [('nebula', (1536, 864)), ('planet', (768, 768)),
                   ('pioneer', (512, 288)), ('vector', (512, 288)), ('eclipse', (512, 288))]:
    image = Image.open(ROOT / f'.runtime/orbital-{name}-source.png')
    if name == 'nebula':
        optimized = ImageOps.fit(image.convert('RGB'), size, method=Image.Resampling.LANCZOS)
    else:
        image = image.convert('RGBA')
        image.thumbnail(size, Image.Resampling.LANCZOS)
        optimized = Image.new('RGBA', size)
        optimized.paste(image, ((size[0] - image.width) // 2, (size[1] - image.height) // 2))
    target = OUTPUT / f'cinematic-{name}.webp'
    optimized.save(target, 'WEBP', quality=88, method=6)
    print(f'{target.name}: {size[0]}x{size[1]}, {target.stat().st_size} bytes')
