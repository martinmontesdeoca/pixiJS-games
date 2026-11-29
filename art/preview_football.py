"""Offline composition of exported atlas frames, for art review (not a browser capture)."""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'public/themes/football-stadium'


def smooth(low, high, value):
    t = min(1, max(0, (value - low) / (high - low)))
    return t * t * (3 - 2 * t)


def recolor(image, colors):
    result = []
    for red, green, blue, alpha in image.getdata():
        c = [red / 255, green / 255, blue / 255]
        light = max(c)
        n = [value / max(light, .0001) for value in c]
        masks = [smooth(.10, .45, min(n[1], n[2]) - n[0]),
                 smooth(.10, .45, min(n[0], n[2]) - n[1]),
                 smooth(.12, .50, n[1] - max(n[0], n[2]))]
        mask = min(1, sum(masks))
        rgb = [round(255 * min(1, max(0, c[i] * (1 - mask) +
               light * sum(color[i] * weight for color, weight in zip(colors, masks))))) for i in range(3)]
        result.append((*rgb, alpha))
    image.putdata(result)
    return image


def main():
    art = json.loads((SOURCE / 'art.json').read_text())
    pages = [Image.open(ROOT / 'public' / path.lstrip('/')).convert('RGBA') for path in art['pages']]
    canvas = Image.open(SOURCE / 'background.webp').convert('RGBA')
    canvas.alpha_composite(Image.open(SOURCE / 'net.webp').convert('RGBA'))
    for key, colors in [('keeper-idle-000', [(1, .48, .1), (.1, .15, .2), (1, .48, .1)]),
                        (art['clips'].get('striker-idle', art['clips']['striker-kick'])['frames'][0], [(.95, .97, 1), (.07, .2, .45), (.95, .97, 1)])]:
        frame = art['frames'][key]
        x, y, width, height = [frame[value] for value in ['x', 'y', 'width', 'height']]
        image = pages[frame['page']].crop((x, y, x + width, y + height))
        canvas.alpha_composite(recolor(image, colors), (frame['offset']['x'], frame['offset']['y']))
    frame = art['frames']['ball']; x, y = frame['x'], frame['y']
    ball = pages[frame['page']].crop((x, y, x + frame['width'], y + frame['height'])).resize((50, 50), Image.Resampling.LANCZOS)
    canvas.alpha_composite(ball, (round(art['ballOrigin']['x']) - 25, round(art['ballOrigin']['y']) - 25))
    output = ROOT / '.runtime/propshop-bake/integration-preview.png'
    canvas.save(output)
    print(output)


if __name__ == '__main__':
    main()
