"""Original starting-stall layers, modeled from general real-world reference, no third-party geometry."""
import bpy,math
from mathutils import Vector
from pathlib import Path
import sys
ROOT=Path.cwd();sys.path.insert(0,str(ROOT/'art/blender'))
from racing_art import apply_racing_light
bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene
back=[];front=[];doors=[]
def mat(name,color,metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=.6 if metal else .85;return m
steel=mat('Galvanized steel',(.65,.66,.52),.45);pad=mat('Forest padded dividers',(.035,.14,.10));rubber=mat('Rubber',(.025,.03,.025));dark=mat('Frame paint',(.08,.19,.14),.3)
def box(name,loc,size,material,group):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.scale=size;o.data.materials.append(material)
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 bevel=o.modifiers.new('Rounded manufactured edges','BEVEL');bevel.width=.04;bevel.segments=2;o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');group.append(o);return o
# Far-side frame and padded partition, behind the horse silhouette.
for y in [-4.2,4.2]:box('Far upright',(-1.2,y,2.5),(.18,.18,5),steel,back)
for z in [.4,4.8]:box('Far horizontal',(-1.2,0,z),(.18,8.7,.18),steel,back)
box('Padded divider',(-1.1,0,1.35),(.2,8,1.7),pad,back)
for y in [-3,-1.5,0,1.5,3]:box('Divider tube',(-1.2,y,3),(.1,.1,2.1),steel,back)
for x in [-1.3,1.3]:box('Overhead side truss',(x,0,5.05),(.14,8.8,.18),dark,back)
for y in [-4.2,0,4.2]:box('Overhead crossmember',(0,y,5.05),(2.8,.14,.18),steel,back)
# Near side: end columns, no bar across the jockey silhouette.
for y in [-4.2,4.2]:box('Near upright',(1.1,y,2.4),(.2,.2,4.8),steel,front)
box('Rear cushion',(1.1,4.15,1.7),(.28,.3,2.3),pad,front)
box('Rear foot',(1.1,3.6,.18),(.45,1.2,.22),steel,front)
for x in [-1.4,1.4]:
 bpy.ops.mesh.primitive_torus_add(major_radius=.29,minor_radius=.1,major_segments=16,minor_segments=8,location=(x,3.7,.38),rotation=(0,math.pi/2,0));o=bpy.context.object;o.data.materials.append(rubber);front.append(o)
# Two spring-opening front leaves pivot about the left/right jambs.
for sign in [-1,1]:
 hinge=bpy.data.objects.new('Door hinge',None);scene.collection.objects.link(hinge);hinge.location=(sign*1.1,-4.25,0)
 group=[]
 for z in [.5,3.9]:box('Door rail',(sign*.55,-4.25,z),(1.05,.12,.13),steel,group)
 for x in [sign*.1,sign*.45,sign*.85,sign*1.05]:box('Door bars',(x,-4.25,2.2),(.09,.1,3.4),steel,group)
 box('Padded door bottom',(sign*.55,-4.25,.7),(1,.2,.9),pad,group)
 for o in group:o.parent=hinge;o.matrix_parent_inverse=hinge.matrix_world.inverted()
 doors.append((hinge,sign,group))
center=Vector((.06699,-.1408,2.3728))
bpy.ops.object.camera_add(location=(12,-.3,12.5));cam=bpy.context.object;cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=9;scene.camera=cam
for pos,power,size in [((4,-6,10),1800,7),((-5,1,8),1400,5)]:
 bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler()
scene.world=bpy.data.worlds.new('Daylight');scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.6,.7,.85,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.35
scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=True
prefs=bpy.context.preferences.addons['cycles'].preferences;prefs.compute_device_type='OPTIX';prefs.get_devices()
for d in prefs.devices:d.use=d.type=='OPTIX'
apply_racing_light(scene,center)
scene.cycles.device='GPU';scene.render.resolution_x=384;scene.render.resolution_y=320;scene.render.resolution_percentage=100;scene.render.film_transparent=True
out=ROOT/'.runtime/racing-source/gates';out.mkdir(parents=True,exist_ok=True)
all_doors=[o for _,_,group in doors for o in group]
def render(name,visible):
 for o in back+front+all_doors:o.hide_render=o not in visible
 scene.render.filepath=str(out/(name+'.png'));bpy.ops.render.render(write_still=True)
render('back',back);render('front',front)
for i in range(8):
 for hinge,sign,_ in doors:hinge.rotation_euler.z=sign*(i/7)*math.pi/2
 render(f'door-{i}',all_doors)
