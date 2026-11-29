"""Bake original art with Cycles/RTX 5080, keeping raw frames out of the web bundle."""
import bpy
import json
import sys
import time
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(Path(__file__).resolve().parent))
from common import gpu, camera, material, ellipsoid
from stadium import build_stadium
from athlete import Athlete

OUTPUT = ROOT/'.runtime'/'penalty-bake'
OUTPUT.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene
for obj in list(scene.objects):
    bpy.data.objects.remove(obj,do_unlink=True)
devices=gpu(scene)
net_objects=build_stadium()
print('BUILT_STADIUM',len(scene.objects),flush=True)
field_camera=camera('Stadium camera',(0,-11,1.4),(0,0,-.15),32)
scene.camera=field_camera
keeper=Athlete('Keeper')
striker=Athlete('Striker',foreground=True)
print('BUILT_ATHLETES',flush=True)
striker_camera=camera('First person strike camera',(0,-6,0),(0,0,0),ortho=5)
athletes=keeper.objects+striker.objects
hidden_defaults={obj:obj.hide_render for obj in athletes}
field_objects=[obj for obj in scene.objects if obj.type=='MESH' or obj.type=='CURVE']
field_objects=[obj for obj in field_objects if obj not in athletes]
lights=[obj for obj in scene.objects if obj.type=='LIGHT']
preview='--preview' in sys.argv

def hide(objects,hidden):
    for obj in objects:
        obj.hide_render=hidden or hidden_defaults.get(obj,False)

def render(name,transparent=False,scale=100):
    scene.render.film_transparent=transparent
    scene.render.resolution_percentage=scale
    scene.render.filepath=str(OUTPUT/(name+'.png'))
    bpy.ops.render.render(write_still=True)
    print('BAKED_FRAME',name,flush=True)

def pixel(point):
    p=world_to_camera_view(scene,field_camera,Vector(point))
    return {'x':round(p.x*1360,3),'y':round((1-p.y)*640,3)}

hide(striker.objects,True)
keeper.pose('idle',0,1)
if preview:
    scene.cycles.samples=16
    render('preview-stadium')
    hide(field_objects,True)
    hide(keeper.objects,True)
    hide(striker.objects,False)
    striker.pose('kick',.34,1)
    scene.camera=striker_camera
    render('preview-strike',True)
else:
    hide(athletes,True)
    hide(net_objects,True)
    scene.cycles.samples=96
    render('stadium')
    hide(field_objects,True)
    hide(net_objects,False)
    scene.cycles.samples=24
    render('net',True)
    hide(net_objects,True)
    hide(keeper.objects,False)
    clips={}
    frame=1
    for kind,count in [('idle',12),('left-high',24),('left-low',24),('center-high',18),('center-low',18)]:
        names=[]
        for index in range(count):
            keeper.pose(kind,index/(count-1),frame)
            scene.frame_set(frame)
            name='keeper-'+kind+'-'+str(index)
            render(name,True)
            names.append(name)
            frame+=1
        clips['keeper-'+kind]={'frames':names,'fps':15 if kind=='idle' else 30,'loop':kind=='idle'}
    hide(keeper.objects,True)
    hide(striker.objects,False)
    scene.camera=striker_camera
    for index in range(25):
        striker.pose('kick',index/24,frame)
        scene.frame_set(frame)
        render('striker-kick-'+str(index),True)
        frame+=1
    clips['striker-kick']={'frames':['striker-kick-'+str(i) for i in range(25)],'fps':30,'loop':False,'contactFrame':8}
    hide(athletes,True)
    # A shaded original ball rendered once, rotated during flight by Pixi.
    white=material('Ball synthetic panels',(.8,.84,.85),.4,.12)
    black=material('Ball carbon panels',(.012,.017,.022),.47,.1)
    ball=ellipsoid('Original football',(0,0,0),(.36,.36,.36),white)
    for normal in [(0,-1,0),(.8,-.5,.3),(-.7,-.6,.25),(.2,-.6,-.8)]:
        position=Vector(normal).normalized()*.352
        patch=ellipsoid('Ball dark panel',position,(.11,.11,.018),black)
        patch.rotation_euler=position.to_track_quat('Z','Y').to_euler()
    scene.camera=camera('Ball asset camera',(0,-3,.6),(0,0,0),55)
    scene.render.resolution_x=192
    scene.render.resolution_y=192
    render('ball',True)
    hide(athletes,True)
    hide(field_objects,False)
    hide(net_objects,False)
    hide(keeper.objects,False)
    keeper.pose('idle',0,frame)
    scene.camera=field_camera
    scene.render.film_transparent=False
    scene.render.resolution_x=1360
    scene.render.resolution_y=640
    scene.frame_end=frame
    source=ROOT/'art'/'source'
    source.mkdir(exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(source/'penalty-studio.blend'))
    metadata={'version':1,'device':devices,'backend':'OPTIX','engine':'CYCLES','blender':bpy.app.version_string,
      'width':1360,'height':640,'goal':{'topLeft':pixel((-3.66,0,2.44)),'bottomRight':pixel((3.66,0,0))},
      'ballOrigin':{'x':775,'y':520},'keeperFeet':pixel((0,-.35,0)),'clips':clips}
    (OUTPUT/'bake.json').write_text(json.dumps(metadata,indent=2),encoding='utf-8')
    print('BAKE_COMPLETE',json.dumps({'device':devices,'frames':frame}),flush=True)
