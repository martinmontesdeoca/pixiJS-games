"""An unbranded stadium and goal; no assets from the reference game are used."""
import math
import random
import bpy
from common import material, cube, ellipsoid, tube, light


def build_stadium():
    random.seed(4816)
    grass = material('Natural grass microstructure', (.055, .23, .022), .92, .5)
    nodes = grass.node_tree.nodes
    shader = next(node for node in nodes if node.type == 'BSDF_PRINCIPLED')
    texture = nodes.new('ShaderNodeTexNoise')
    texture.inputs['Scale'].default_value = 75
    coordinates=nodes.new('ShaderNodeTexCoord')
    grass.node_tree.links.new(coordinates.outputs['Object'],texture.inputs['Vector'])
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (.025, .085, .008, 1)
    ramp.color_ramp.elements[1].color = (.16, .34, .025, 1)
    grass.node_tree.links.new(texture.outputs['Fac'], ramp.inputs['Fac'])
    grass.node_tree.links.new(ramp.outputs['Color'], shader.inputs['Base Color'])
    cube('Pitch', (0, 2, -.07), (70, 70, .12), grass)
    vertices,faces=[],[]
    for index in range(16000):
        x,y=random.uniform(-11,11),random.uniform(-10,4)
        size=random.uniform(.018,.055)
        start=len(vertices)
        vertices.extend([(x-.006,y,.001),(x+.006,y,.001),(x+random.uniform(-.01,.01),y+.008,size)])
        faces.append((start,start+1,start+2))
    from common import mesh
    mesh('Fine grass blades',vertices,faces,grass)
    white = material('Pitch chalk', (.82, .85, .75), .9)
    metal = material('Goal powder coating', (.88, .91, .91), .26)
    net = material('Braided white net', (.7, .77, .76), .7)
    dark = material('Structural steel', (.034, .052, .074), .4)
    concrete = material('Terrace concrete', (.22, .25, .27), .9, .1)
    seats = [material('Seat '+str(i), color) for i, color in enumerate([(.045,.15,.23),(.12,.24,.27),(.15,.13,.18)])]
    crowd = [material('Crowd '+str(i), color) for i, color in enumerate([(.7,.73,.67),(.1,.3,.4),(.62,.18,.14),(.1,.13,.18),(.65,.45,.18)])]
    for y in [-1, -5.5]:
        cube('Field line', (0, y, .004), (18, .035, .006), white)
    for x in [-9, 9]:
        cube('Area sideline', (x, -2.75, .005), (.035, 5.5, .008), white)
    # An irregular chalk spot adds a photographic foreground cue.
    ellipsoid('Penalty spot', (.15, -7.4, .002), (.1, .065, .002), white)
    for x in [-3.66, 3.66]:
        tube('Goal upright', [(x, 0, .04),(x, 0, 2.44),(x, 1.65, 2.05),(x, 2, .03)], .042, metal)
    tube('Crossbar', [(-3.66,0,2.44),(3.66,0,2.44)], .044, metal)
    tube('Back lower bar', [(-3.66,2,.03),(3.66,2,.03)], .025, metal)
    net_objects = []
    for index in range(74):
        x = -3.66 + index * 7.32 / 73
        net_objects.append(tube('Net vertical', [(x,0,2.44),(x,1.65,2.05),(x,2,.04)], .0065, net))
    for index in range(22):
        z = .04 + index * 2.01 / 21
        y = 2 - z / 2.05 * .35
        net_objects.append(tube('Net rear', [(-3.66,y,z),(3.66,y,z)], .0065, net))
    for index in range(12):
        t = index / 11
        net_objects.append(tube('Net roof', [(-3.66,1.65*t,2.44-.39*t),(3.66,1.65*t,2.44-.39*t)], .0065, net))
    for side in [-1, 1]:
        x = side * 3.66
        for index in range(22):
            z = .04 + index * 2.36 / 21
            net_objects.append(tube('Side net horizontal', [(x,0,z),(x,2-z*.15,z*.84)], .0065, net))
    # Distant terraces use linked geometry: hundreds of spectators, no external photos.
    body_mesh = head_mesh = None
    for row in range(10):
        depth, height = 8 + row * .8, .6 + row * .42
        cube('Terrace', (0, depth, height-.25), (36, .85, .35), concrete)
        for column in range(69):
            x = (column - 34) * .5
            cube('Stadium seat', (x, depth, height), (.4,.35,.12), seats[(row+column)%3])
            if random.random() < .15:
                continue
            shirt = random.choice(crowd)
            if body_mesh is None:
                body = ellipsoid('Spectator shirt', (x,depth,height+.33), (.16,.12,.24), shirt)
                body_mesh = body.data
                head = ellipsoid('Spectator head', (x,depth,height+.64), (.095,.09,.115), crowd[0])
                head_mesh = head.data
            else:
                for name, data, position, scale in [('Spectator shirt',body_mesh,(x,depth,height+.33),(.16,.12,.24)),('Spectator head',head_mesh,(x,depth,height+.64),(.095,.09,.115))]:
                    obj = bpy.data.objects.new(name,data)
                    bpy.context.scene.collection.objects.link(obj)
                    obj.location, obj.scale = position, scale
                    if 'shirt' in name:
                        obj.material_slots[0].link = 'OBJECT'
                        obj.material_slots[0].material = shirt
    board_mats = [material('Unbranded board '+str(i), color) for i,color in enumerate([(.025,.32,.36),(.025,.06,.11),(.55,.28,.07)])]
    for index in range(15):
        x = (index - 7) * 2.3
        cube('Blank advertising panel', (x, 5.4, .55), (2.2,.12,1), board_mats[index%3], .04)
    for x in [-18, 18]:
        tube('Stadium roof', [(x,-1,6),(x,12,7)], .15, dark)
    sun = light('Late afternoon sun', 'SUN', (-7,-9,12), 2.8, (1,.91,.76))
    sun.data.angle = .08
    light('Sky fill', 'AREA', (0,-3,7), 450, (.7,.83,1), 12)
    world = bpy.data.worlds.new('Open stadium sky')
    world.use_nodes = True
    background = next(node for node in world.node_tree.nodes if node.type == 'BACKGROUND')
    background.inputs['Color'].default_value = (.38,.58,.8,1)
    background.inputs['Strength'].default_value = .35
    bpy.context.scene.world = world
    return net_objects
