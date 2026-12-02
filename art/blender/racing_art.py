"""Shared art direction for every Royal Raceway 3D bake."""
import bpy
from mathutils import Vector

def apply_racing_light(scene, target):
    for obj in list(bpy.data.objects):
        if obj.type=='LIGHT': bpy.data.objects.remove(obj,do_unlink=True)
    for position,power,size,color in [((4,6,10),1700,6,(1,.84,.63)),((-5,-3,8),650,7,(.72,.84,.81))]:
        bpy.ops.object.light_add(type='AREA',location=position)
        light=bpy.context.object;light.data.energy=power;light.data.shape='DISK';light.data.size=size;light.data.color=color
        light.rotation_euler=(Vector(target)-light.location).to_track_quat('-Z','Y').to_euler()
    world=bpy.data.worlds.new('Royal Raceway warm outdoor fill');world.use_nodes=True
    world.node_tree.nodes['Background'].inputs[0].default_value=(.54,.62,.57,1)
    world.node_tree.nodes['Background'].inputs[1].default_value=.32;scene.world=world
    scene.view_settings.view_transform='AgX';scene.view_settings.exposure=0

def soften_materials(horse):
    for slot in horse.material_slots:
        if not slot.material or not slot.material.use_nodes:continue
        for shader in slot.material.node_tree.nodes:
            if shader.type=='BSDF_PRINCIPLED':
                shader.inputs['Roughness'].default_value=.88
                shader.inputs['Specular IOR Level'].default_value=.22
                shader.inputs['Sheen Weight'].default_value=.12
