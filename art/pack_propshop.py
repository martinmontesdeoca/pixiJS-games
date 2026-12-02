"""Trim and pack the actual Blender renders; preserve alpha and clothing color keys."""
import json
from pathlib import Path
from PIL import Image, ImageOps
from background_budget import encode_background

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / '.runtime/propshop-bake'
DESTINATION = ROOT / 'public/themes/football-stadium'
PAGE_SIZE = 2048
PADDING = 2


def main():
    names = ['keeper-idle', 'keeper-left-high', 'keeper-left-low', 'keeper-center-high', 'keeper-center-low', 'striker-kick']
    reports = [json.loads((SOURCE / f'metadata-{name}.json').read_text(encoding='utf-8')) for name in names]
    bake = reports[0]
    bake['clips'] = {key: value for report in reports for key, value in report['clips'].items()}
    bake['contactTargets'] = {key: value for report in reports for key, value in report['contactTargets'].items()}
    DESTINATION.mkdir(parents=True, exist_ok=True)
    prefix = '/themes/football-stadium/'
    for name in ['background', 'net']:
        with Image.open(SOURCE / f'{name}.png') as source:
            if name == 'background':
                encoded, _ = encode_background(source)
                (DESTINATION / 'background.webp').write_bytes(encoded)
            else:
                source.save(DESTINATION / 'net.webp', quality=90, method=6)
    # Two poses share a small texture; the audience remains separate from fixed seats/posts.
    crowd_page = Image.new('RGBA', (920, 310))
    for name, y in [('crowd-idle', 2), ('crowd-cheer', 157)]:
        with Image.open(SOURCE / f'{name}.png') as source:
            strip = source.convert('RGBA').crop((0, 0, 1360, 224)).resize((918, 151), Image.Resampling.LANCZOS)
            crowd_page.paste(strip, (2, y))
    crowd_page.save(DESTINATION / 'crowd.webp', quality=78, method=6)
    with Image.open(SOURCE / 'foreground.png') as source:
        source.save(DESTINATION / 'foreground.webp', lossless=True, method=6)
    images = []
    seen = set()
    sequences = {}
    for name, clip in bake['clips'].items():
        sequences[name] = {key: clip[key] for key in ['frames', 'fps', 'loop']}
        if 'contactFrame' in clip:
            sequences[name]['contactFrame'] = clip['contactFrame']
        for field in ['handPositions', 'groundPositions', 'saveStyle']:
            if field in clip:
                sequences[name][field] = clip[field]
        for frame in clip['frames']:
            if frame in seen:
                continue
            seen.add(frame)
            image = Image.open(SOURCE / f'{frame}.png').convert('RGBA')
            if clip['mirror']:
                image = ImageOps.mirror(image)
            bounds = image.getchannel('A').getbbox()
            if bounds is None:
                raise ValueError(f'Empty athlete render: {frame}')
            images.append((frame, image.crop(bounds), bounds[:2]))
    with Image.open(SOURCE / 'ball.png') as source:
        ball = source.convert('RGBA'); bounds = ball.getchannel('A').getbbox()
        if bounds is None:
            raise ValueError('Missing rendered ball')
        images.append(('ball', ball.crop(bounds), bounds[:2]))
    images.sort(key=lambda item: item[1].height, reverse=True)
    pages = [Image.new('RGBA', (PAGE_SIZE, PAGE_SIZE))]
    frames = {}
    x = y = row_height = 0
    for name, image, offset in images:
        width, height = image.size
        if width + PADDING * 2 > PAGE_SIZE or height + PADDING * 2 > PAGE_SIZE:
            raise ValueError(f'Frame exceeds texture budget: {name}')
        if x + width + PADDING * 2 > PAGE_SIZE:
            x = 0; y += row_height; row_height = 0
        if y + height + PADDING * 2 > PAGE_SIZE:
            pages.append(Image.new('RGBA', (PAGE_SIZE, PAGE_SIZE)))
            x = y = row_height = 0
        px, py = x + PADDING, y + PADDING
        pages[-1].paste(image, (px, py))
        frames[name] = {'page': len(pages) - 1, 'x': px, 'y': py, 'width': width, 'height': height,
                        'offset': {'x': offset[0], 'y': offset[1]}}
        x += width + PADDING * 2; row_height = max(row_height, height + PADDING * 2)
    if len(pages) > 12:
        raise ValueError('Atlas page budget exceeded')
    paths = []
    for index, page in enumerate(pages):
        filename = f'players-{index}.webp'; paths.append(prefix + filename)
        page.save(DESTINATION / filename, lossless=True, method=6)
    targets = bake['contactTargets']
    left_high, left_low = targets['keeper-left-high'], targets['keeper-left-low']
    manifest = {'version': 1, 'id': 'football-stadium', 'width': bake['width'], 'height': bake['height'],
                'background': prefix + 'background.webp', 'net': prefix + 'net.webp', 'pages': paths,
                'goal': bake['goal'], 'ballOrigin': bake['ballOrigin'], 'ballRadius': bake['ballRadius'],
                'ballFrame': 'ball', 'frames': frames, 'clips': sequences,
                'foreground': prefix + 'foreground.webp',
                'crowd': {'image': prefix + 'crowd.webp', 'bounds': {'x': 0, 'y': 0, 'width': 1360, 'height': 224},
                          'idle': {'x': 2, 'y': 2, 'width': 918, 'height': 151},
                          'cheer': {'x': 2, 'y': 157, 'width': 918, 'height': 151},
                          'sectors': 16, 'idleAmplitudePx': .8, 'cheerAmplitudePx': 8, 'celebrateMs': 2800},
                'targets': [left_high, targets['keeper-center-high'],
                            {'x': bake['width'] - left_high['x'], 'y': left_high['y']},
                            left_low, targets['keeper-center-low'],
                            {'x': bake['width'] - left_low['x'], 'y': left_low['y']}]}
    (DESTINATION / 'art.json').write_text(json.dumps(manifest, separators=(',', ':')), encoding='utf-8')
    print(json.dumps({'frames': len(frames), 'pages': len(pages),
                      'downloadBytes': sum(path.stat().st_size for path in DESTINATION.iterdir())}))


if __name__ == '__main__':
    main()
