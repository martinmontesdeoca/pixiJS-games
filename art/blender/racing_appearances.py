"""Apply manifest-owned coat/silk colours to the original CC0 horse and jockey."""
import bpy


def linear_rgb(value):
    channels = [int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in channels)


def base_color(material, color):
    shader = material.node_tree.nodes.get('Principled BSDF')
    material.diffuse_color = (*color, 1)
    shader.inputs['Base Color'].default_value = (*color, 1)


def apply_appearance(horse, silks, runner):
    coat = linear_rgb(runner['coatColor'])
    mane = linear_rgb(runner['maneColor'])
    base_color(silks, linear_rgb(runner['color']))
    for slot in horse.material_slots:
        mat = slot.material
        shader = mat.node_tree.nodes.get('Principled BSDF')
        # Remove the previous coat pattern before applying another identity.
        for link in list(shader.inputs['Base Color'].links):
            mat.node_tree.links.remove(link)
        if mat.name == 'Main': base_color(mat, coat)
        elif mat.name == 'Main_Dark': base_color(mat, tuple(c * .65 for c in coat))
        elif mat.name == 'Main_Light': base_color(mat, tuple(c * .8 + .08 for c in coat))
        elif mat.name == 'Hair': base_color(mat, mane)
        elif mat.name == 'Muzzle': base_color(mat, tuple(c * .35 for c in coat))
        if runner['coat'] == 'pinto' and mat.name in ('Main', 'Main_Dark', 'Main_Light'):
            # Baked in object coordinates: markings follow the mesh in every pose.
            nodes = mat.node_tree.nodes
            coords = nodes.get('Coat coordinates') or nodes.new('ShaderNodeTexCoord')
            coords.name = 'Coat coordinates'
            noise = nodes.get('Coat patches') or nodes.new('ShaderNodeTexNoise')
            noise.name = 'Coat patches'; noise.inputs['Scale'].default_value = 3.8
            noise.inputs['Detail'].default_value = 0
            ramp = nodes.get('Coat palette') or nodes.new('ShaderNodeValToRGB')
            ramp.name = 'Coat palette'; ramp.color_ramp.interpolation = 'CONSTANT'
            ramp.color_ramp.elements[0].position = .46
            ramp.color_ramp.elements[0].color = (*coat, 1)
            ramp.color_ramp.elements[1].position = .50
            ramp.color_ramp.elements[1].color = (*linear_rgb('#e5dfcf'), 1)
            mat.node_tree.links.new(coords.outputs['Generated'], noise.inputs['Vector'])
            mat.node_tree.links.new(noise.outputs['Fac'], ramp.inputs[0])
            mat.node_tree.links.new(ramp.outputs['Color'], shader.inputs['Base Color'])
