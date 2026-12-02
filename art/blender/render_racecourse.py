"""Bake the original racecourse with CC0 Grass004 into a mobile-friendly backdrop."""
import bpy, math, random
from mathutils import Vector
from pathlib import Path
ROOT=Path.cwd(); rng=random.Random(96)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene

def mat(name,color,roughness=.7):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF');shader.inputs['Base Color'].default_value=(*color,1);shader.inputs['Roughness'].default_value=roughness
    return m

meshes={}
def cube(name,loc,scale,material):
    key=('cube',material.name)
    if key not in meshes:
        mesh=bpy.data.meshes.new(material.name+' cube')
        mesh.from_pydata([(-.5,-.5,-.5),(.5,-.5,-.5),(.5,.5,-.5),(-.5,.5,-.5),(-.5,-.5,.5),(.5,-.5,.5),(.5,.5,.5),(-.5,.5,.5)],[],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
        mesh.materials.append(material);meshes[key]=mesh
    o=bpy.data.objects.new(name,meshes[key]);scene.collection.objects.link(o);o.location=loc;o.scale=scale;return o

def sphere(loc,scale,material):
    key=('sphere',material.name)
    if key not in meshes:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1)
        template=bpy.context.object;mesh=template.data;mesh.materials.append(material)
        for p in mesh.polygons:p.use_smooth=True
        meshes[key]=mesh;bpy.data.objects.remove(template,do_unlink=True)
    o=bpy.data.objects.new('Spectator or canopy',meshes[key]);scene.collection.objects.link(o);o.location=loc;o.scale=scale;return o

concrete=mat('Limestone',(.46,.48,.42));dark=mat('Steel',(.075,.12,.12),.35);roof=mat('Roof',(.16,.22,.22),.4)
rail=mat('Painted rail',(.8,.83,.74),.4);glass=mat('Tinted glass',(.1,.23,.25),.2)
grass=mat('Grass004 CC0',(.16,.25,.08))
n=grass.node_tree.nodes;l=grass.node_tree.links
tex=n.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(ROOT/'.runtime/penalty-resources/Grass004_2K-JPG/Grass004_2K-JPG_Color.jpg'))
coord=n.new('ShaderNodeNewGeometry');mapping=n.new('ShaderNodeVectorMath');mapping.operation='SCALE';mapping.inputs[3].default_value=.45
l.new(coord.outputs['Position'],mapping.inputs[0]);l.new(mapping.outputs[0],tex.inputs[0]);l.new(tex.outputs['Color'],n.get('Principled BSDF').inputs['Base Color'])
noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=65
bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.3;bump.inputs['Distance'].default_value=.06
l.new(coord.outputs['Position'],noise.inputs[0]);l.new(noise.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs[0],n.get('Principled BSDF').inputs['Normal'])
dirt=mat('Fine sand and hoof impressions',(.22,.16,.09))
n=dirt.node_tree.nodes;l=dirt.node_tree.links;coord=n.new('ShaderNodeNewGeometry');noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=95;noise.inputs['Detail'].default_value=4
l.new(coord.outputs['Position'],noise.inputs[0]);ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].color=(.105,.075,.04,1);ramp.color_ramp.elements[1].color=(.33,.26,.15,1)
l.new(noise.outputs['Fac'],ramp.inputs[0]);l.new(ramp.outputs[0],n.get('Principled BSDF').inputs['Base Color'])
bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.45;bump.inputs['Distance'].default_value=.035;l.new(noise.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs[0],n.get('Principled BSDF').inputs['Normal'])
cube('Turf',(0,5,-.18),(160,150,.3),grass)
cube('Race surface',(0,-10,.002),(150,34,.025),dirt)
# Long far-side rail; the foreground rail is drawn above the actors in Pixi.
for x in range(-42,45,3):cube('Rail post',(x,7.7,.55),(.1,.1,1.1),rail)
cube('Far rail',(0,7.7,1.05),(100,.12,.15),rail)
# Terraced grandstand, roof trusses, glass hospitality and colored seats.
seat_materials=[mat('Seat '+str(i),c) for i,c in enumerate([(.08,.2,.18),(.34,.38,.3),(.5,.48,.36)])]
crowd_materials=[mat('Spectator '+str(i),c) for i,c in enumerate([(.65,.62,.51),(.08,.12,.16),(.36,.2,.14),(.18,.29,.36),(.54,.39,.28)])]
for row in range(10):
    y=12+row*1.05;z=.25+row*.5
    cube('Terrace',(0,y,z/2),(52,1.1,z),concrete)
    for col in range(70):
        x=(col-35)*.74
        if col%18 in [0,1]:continue
        cube('Seat',(x,y,z+.18),(.55,.48,.2),rng.choice(seat_materials))
        if rng.random()<.72:
            m=rng.choice(crowd_materials)
            sphere((x,y,z+.65),(.14,.14,.25),m)
            sphere((x,y,z+.95),(.105,.1,.13),m)
cube('Hospitality',(0,23.8,3.6),(52,3.8,7.2),glass)
for x in range(-25,26,5):cube('Support',(x,20.8,4.1),(.16,.2,8.2),dark)
cube('Canopy',(0,21,8.4),(56,8,.22),roof)
cube('Roof fascia',(0,17,8.05),(56,.2,.65),rail)
for x in range(-25,26,5):
    beam=cube('Roof beam',(x,17,7.8),(.16,13,.22),dark);beam.rotation_euler.x=.035
# Vegetation at both sides and behind the stand creates scale and depth.
leaves=[mat('Foliage '+str(i),c) for i,c in enumerate([(.08,.16,.07),(.14,.23,.1),(.2,.27,.13)])]
for i in range(85):
    x=rng.uniform(-80,80);y=rng.uniform(32,50)
    sphere((x,y,rng.uniform(4,6)),(rng.uniform(2,4),rng.uniform(2,4),rng.uniform(3,5)),rng.choice(leaves))
# Soft daylight matches the horse renders, with a directional sun for contact depth.
scene.world=bpy.data.worlds.new('Outdoor daylight');scene.world.use_nodes=True
nodes=scene.world.node_tree.nodes;sky=nodes.new('ShaderNodeTexSky');sky.sky_type='MULTIPLE_SCATTERING';sky.sun_elevation=math.radians(35);sky.sun_rotation=math.radians(140)
scene.world.node_tree.links.new(sky.outputs[0],nodes['Background'].inputs[0]);nodes['Background'].inputs[1].default_value=.25
bpy.ops.object.light_add(type='SUN',location=(-20,-20,35));sun=bpy.context.object;sun.data.energy=2;sun.data.angle=.16;sun.rotation_euler=(.5,-.4,-.5)
bpy.ops.object.camera_add(location=(0,-34,28));cam=bpy.context.object;cam.rotation_euler=(Vector((0,-2,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=60;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=True
prefs=bpy.context.preferences.addons['cycles'].preferences;prefs.compute_device_type='OPTIX';prefs.get_devices()
for d in prefs.devices:d.use=d.type=='OPTIX'
scene.cycles.device='GPU';scene.render.resolution_x=1600;scene.render.resolution_y=992;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX';scene.view_settings.exposure=-1.2;scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(ROOT/'.runtime/racing-source/racecourse.png');bpy.ops.render.render(write_still=True)
