"""Pack Cycles sprites and projected ground pivot, then export the baked course."""
import json
from pathlib import Path
from PIL import Image, ImageOps, ImageEnhance, ImageChops, ImageFilter
from racing_sprite_pack import contact_frame
root=Path.cwd();target=root/'public/themes/raceway'
atlas=Image.new('RGBA',(384*6,320*5))
for i in range(24):
    frame=contact_frame(root/f'.runtime/racing-source/frames/horse-{i:02}.png')
    atlas.paste(frame,((i%6)*384,(i//6)*320))
idle=contact_frame(root/'.runtime/racing-source/frames/idle.png')
atlas.paste(idle,(0,320*4));atlas.save(target/'horses.webp',quality=90,method=6)
pivot=json.loads((root/'.runtime/racing-source/ground-pivot.json').read_text())
manifest=json.loads((target/'theme.json').read_text(encoding='utf8'))
# This legacy pack must not overwrite the current six-identity manifest.
if 'totalFrames' not in manifest['atlas']:
    manifest.setdefault('ground','/themes/raceway/ground.webp')
    manifest['atlas'].update(frameWidth=384,frameHeight=320,pivotX=pivot['x'],pivotY=pivot['y'],logicalWidth=192,logicalHeight=160)
    (target/'theme.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
course=Image.open(root/'.runtime/racing-source/racecourse.png').convert('RGB').resize((1000,620),Image.Resampling.LANCZOS)
# Small-scale surface detail from the licensed turf source supplies organic grain
# without allocating shaders or generating any noise while the game runs.
source=Image.open(root/'.runtime/penalty-resources/Grass004_2K-JPG/Grass004_2K-JPG_Color.jpg').convert('L').resize((1000,620))
source=ImageEnhance.Contrast(source).enhance(1.8)
texture=ImageOps.colorize(source,(70,50,28),(216,187,140))
track=Image.blend(course.crop((0,210,1000,580)),texture.crop((0,210,1000,580)),.28)
course.paste(track,(0,210))
course.save(target/'background.webp',quality=92,method=6)
course.crop((0,210,1000,580)).save(target/'ground.webp',quality=92,method=6)
cover=course.copy();horse=ImageOps.mirror(Image.open(root/'.runtime/racing-source/frames/horse-04.png')).resize((576,480))
cover.paste(horse,(225,85),horse);cover.resize((720,446)).save(target/'cover.webp',quality=90,method=6)
