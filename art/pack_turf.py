"""Stage or publish a turf-only bake without repacking animated atlases."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path
from PIL import Image
from background_budget import BACKGROUND_MAX_BYTES, encode_background

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / '.runtime/turf-bake'
DESTINATION = ROOT / 'public/themes/football-stadium'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--publish', action='store_true')
    args = parser.parse_args()
    manifest = json.loads((DESTINATION / 'art.json').read_text(encoding='utf8'))
    assets = set([manifest['net'], *manifest['pages'], manifest['foreground'], manifest['crowd']['image']])
    other_bytes = sum((ROOT / 'public' / path.lstrip('/')).stat().st_size for path in assets)
    other_bytes += (DESTINATION / 'art.json').stat().st_size
    max_bytes = min(BACKGROUND_MAX_BYTES, 4_000_000 - other_bytes)
    if max_bytes <= 0:
        raise ValueError('No remaining stadium download budget')
    with Image.open(SOURCE / 'background.png') as image:
        data, quality = encode_background(image, max_bytes)
    staged = SOURCE / 'background.webp'
    staged.write_bytes(data)
    report = {'backgroundBytes': len(data), 'backgroundLimitBytes': max_bytes, 'quality': quality,
              'width': 1360, 'height': 640, 'decodedRgbaBytes': 1360 * 640 * 4,
              'totalArtBytes': other_bytes + len(data), 'sha256': hashlib.sha256(data).hexdigest()}
    if args.publish:
        # Same asset and scene topology; no changes to net, crowd, clothes or game logic.
        shutil.copyfile(staged, DESTINATION / 'background.webp')
        shutil.copyfile(SOURCE / 'background.png', ROOT / '.runtime/propshop-bake/background.png')
    (SOURCE / 'export.json').write_text(json.dumps(report, indent=2), encoding='utf8')
    print(json.dumps({'published': args.publish, **report}))


if __name__ == '__main__':
    main()
