"""Bake Quaternius CC0 gallop to transparent sprites; run from repository root."""
import bpy, bmesh, math, pathlib, json
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
ROOT = pathlib.Path.cwd()
import sys
sys.path.insert(0,str(ROOT/'art/blender'))
from racing_art import apply_racing_light, soften_materials
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT / '.runtime/racing-source/Horse.glb'))
scene = bpy.context.scene
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for o in bpy.data.objects:
    if o.type == 'MESH' and o.name != 'Horse': o.hide_render = True
arm.animation_data.action = bpy.data.actions['AnimalArmature|Gallop']
for track in arm.animation_data.nla_tracks: track.mute = True
scene.frame_set(0)
bpy.context.view_layer.update()
horse = bpy.data.objects['Horse']
bm=bmesh.new();bm.from_mesh(horse.data);bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.0001);bm.to_mesh(horse.data);bm.free()
for polygon in horse.data.polygons: polygon.use_smooth=True
subdivision=horse.modifiers.new('Soft anatomy', 'SUBSURF');subdivision.levels=1;subdivision.render_levels=1
coords = [horse.matrix_world @ Vector(c) for c in horse.bound_box]
print('WORLD BOUNDS', [tuple(c) for c in coords])
center = sum(coords, Vector()) / 8 + Vector((0,0,.35))
# Original low-poly jockey and saddle; the imported horse remains CC0.
rider_objects=[]
def material(name,color):
    mat=bpy.data.materials.new(name);mat.diffuse_color=(*color,1);mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF');shader.inputs['Base Color'].default_value=(*color,1);shader.inputs['Roughness'].default_value=.85
    shader.inputs['Specular IOR Level'].default_value=.22
    return mat
silks=material('Royal blue racing silks',(.035,.19,.28))
boots=material('Leather boots',(.035,.045,.042))
skin=material('Jockey skin',(.56,.29,.16))
def ball(name,location,scale,mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=6,location=location)
    obj=bpy.context.object;obj.name=name;obj.scale=scale;obj.data.materials.append(mat);rider_objects.append((obj,Vector(location)));return obj
def limb(name,a,b,radius,mat):
    a,b=Vector(a),Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=radius,depth=(b-a).length,location=(a+b)/2)
    obj=bpy.context.object;obj.name=name;obj.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();obj.data.materials.append(mat);rider_objects.append((obj,(a+b)/2))
ball('Saddle', (0,.35,3.08),(.7,.8,.18),boots)
ball('Rider hips',(0,.4,3.62),(.28,.35,.25),silks)
limb('Rider torso',(0,.4,3.65),(0,-.35,4.05),.28,silks)
ball('Rider face',(0,-.65,4.32),(.22,.22,.24),skin)
ball('Racing helmet',(0,-.61,4.49),(.28,.3,.18),silks)
for side in [-1,1]:
    limb('Thigh',(side*.24,.4,3.6),(side*.55,-.2,3.05),.13,silks)
    limb('Boot',(side*.55,-.2,3.05),(side*.58,.45,2.8),.11,boots)
    limb('Sleeve',(side*.21,-.3,4.03),(side*.45,-.7,3.65),.11,silks)
    limb('Forearm',(side*.45,-.7,3.65),(side*.35,-1.23,3.7),.08,skin)
body_origin=(arm.matrix_world @ arm.pose.bones['Body'].matrix).translation.copy()
# Horse points toward -Y; side camera makes that direction screen-right.
bpy.ops.object.camera_add(location=(12, -.3, 12.5))
cam = bpy.context.object
cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 9.0; scene.camera = cam
for position, power, size in [((4,-6,10),1800,7),((-5,1,8),1400,5)]:
    bpy.ops.object.light_add(type='AREA', location=position)
    light=bpy.context.object; light.data.energy=power; light.data.shape='DISK'; light.data.size=size
    light.rotation_euler=(center-light.location).to_track_quat('-Z','Y').to_euler()
scene.world=bpy.data.worlds.new('Race daylight'); scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(0.6,0.7,0.85,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=0.35
scene.render.engine='CYCLES'; scene.cycles.samples=48; scene.cycles.use_denoising=True
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='OPTIX'; prefs.get_devices()
for device in prefs.devices:
    device.use = device.type == 'OPTIX'
    print('RENDER DEVICE',device.name,device.type,device.use)
scene.cycles.device='GPU'
scene.render.resolution_x=384; scene.render.resolution_y=320; scene.render.resolution_percentage=100
scene.render.film_transparent=True; scene.render.image_settings.file_format='PNG'
soften_materials(horse)
apply_racing_light(scene,center)
out=ROOT / '.runtime/racing-source/frames'; out.mkdir(parents=True,exist_ok=True)
# A shadow catcher and camera-projected ground origin share the same sprite pivot.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,0))
plane=bpy.context.object;plane.is_shadow_catcher=True
scene.view_layers[0].cycles.use_pass_shadow_catcher=False
base_matrix=arm.matrix_world.copy()
def place_on_track():
    arm.matrix_world=base_matrix.copy()
    bpy.context.view_layer.update()
    evaluated=horse.evaluated_get(bpy.context.evaluated_depsgraph_get())
    min_z=min((evaluated.matrix_world @ v.co).z for v in evaluated.data.vertices)
    # Preserve a small suspension phase while removing export root-height drift.
    matrix=arm.matrix_world.copy();matrix.translation.z += min(.09,max(0,min_z)) - min_z;arm.matrix_world=matrix
    bpy.context.view_layer.update()
    evaluated=horse.evaluated_get(bpy.context.evaluated_depsgraph_get())
    print('GROUND Z',min((evaluated.matrix_world @ v.co).z for v in evaluated.data.vertices),flush=True)
    offset=(arm.matrix_world @ arm.pose.bones['Body'].matrix).translation-body_origin
    for obj,base in rider_objects: obj.location=base+offset
bpy.context.view_layer.update()
origin=world_to_camera_view(scene,cam,Vector((0,0,0)))
(ROOT / '.runtime/racing-source/ground-pivot.json').write_text(json.dumps({'x':1-origin.x,'y':1-origin.y}))

def render_runner(folder, variants=False):
    folder.mkdir(parents=True,exist_ok=True)
    arm.animation_data.action=None
    for bone in arm.pose.bones: bone.matrix_basis.identity()
    arm.animation_data.action=bpy.data.actions['AnimalArmature|Gallop']
    for i in range(24):
        frame=i*14/24
        scene.frame_set(int(frame),subframe=frame-int(frame))
        bpy.context.view_layer.update();place_on_track()
        scene.render.filepath=str(folder / f'horse-{i:02}.png')
        bpy.ops.render.render(write_still=True)
    arm.animation_data.action=None
    for bone in arm.pose.bones: bone.matrix_basis.identity()
    arm.animation_data.action=bpy.data.actions['AnimalArmature|Idle']
    scene.frame_set(0);bpy.context.view_layer.update();place_on_track()
    scene.render.filepath=str(folder / 'idle.png');bpy.ops.render.render(write_still=True)
    if variants:
        scene.render.resolution_x=480;scene.render.resolution_y=400
        scene.cycles.samples=48
        scene.render.filepath=str(folder / 'portrait.png');bpy.ops.render.render(write_still=True)
        scene.render.resolution_x=240;scene.render.resolution_y=200;scene.cycles.samples=24


if '--variants' in sys.argv:
    from racing_appearances import apply_appearance
    manifest=json.loads((ROOT/'public/themes/raceway/theme.json').read_text(encoding='utf8'))
    scene.render.resolution_x=240;scene.render.resolution_y=200;scene.cycles.samples=24
    for runner in manifest['runners']:
        print('BAKING RUNNER',runner['id'],runner['coat'],runner['color'],flush=True)
        apply_appearance(horse,silks,runner)
        render_runner(ROOT/f'.runtime/racing-source/variants/{runner["id"]}',True)
else:
    render_runner(out)
