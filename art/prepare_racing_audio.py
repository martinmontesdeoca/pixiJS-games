"""Original starter bell, gate release and horn; no third-party sound source."""
import math
import random
import subprocess
import wave
from array import array
from pathlib import Path

root = Path(__file__).resolve().parents[1]
target = root / 'public/themes/racing-audio'
target.mkdir(parents=True, exist_ok=True)
source = root / '.runtime/racing-start-original.wav'
rate = 32000
duration = 1.25
rng = random.Random(4102)
samples = []
for index in range(round(rate * duration)):
    time = index / rate
    release = rng.uniform(-1, 1) * math.exp(-time * 65) * .19
    metal = sum(math.sin(2 * math.pi * frequency * time) * math.exp(-time * decay) * gain
                for frequency, decay, gain in [(640, 17, .13), (1170, 24, .07), (2200, 38, .035)])
    bell_time = max(0, time - .025)
    bell = sum(math.sin(2 * math.pi * 880 * ratio * bell_time) * math.exp(-bell_time * 5.5) * gain
               for ratio, gain in [(1, .18), (2.76, .05), (5.4, .015)]) if time > .025 else 0
    horn_time = time - .08
    horn = 0
    if 0 < horn_time < .65:
        envelope = min(1, horn_time / .025) * min(1, (.65 - horn_time) / .22)
        horn = envelope * sum(math.sin(2 * math.pi * frequency * horn_time) * gain
                              for frequency, gain in [(293.66, .16), (369.99, .12), (587.32, .035)])
    samples.append((release + metal + bell + horn) * min(1, time / .0015))
peak = max(abs(sample) for sample in samples)
pcm = array('h', (round(sample / peak * .83 * 32767) for sample in samples))
with wave.open(str(source), 'wb') as output:
    output.setnchannels(1); output.setsampwidth(2); output.setframerate(rate); output.writeframes(pcm.tobytes())
destination = target / 'gate-start.mp3'
subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(source), '-map_metadata', '-1',
                '-ac', '1', '-ar', str(rate), '-codec:a', 'libmp3lame', '-b:a', '64k', str(destination)], check=True)
print(f'{destination.name}: {destination.stat().st_size} bytes, {duration}s mono')

# Original four-beat gallop: hard hoof transients, low body thumps and dirt scrape.
hoof_rate, hoof_duration = 32000, 1.1
hoof_rng = random.Random(7319)
beats = [(base + offset, gain) for base in [0, .55] for offset, gain in [(0, 1), (.075, .8), (.18, .95), (.265, .72)]]
herd = [(0, .8, 1), (.055, .62, .91), (.13, .54, 1.12), (.21, .46, 1.05), (.315, .4, .86), (.405, .34, 1.18)]
hoof_pcm = array('h')
low_noise = 0.0
for index in range(round(hoof_rate * hoof_duration)):
    time = index / hoof_rate
    noise = hoof_rng.uniform(-1, 1); low_noise += .22 * (noise - low_noise)
    value = 0
    for phase, horse_gain, pitch in herd:
      for beat, gain in beats:
        elapsed = (time - phase - beat) % hoof_duration
        if 0 <= elapsed < .17:
            attack = min(1, elapsed / .001)
            knock = sum(math.sin(2 * math.pi * hz * pitch * elapsed) * amp for hz, amp in [(160, .34), (610, .16), (1170, .09)])
            value += horse_gain * gain * attack * (knock * math.exp(-elapsed * 65) + .32 * noise * math.exp(-elapsed * 140)
                                     + .18 * low_noise * math.exp(-elapsed * 26))
    hoof_pcm.append(round(max(-.9, min(.9, value)) * 32767))
hoof_source = root / '.runtime/racing-hooves-original.wav'
with wave.open(str(hoof_source), 'wb') as output:
    output.setnchannels(1); output.setsampwidth(2); output.setframerate(hoof_rate); output.writeframes(hoof_pcm.tobytes())
subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(hoof_source),
                '-af', 'loudnorm=I=-17:TP=-2:LRA=7', '-map_metadata', '-1', '-ac', '1', '-ar', '32000',
                '-codec:a', 'libmp3lame', '-b:a', '64k', str(target / 'horse-gallop.mp3')], check=True)

# Different recordings from Penalty Arena: spectator chatter and a longer grandstand cheer.
crowd = root / '.runtime/penalty-resources/crowd-audio'
ambient = crowd / 'Gregor Quendel - Crowd Cheering Sounds - 07 - Soft cheering and chatter.mp3'
subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(ambient),
                '-filter_complex', '[0:a]atrim=start=7:end=13,asetpts=PTS-STARTPTS,asplit[a][b];'
                '[a]atrim=end=5.6,asetpts=PTS-STARTPTS[a1];'
                '[b]atrim=start=5.6,asetpts=PTS-STARTPTS[b1];'
                '[b1][a1]acrossfade=d=0.4,highpass=f=190,lowpass=f=4700,'
                'loudnorm=I=-21:TP=-3:LRA=7[out]', '-map', '[out]', '-map_metadata', '-1',
                '-ac', '1', '-ar', '32000', '-codec:a', 'libmp3lame', '-b:a', '64k',
                str(target / 'grandstand-ambient.mp3')], check=True)
cheer = crowd / 'Gregor Quendel - Crowd Cheering Sounds - 03 - Strong cheering - I.mp3'
subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-ss', '10', '-i', str(cheer),
                '-t', '3.6', '-af', 'highpass=f=160,lowpass=f=6800,afade=t=in:d=0.03,'
                'afade=t=out:st=3.1:d=0.5,loudnorm=I=-18:TP=-2:LRA=8', '-map_metadata', '-1',
                '-ac', '1', '-ar', '32000', '-codec:a', 'libmp3lame', '-b:a', '64k',
                str(target / 'grandstand-cheer.mp3')], check=True)
