"""CC0 photographic stadium and PBR grass, shared by all animation renders."""
import bpy
from pathlib import Path
from common import camera, cube, material, tube
from football_turf import create_turf, add_turf_blades

RESOURCES = Path(__file__).resolve().parents[2] / '.runtime/penalty-resources'


def build_stage(scene):
    world = bpy.data.worlds.new('Orlando Stadium Poly Haven CC0'); world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    environment = nodes.new('ShaderNodeTexEnvironment')
    environment.image = bpy.data.images.load(str(RESOURCES / 'orlando_stadium_4k.hdr'))
    environment.image.scale(2048, 1024)
    coordinates = nodes.new('ShaderNodeTexCoord')
    direction = nodes.new('ShaderNodeVectorMath'); direction.operation = 'SCALE'
    direction.inputs[3].default_value = -1
    links.new(coordinates.outputs['Normal'], direction.inputs[0])
    rotation = nodes.new('ShaderNodeVectorRotate'); rotation.rotation_type = 'AXIS_ANGLE'
    rotation.inputs['Axis'].default_value = (0, 0, 1); rotation.inputs['Angle'].default_value = 1.5707963268
    links.new(direction.outputs[0], rotation.inputs['Vector'])
    links.new(rotation.outputs[0], environment.inputs['Vector'])
    background = next(node for node in nodes if node.type == 'BACKGROUND')
    links.new(environment.outputs['Color'], background.inputs['Color'])
    background.inputs['Strength'].default_value = .55
    scene.world = world
    scene.view_settings.view_transform = 'Standard'; scene.view_settings.exposure = .1
    grass = create_turf(RESOURCES)
    ground = cube('PBR football pitch', (0, -8, -.025), (80, 100, .05), grass)
    add_turf_blades(grass)
    paint = material('Pitch white chalk', (.7, .73, .69), .95)
    for y in [0, -5.5]:
        cube('Six yard line', (0, y, .002), (18.32, .055, .004), paint)
    for x in [-9.16, 9.16]:
        cube('Six yard side', (x, -2.75, .002), (.055, 5.5, .004), paint)
    metal = material('White powder coated goal', (.8, .83, .86), .3)
    for x in [-3.66, 3.66]:
        tube('Goal upright', [(x, 0, .03), (x, 0, 2.44)], .055, metal)
    tube('Goal crossbar', [(-3.66, 0, 2.44), (3.66, 0, 2.44)], .055, metal)
    rope = material('Goal net cord', (.64, .68, .7), .8)
    net = []
    for index in range(66):
        x = -3.66 + index * 7.32 / 65
        net.append(tube('Net vertical', [(x, 0, 2.44), (x, 1.6, 2.05), (x, 2, .02)], .004, rope))
    for index in range(23):
        z = .02 + index * 2.03 / 22
        net.append(tube('Net horizontal', [(-3.66, 2 - z * .2, z), (3.66, 2 - z * .2, z)], .004, rope))
    for index in range(12):
        t = index / 11
        net.append(tube('Net roof', [(-3.66, 1.6 * t, 2.44 - .39 * t), (3.66, 1.6 * t, 2.44 - .39 * t)], .004, rope))
    scene.camera = camera('Football game camera', (0, -16, 1.7), (0, -2.5, 0), 30)
    return ground, net
