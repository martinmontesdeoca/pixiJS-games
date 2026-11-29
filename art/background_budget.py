"""Bound static stadium download size without increasing texture dimensions."""
from io import BytesIO

BACKGROUND_MAX_BYTES = 162_818
BACKGROUND_SIZE = (1360, 640)


def encode_background(image, max_bytes=BACKGROUND_MAX_BYTES):
    if image.size != BACKGROUND_SIZE:
        raise ValueError(f'Unexpected background dimensions: {image.size}')
    rgb = image.convert('RGB')
    for quality in [92, 90, 88, 86, 84, 82, 80, 78, 76, 74, 70, 66, 62]:
        output = BytesIO()
        rgb.save(output, format='WEBP', quality=quality, method=6)
        if output.tell() <= max_bytes:
            return output.getvalue(), quality
    raise ValueError('Background cannot fit the download budget at the minimum quality')
