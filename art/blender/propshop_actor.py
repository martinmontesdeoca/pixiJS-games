"""PropShop mesh with weights transferred from the licensed Mixamo reference rig."""
from pathlib import Path
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
RESOURCES = ROOT / '.runtime/penalty-resources'
MOTIONS = RESOURCES / 'mixamo/soccer'


def import_fbx(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=str(path))
    return [obj for obj in bpy.data.objects if obj not in before]


def normalize_mesh(obj, scale):
    transform = Matrix.Scale(scale, 4) @ obj.matrix_world
    obj.data.transform(transform)
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)


def costume_material(base, name, color):
    mat = base.copy()
    mat.name = name
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next(node for node in nodes if node.type == 'BSDF_PRINCIPLED')
    texture = next(node for node in nodes if node.type == 'TEX_IMAGE')
    split = nodes.new('ShaderNodeSeparateColor')
    links.new(texture.outputs['Color'], split.inputs['Color'])
    masks = []
    for channel in ['Green', 'Blue']:
        subtract = nodes.new('ShaderNodeMath'); subtract.operation = 'SUBTRACT'
        links.new(split.outputs['Red'], subtract.inputs[0])
        scale = nodes.new('ShaderNodeMath'); scale.operation = 'MULTIPLY'
        scale.inputs[1].default_value = 1.8 if channel == 'Green' else 1.25
        links.new(split.outputs[channel], scale.inputs[0]); links.new(scale.outputs[0], subtract.inputs[1])
        threshold = nodes.new('ShaderNodeMath'); threshold.operation = 'GREATER_THAN'
        links.new(subtract.outputs[0], threshold.inputs[0]); threshold.inputs[1].default_value = .025
        masks.append(threshold.outputs[0])
    mask = nodes.new('ShaderNodeMath'); mask.operation = 'MULTIPLY'
    links.new(masks[0], mask.inputs[0]); links.new(masks[1], mask.inputs[1])
    gray = nodes.new('ShaderNodeRGBToBW'); links.new(texture.outputs['Color'], gray.inputs['Color'])
    gain = nodes.new('ShaderNodeMath'); gain.operation = 'MULTIPLY'; gain.inputs[1].default_value = 5
    links.new(gray.outputs[0], gain.inputs[0])
    encoded = nodes.new('ShaderNodeMixRGB'); encoded.blend_type = 'MULTIPLY'; encoded.inputs[0].default_value = 1
    encoded.inputs[1].default_value = (*color, 1); links.new(gain.outputs[0], encoded.inputs[2])
    mix = nodes.new('ShaderNodeMixRGB')
    links.new(mask.outputs[0], mix.inputs[0]); links.new(texture.outputs['Color'], mix.inputs[1])
    links.new(encoded.outputs[0], mix.inputs[2]); links.new(mix.outputs[0], shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value = .78
    return mat


def prepare_costume(player):
    base = player.data.materials[0]
    shader = next(node for node in base.node_tree.nodes if node.type == 'BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value = .65
    player.data.materials.append(costume_material(base, 'Shirt cyan color key', (0, 1, 1)))
    player.data.materials.append(costume_material(base, 'Shorts magenta color key', (1, 0, 1)))
    socks = bpy.data.materials.new('Socks green color key'); socks.use_nodes = True
    sock_shader = next(node for node in socks.node_tree.nodes if node.type == 'BSDF_PRINCIPLED')
    sock_shader.inputs['Base Color'].default_value = (0, .65, 0, 1)
    sock_shader.inputs['Roughness'].default_value = .85
    player.data.materials.append(socks)
    uv = player.data.uv_layers.active.data
    for face in player.data.polygons:
        center = sum((uv[index].uv for index in face.loop_indices), Vector((0, 0))) / len(face.loop_indices)
        height = sum(player.data.vertices[index].co.z for index in face.vertices) / len(face.vertices)
        if center.x >= .5 and .25 <= center.y <= .75:
            face.material_index = 1
        elif center.x < .5 and center.y < .5:
            face.material_index = 2
        elif .20 < height < .59 and center.x < .5 and center.y >= .5:
            face.material_index = 3


def create_player():
    imported = import_fbx(RESOURCES / 'propshop/source/source/Cri.fbx')
    player = next(obj for obj in imported if obj.type == 'MESH')
    normalize_mesh(player, .01)
    floor = min(vertex.co.z for vertex in player.data.vertices)
    player.data.transform(Matrix.Translation((0, 0, -floor)))
    player.name = 'PropShop football player adapted'
    for face in player.data.polygons:
        face.use_smooth = True
    reference = import_fbx(MOTIONS / 'X Bot.fbx')
    rig = next(obj for obj in reference if obj.type == 'ARMATURE')
    surface = next(obj for obj in reference if obj.type == 'MESH' and 'Surface' in obj.name)
    # Fit the reference T pose to this mesh before transferring its surface weights.
    transform = Matrix.Diagonal((1.075, 1.02, 1.014, 1))
    surface.data.transform(transform @ surface.matrix_world)
    surface.parent = None
    surface.matrix_world = Matrix.Identity(4)
    for modifier in list(surface.modifiers):
        surface.modifiers.remove(modifier)
    rig.data.transform(transform @ rig.matrix_world)
    rig.matrix_world = Matrix.Identity(4)
    rig.animation_data_clear()
    for group in surface.vertex_groups:
        player.vertex_groups.new(name=group.name)
    bpy.context.view_layer.objects.active = player
    transfer = player.modifiers.new('Transfer anatomical skin weights', 'DATA_TRANSFER')
    transfer.object = surface; transfer.use_vert_data = True
    transfer.data_types_verts = {'VGROUP_WEIGHTS'}
    transfer.vert_mapping = 'POLYINTERP_NEAREST'
    bpy.ops.object.modifier_apply(modifier=transfer.name)
    if any(not vertex.groups for vertex in player.data.vertices):
        raise ValueError('Unweighted player vertices after surface transfer')
    skin = player.modifiers.new('Mixamo skeleton deformation', 'ARMATURE'); skin.object = rig
    for obj in reference:
        if obj != rig:
            bpy.data.objects.remove(obj, do_unlink=True)
    prepare_costume(player)
    root = bpy.data.objects.new('Player placement', None)
    bpy.context.scene.collection.objects.link(root)
    player.parent = root; rig.parent = root
    return root, player, rig


def attach_motion(root, rig, filename):
    imported = import_fbx(MOTIONS / f'{filename}.fbx')
    motion = next(obj for obj in imported if obj.type == 'ARMATURE')
    motion.scale *= 1.014
    motion.parent = root
    for bone in rig.pose.bones:
        for constraint in list(bone.constraints):
            bone.constraints.remove(constraint)
        if bone.name not in motion.pose.bones:
            raise ValueError(f'Missing Mixamo bone {bone.name}')
        rotate = bone.constraints.new('COPY_ROTATION')
        rotate.target = motion; rotate.subtarget = bone.name
        rotate.target_space = 'WORLD'; rotate.owner_space = 'WORLD'
        if bone.name.endswith(':Hips'):
            location = bone.constraints.new('COPY_LOCATION')
            location.target = motion; location.subtarget = bone.name
    return motion
