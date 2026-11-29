"""Photographic CC0 stadium lighting and PBR turf; no placeholder spectators."""
import bpy
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(Path(__file__).resolve().parent))
from common import camera, cube, gpu, material, tube

scene=bpy.context.scene
for obj in list(scene.objects):
    bpy.data.objects.remove(obj,do_unlink=True)
devices=gpu(scene)
resources=ROOT/'.runtime'/'penalty-resources'
output=ROOT/'.runtime'/'penalty-stage'
output.mkdir(parents=True,exist_ok=True)
world=bpy.data.worlds.new('Poly Haven Stadium 01 CC0')
world.use_nodes=True
environment=world.node_tree.nodes.new('ShaderNodeTexEnvironment')
environment.image=bpy.data.images.load(str(resources/'stadium_01_2k.hdr'),check_existing=True)
background=next(node for node in world.node_tree.nodes if node.type=='BACKGROUND')
world.node_tree.links.new(environment.outputs['Color'],background.inputs['Color'])
background.inputs['Strength'].default_value=.8
scene.world=world
scene.view_settings.view_transform='AgX'
scene.view_settings.exposure=-1

grass=material('ambientCG Grass004 CC0',(.1,.3,.04),.9)
nodes,links=grass.node_tree.nodes,grass.node_tree.links
surface=next(node for node in nodes if node.type=='BSDF_PRINCIPLED')
coordinates=nodes.new('ShaderNodeTexCoord')
mapping=nodes.new('ShaderNodeVectorMath')
mapping.operation='SCALE'
mapping.inputs[3].default_value=1/1.4
links.new(coordinates.outputs['Object'],mapping.inputs[0])
for name,input_name in [('Color','Base Color'),('Roughness','Roughness'),('NormalGL','Normal')]:
    texture=nodes.new('ShaderNodeTexImage')
    texture.image=bpy.data.images.load(str(resources/'Grass004_2K-JPG'/('Grass004_2K-JPG_'+name+'.jpg')),check_existing=True)
    links.new(mapping.outputs['Vector'],texture.inputs['Vector'])
    if name!='Color':
        texture.image.colorspace_settings.name='Non-Color'
    if name=='NormalGL':
        normal=nodes.new('ShaderNodeNormalMap')
        normal.inputs['Strength'].default_value=.65
        links.new(texture.outputs['Color'],normal.inputs['Color'])
        links.new(normal.outputs['Normal'],surface.inputs['Normal'])
    else:
        links.new(texture.outputs['Color'],surface.inputs[input_name])
cube('PBR turf', (0,0,-.025),(60,60,.05),grass)
paint=material('Chalk paint',(.75,.77,.72),.94,.1)
for y in [0,-5.5]:
    cube('Penalty area paint',(0,y,.001),(18,.045,.002),paint)
for x in [-9,9]:
    cube('Penalty area sideline',(x,-2.75,.001),(.045,5.5,.002),paint)
metal=material('Coated goal frame',(.85,.87,.88),.28)
rope=material('Braided goal net',(.67,.70,.69),.85,.1)
for x in [-3.66,3.66]:
    tube('Goal upright',[(x,0,.04),(x,0,2.44),(x,1.65,2.05),(x,2,.03)],.042,metal)
tube('Goal crossbar',[(-3.66,0,2.44),(3.66,0,2.44)],.044,metal)
for index in range(74):
    x=-3.66+index*7.32/73
    tube('Net warp',[(x,0,2.44),(x,1.65,2.05),(x,2,.03)],.005,rope)
for index in range(24):
    z=.03+index*2.02/23
    tube('Net weft',[(-3.66,2-z*.15,z),(3.66,2-z*.15,z)],.005,rope)
for index in range(12):
    t=index/11
    tube('Net roof',[(-3.66,1.65*t,2.44-.39*t),(3.66,1.65*t,2.44-.39*t)],.005,rope)
scene.camera=camera('Penalty pitch camera',(0,-11,1.4),(0,0,-.15),32)
scene.cycles.samples=64
scene.render.filepath=str(output/'stadium-preview.png')
started=time.perf_counter()
bpy.ops.render.render(write_still=True)
elapsed=time.perf_counter()-started
metadata={'device':devices,'engine':'CYCLES','backend':'OPTIX','samples':64,'width':1360,'height':640,
  'renderSeconds':round(elapsed,3),'sources':['Poly Haven Stadium01 CC0','ambientCG Grass004 CC0'],
  'playersIncluded':False}
(output/'render.json').write_text(json.dumps(metadata,indent=2),encoding='utf-8')
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art'/'source'/'penalty-stadium-cc0.blend'))
print('STADIUM_RENDER',json.dumps(metadata),flush=True)
