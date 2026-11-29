"""Independent Penalty Arena presentation and original rhythmic score; no slot assets."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DESTINATION = ROOT / 'public/themes/penalty-arena'
DESTINATION.mkdir(parents=True, exist_ok=True)


def note(ratio=1, duration=100, volume=.04, at=0, end=None, wave='sine', cutoff=1800):
    return {'atMs': at, 'durationMs': duration, 'ratio': ratio, 'endRatio': ratio if end is None else end,
            'volume': volume, 'wave': wave, 'attackMs': 4, 'filterHz': cutoff}


def recipe(*notes):
    return {'notes': list(notes)}


tap = recipe(note(2, 55, .035, end=.7, cutoff=4000))
thump = recipe(note(.7, 120, .08, end=.25, cutoff=900))
goal = recipe(note(1, 160, .07), note(1.5, 220, .07, at=100), note(2, 400, .06, at=220))
base_events = []
for beat in range(16):
    base_events.append({'beat': beat, 'recipe': thump if beat % 4 == 0 else recipe(note(3, 35, .018, end=1.5, cutoff=3800))})
    if beat % 4 == 2:
        base_events.append({'beat': beat + .5, 'recipe': recipe(note(.5 if beat < 8 else .667, 280, .025, wave='triangle', cutoff=600))})
base_events.sort(key=lambda event: event['beat'])
score = {'bpm': 108, 'beats': 16, 'events': base_events}
cue_names = ['enable', 'spin', 'stop', 'line', 'win', 'bigWin', 'megaWin', 'bonusEnter', 'bonusOpen', 'bonusExit', 'pick', 'count', 'countEnd']
sound = {'baseHz': 220, 'masterVolume': .65, 'spinningAmbientVolume': .35, 'maxVoices': 16,
         'countIntervalMs': 100, 'cues': {name: goal if name in ['win', 'bigWin', 'megaWin', 'countEnd'] else tap for name in cue_names},
         'penalties': {'aim': tap, 'kick': thump, 'goal': goal, 'save': recipe(note(.6, 120, .06, end=.25))},
         'music': {'volume': .22, 'maxVoices': 4, 'crossfadeMs': 300, 'base': score, 'bonus': score},
         'loops': {name: {'intervalMs': 1000, 'minIntervalMs': 500, 'steps': [1], 'recipe': thump}
                   for name in ['ambient', 'bonus', 'spin', 'mystery']},
         'stadium': {name: {'src': f'/themes/football-audio/{file}.mp3', 'volume': volume, 'rate': 1}
                     for name, file, volume in [('ambient', 'crowd-ambient', .3), ('cheer', 'crowd-goal', .8),
                     ('kick', 'ball-kick', .95), ('save', 'glove-save', .95), ('net', 'net-impact', .95)]}}
theme = {'version': 2, 'id': 'penalty-arena', 'name': 'Penalty Arena', 'title': 'PENALTY ARENA',
         'subtitle': 'EL PARTIDO SE DEFINE AQUÍ', 'background': '/themes/penalty-arena/background.svg',
         'colors': {'background': '#081a25', 'panel': '#102c3a', 'reel': '#153844', 'accent': '#b9ef50',
                    'secondary': '#85bdd3', 'gold': '#f4d06a', 'text': '#f1f6f4'}, 'sound': sound,
         'penalties': {'title': 'PENALTY ARENA', 'pitch': '#245a3c', 'kit': '#174daf', 'keeperKit': '#f48b39',
                       'net': '#edf6f0', 'flightMs': 740, 'celebrateMs': 1250, 'particles': 24,
                       'ballPhysics': {'curveMeters': .24, 'restitution': .46, 'spinRadiansPerSecond': 24}}}
(DESTINATION / 'theme.json').write_text(json.dumps(theme, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
print('Independent football theme generated:', DESTINATION)
