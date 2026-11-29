import bpy
import json
from pathlib import Path

root=Path(__file__).resolve().parents[2]
source=next((root/'.runtime'/'human-base-meshes-v1.4.1').rglob('*.blend'))
with bpy.data.libraries.load(str(source),link=False) as (data,loaded):
    print('LIBRARY_OBJECTS',json.dumps(list(data.objects)),flush=True)
    loaded.objects=[name for name in data.objects if 'body_male_realistic' in name.lower()]
for obj in loaded.objects:
    if obj:
        bpy.context.scene.collection.objects.link(obj)
        print('HUMAN',json.dumps({'name':obj.name,'type':obj.type,'location':list(obj.location),
          'dimensions':list(obj.dimensions),'vertices':len(obj.data.vertices) if obj.type=='MESH' else 0,
          'groups':[group.name for group in obj.vertex_groups] if obj.type=='MESH' else [],
          'modifiers':[(modifier.name,modifier.type) for modifier in obj.modifiers],
          'bounds':[[min(vertex.co[i] for vertex in obj.data.vertices),max(vertex.co[i] for vertex in obj.data.vertices)] for i in range(3)] if obj.type=='MESH' else []}),flush=True)
