"""Export the two generated surface edits at the existing race-ground contract."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[2]
for name in ['turf', 'synthetic']:
    source = root / f'.runtime/racing-{name}-source.png'
    target = root / f'public/themes/raceway/ground-{name}.webp'
    image = Image.open(source).convert('RGB').resize((1000, 370), Image.Resampling.LANCZOS)
    image.save(target, quality=88, method=6)
    print(f'{target.name}: 1000x370, {target.stat().st_size} bytes')
