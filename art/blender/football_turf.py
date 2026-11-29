"""PBR turf, mowing direction and fine blades baked offline, never shipped as 3D."""
import math
import random
import bpy
from common import material, mesh


def create_turf(resources):
    grass = material('Maintained stadium turf · ambientCG Grass004 CC0', (.04, .2, .02), .95)
    nodes, links = grass.node_tree.nodes, grass.node_tree.links
    shader = next(node for node in nodes if node.type == 'BSDF_PRINCIPLED')
    coordinates = nodes.new('ShaderNodeTexCoord')
    mapping = nodes.new('ShaderNodeVectorMath'); mapping.operation = 'SCALE'
    mapping.inputs[3].default_value = 1 / 1.4
    links.new(coordinates.outputs['Object'], mapping.inputs[0])
    textures = {}
    for name in ['Color', 'Roughness', 'NormalGL']:
        texture = nodes.new('ShaderNodeTexImage')
        texture.image = bpy.data.images.load(str(resources / 'Grass004_2K-JPG' / f'Grass004_2K-JPG_{name}.jpg'), check_existing=True)
        if name != 'Color':
            texture.image.colorspace_settings.name = 'Non-Color'
        links.new(mapping.outputs[0], texture.inputs['Vector']); textures[name] = texture
    # Preserve photographed blade detail with a healthy stadium-green palette.
    luminance = nodes.new('ShaderNodeRGBToBW')
    links.new(textures['Color'].outputs['Color'], luminance.inputs[0])
    palette = nodes.new('ShaderNodeValToRGB')
    palette.color_ramp.elements[0].position = .025
    palette.color_ramp.elements[0].color = (.012, .047, .009, 1)
    palette.color_ramp.elements[1].position = .55
    palette.color_ramp.elements[1].color = (.13, .31, .047, 1)
    links.new(luminance.outputs[0], palette.inputs[0])
    position = nodes.new('ShaderNodeNewGeometry')
    split = nodes.new('ShaderNodeSeparateXYZ'); links.new(position.outputs['Position'], split.inputs[0])
    frequency = nodes.new('ShaderNodeMath'); frequency.operation = 'MULTIPLY'
    frequency.inputs[1].default_value = math.pi / 2.4
    links.new(split.outputs['Y'], frequency.inputs[0])
    wave = nodes.new('ShaderNodeMath'); wave.operation = 'SINE'; links.new(frequency.outputs[0], wave.inputs[0])
    stripes = nodes.new('ShaderNodeValToRGB')
    stripes.color_ramp.elements[0].position = .15
    stripes.color_ramp.elements[0].color = (.71, .83, .69, 1)
    stripes.color_ramp.elements[1].position = .3
    stripes.color_ramp.elements[1].color = (1, 1, 1, 1)
    links.new(wave.outputs[0], stripes.inputs[0])
    cut = nodes.new('ShaderNodeMixRGB'); cut.blend_type = 'MULTIPLY'; cut.inputs[0].default_value = 1
    links.new(palette.outputs[0], cut.inputs[1]); links.new(stripes.outputs[0], cut.inputs[2])
    variation = nodes.new('ShaderNodeTexNoise'); variation.inputs['Scale'].default_value = .8
    variation.inputs['Detail'].default_value = 3
    links.new(position.outputs['Position'], variation.inputs['Vector'])
    patches = nodes.new('ShaderNodeValToRGB')
    patches.color_ramp.elements[0].color = (.79, .86, .73, 1)
    patches.color_ramp.elements[1].color = (1, 1, .96, 1)
    links.new(variation.outputs['Fac'], patches.inputs[0])
    finish = nodes.new('ShaderNodeMixRGB'); finish.blend_type = 'MULTIPLY'; finish.inputs[0].default_value = 1
    links.new(cut.outputs[0], finish.inputs[1]); links.new(patches.outputs[0], finish.inputs[2])
    links.new(finish.outputs[0], shader.inputs['Base Color'])
    links.new(textures['Roughness'].outputs['Color'], shader.inputs['Roughness'])
    normal = nodes.new('ShaderNodeNormalMap'); normal.inputs['Strength'].default_value = .7
    links.new(textures['NormalGL'].outputs['Color'], normal.inputs['Color'])
    micro = nodes.new('ShaderNodeTexNoise'); micro.inputs['Scale'].default_value = 230
    links.new(position.outputs['Position'], micro.inputs['Vector'])
    bump = nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .2
    bump.inputs['Distance'].default_value = .005
    links.new(micro.outputs['Fac'], bump.inputs['Height']); links.new(normal.outputs[0], bump.inputs['Normal'])
    links.new(bump.outputs[0], shader.inputs['Normal'])
    return grass


def add_turf_blades(grass):
    # One deterministic offline mesh. Its shadows/silhouette become background pixels.
    random_source = random.Random(5080)
    vertices, faces = [], []
    for _ in range(85000):
        x, y = random_source.uniform(-13, 13), random_source.uniform(-16, 3)
        height = random_source.uniform(.009, .027)
        angle = random_source.uniform(0, math.tau)
        half_width = random_source.uniform(.001, .003)
        dx, dy = math.cos(angle) * half_width, math.sin(angle) * half_width
        index = len(vertices)
        vertices.extend([(x - dx, y - dy, .0003), (x + dx, y + dy, .0003),
                         (x + dy * 2, y - dx * 2, height)])
        faces.append((index, index + 1, index + 2))
    return mesh('Offline fine turf blades', vertices, faces, grass)
