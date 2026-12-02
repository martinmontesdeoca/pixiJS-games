"""Pack the original rendered stall layers and eight door poses (Pillow)."""
from pathlib import Path
from PIL import Image, ImageOps
import json
root=Path.cwd();source=root/'.runtime/racing-source/gates';target=root/'public/themes/raceway'
for part in ['back','front']:
 ImageOps.mirror(Image.open(source/(part+'.png'))).save(target/('gate-'+part+'.webp'),quality=92,method=6)
atlas=Image.new('RGBA',(384*4,320*2))
for i in range(8):atlas.paste(ImageOps.mirror(Image.open(source/f'door-{i}.png')),((i%4)*384,(i//4)*320))
atlas.save(target/'gate-doors.webp',quality=92,method=6)
p=target/'theme.json';data=json.loads(p.read_text(encoding='utf8'));data['gates']={part:'/themes/raceway/gate-'+part+'.webp' for part in ['back','front','doors']}
p.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
