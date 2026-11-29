"""Prepare attributed crowd recordings and an original procedural football impact."""
import hashlib
import json
import math
import random
import subprocess
import wave
from array import array
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / '.runtime/penalty-resources/crowd-audio'
DESTINATION = ROOT / 'public/themes/football-audio'
DESTINATION.mkdir(parents=True, exist_ok=True)


def encode(source, name, filters, duration, bitrate='64k'):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(source),
                    '-t', str(duration), '-af', filters, '-map_metadata', '-1', '-ac', '1',
                    '-ar', '32000', '-codec:a', 'libmp3lame', '-b:a', bitrate,
                    str(DESTINATION / f'{name}.mp3')], check=True)


# Overlap the end and beginning before repeating, avoiding a click at the loop seam.
ambient = SOURCE / 'Gregor Quendel - Crowd Cheering Sounds - 10 - Ambience.mp3'
subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(ambient),
                '-filter_complex', '[0:a]atrim=start=2:end=8.25,asetpts=PTS-STARTPTS,asplit[a][b];'
                '[a]atrim=start=0:end=6,asetpts=PTS-STARTPTS[a1];'
                '[b]atrim=start=6:end=6.25,asetpts=PTS-STARTPTS[b1];'
                '[b1][a1]acrossfade=d=0.25:c1=tri:c2=tri,highpass=f=120,lowpass=f=6500,alimiter=limit=0.8:level=false[out]',
                '-map', '[out]', '-map_metadata', '-1', '-ac', '1', '-ar', '32000',
                '-codec:a', 'libmp3lame', '-b:a', '64k', str(DESTINATION / 'crowd-ambient.mp3')], check=True)
encode(SOURCE / 'Gregor Quendel - Crowd Cheering Sounds - 04 - Strong cheering - II - Short.mp3',
       'crowd-goal', 'atrim=start=4.2,asetpts=PTS-STARTPTS,highpass=f=150,lowpass=f=8500,'
       'afade=t=in:d=0.015,afade=t=out:st=2.4:d=0.4,alimiter=limit=0.75:level=false,volume=0.55', 2.8)

# Leather/rubber thump, a short shoe slap and air burst, made offline without third-party audio.
sample_rate = 32000
rng = random.Random(8087)
pcm = array('h')
low_noise = 0.0
for index in range(int(sample_rate * .24)):
    time = index / sample_rate
    noise = rng.uniform(-1, 1)
    low_noise += .22 * (noise - low_noise)
    phase = 2 * math.pi * (70 * time + 3.2 * (1 - math.exp(-time * 40)))
    impact = .64 * math.sin(phase) * math.exp(-time * 35)
    slap = .32 * (noise - low_noise) * math.exp(-time * 160)
    air = .16 * low_noise * math.exp(-time * 24)
    attack = min(1, time / .0015)
    pcm.append(round(max(-1, min(1, (impact + slap + air) * attack)) * 32767))
with wave.open(str(SOURCE / 'kick-original.wav'), 'wb') as output:
    output.setnchannels(1); output.setsampwidth(2); output.setframerate(sample_rate); output.writeframes(pcm.tobytes())
encode(SOURCE / 'kick-original.wav', 'ball-kick', 'afade=t=out:st=0.16:d=0.08', .24)

# Original short glove catch and nylon net flutter. The first transient starts at contact.
for name, duration in [('glove-save', .22), ('net-impact', .42)]:
    rng = random.Random(3207 if name == 'glove-save' else 9103)
    pcm = array('h'); low_noise = 0.0
    for index in range(round(sample_rate * duration)):
        time = index / sample_rate; noise = rng.uniform(-1, 1)
        low_noise += .18 * (noise - low_noise)
        if name == 'glove-save':
            phase = 2 * math.pi * (95 * time + 1.4 * (1 - math.exp(-time * 55)))
            thump = .55 * math.sin(phase) * math.exp(-time * 34)
            slap = .35 * (noise - low_noise) * math.exp(-time * 80)
            value = thump + slap + .22 * low_noise * math.exp(-time * 28)
        else:
            thump = .5 * math.sin(2 * math.pi * 125 * time) * math.exp(-time * 60)
            flutter = .3 * noise * math.exp(-time * 10) * (.55 + .45 * math.cos(2 * math.pi * 29 * time))
            cords = sum(.035 * math.sin(2 * math.pi * frequency * time) * math.exp(-time * 14)
                        for frequency in [270, 430, 710])
            value = thump + flutter + cords
        value *= min(1, time / .0015) * min(1, (duration - time) / .045)
        pcm.append(round(max(-.85, min(.85, value)) * 32767))
    path = SOURCE / f'{name}-original.wav'
    with wave.open(str(path), 'wb') as output:
        output.setnchannels(1); output.setsampwidth(2); output.setframerate(sample_rate); output.writeframes(pcm.tobytes())
    encode(path, name, 'anull', duration, '48k')
report = {path.name: {'bytes': path.stat().st_size, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
          for path in DESTINATION.glob('*.mp3')}
(SOURCE / 'export.json').write_text(json.dumps(report, indent=2), encoding='utf8')
print(json.dumps(report, indent=2))
