"""Shared alpha cleanup for Cycles shadow-catcher sprite exports."""
from PIL import Image, ImageOps


def contact_frame(path):
    frame = ImageOps.mirror(Image.open(path).convert('RGBA'))
    pixels = frame.load()
    width, height = frame.size
    for y in range(height):
        for x in range(width):
            r, g, b, alpha = pixels[x, y]
            # Preserve opaque black manes, boots and hooves. Fade only catcher pixels.
            if max(r, g, b) < 6 and alpha < 245:
                feather = min(1, x / 40, (width - 1 - x) / 40, y / 40, (height - 1 - y) / 40)
                pixels[x, y] = (r, g, b, round(alpha * .32 * max(0, feather)))
    return frame
