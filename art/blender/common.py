"""Original procedural materials and geometry used by the penalty art source."""
import bpy
import math
from mathutils import Vector


def material(name, color, roughness=.6, noise=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = next(node for node in mat.node_tree.nodes if node.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    if noise:
        texture = mat.node_tree.nodes.new('ShaderNodeTexNoise')
        texture.inputs['Scale'].default_value = 170
        bump = mat.node_tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = noise
        bump.inputs['Distance'].default_value = .025
        mat.node_tree.links.new(texture.outputs['Fac'], bump.inputs['Height'])
        mat.node_tree.links.new(bump.outputs['Normal'], shader.inputs['Normal'])
    return mat


def mesh(name, vertices, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for poly in data.polygons:
        poly.use_smooth = True
    return obj


def ellipsoid(name, center, scale, mat, parent=None):
    segments,rings=24,16
    vertices=[(0,0,1)]
    for ring in range(1,rings):
        angle=math.pi*ring/rings
        for index in range(segments):
            phase=2*math.pi*index/segments
            vertices.append((math.sin(angle)*math.cos(phase),math.sin(angle)*math.sin(phase),math.cos(angle)))
    bottom=len(vertices)
    vertices.append((0,0,-1))
    faces=[(0,1+i,1+(i+1)%segments) for i in range(segments)]
    for ring in range(rings-2):
        for index in range(segments):
            a=1+ring*segments+index
            b=1+ring*segments+(index+1)%segments
            faces.append((a,a+segments,b+segments,b))
    faces.extend((bottom,bottom-segments+(i+1)%segments,bottom-segments+i) for i in range(segments))
    obj=mesh(name,vertices,faces,mat)
    obj.location=center
    obj.scale = scale
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if parent:
        obj.parent = parent
    return obj


def cube(name, center, scale, mat, bevel=0):
    vertices=[(x*scale[0]/2,y*scale[1]/2,z*scale[2]/2) for x,y,z in
      [(-1,-1,-1),(-1,-1,1),(-1,1,-1),(-1,1,1),(1,-1,-1),(1,-1,1),(1,1,-1),(1,1,1)]]
    obj=mesh(name,vertices,[(0,4,6,2),(1,3,7,5),(0,1,5,4),(2,6,7,3),(0,2,3,1),(4,5,7,6)],mat)
    obj.location=center
    for polygon in obj.data.polygons:
        polygon.use_smooth=False
    if bevel:
        modifier = obj.modifiers.new('Soft manufactured edges', 'BEVEL')
        modifier.width = bevel
        modifier.segments = 3
    return obj


def tube(name, points, radius, mat):
    data = bpy.data.curves.new(name, 'CURVE')
    data.dimensions = '3D'
    data.bevel_depth = radius
    data.bevel_resolution = 2
    spline = data.splines.new('POLY')
    spline.points.add(len(points) - 1)
    for point, coordinate in zip(spline.points, points):
        point.co = (*coordinate, 1)
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def segment(name, start, end, radius, mat, flatten=1):
    a, b = Vector(start), Vector(end)
    obj = ellipsoid(name, (a + b) / 2, (radius, radius * flatten, (b - a).length / 2 + radius * .25), mat)
    obj.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler()
    return obj


def camera(name, position, target, lens=32, ortho=None):
    data = bpy.data.cameras.new(name)
    data.lens = lens
    if ortho:
        data.type = 'ORTHO'
        data.ortho_scale = ortho
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = position
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()
    return obj


def light(name, kind, position, energy, color=(1, 1, 1), size=5):
    data = bpy.data.lights.new(name, kind)
    data.energy = energy
    data.color = color
    if kind == 'AREA':
        data.shape = 'DISK'
        data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = position
    obj.rotation_euler = (Vector((0, 0, 1)) - obj.location).to_track_quat('-Z', 'Y').to_euler()
    return obj


def gpu(scene):
    bpy.ops.preferences.addon_enable(module='cycles')
    preferences = bpy.context.preferences.addons['cycles'].preferences
    preferences.compute_device_type = 'OPTIX'
    preferences.get_devices()
    selected = []
    for device in preferences.devices:
        device.use = device.type == 'OPTIX' and '5080' in device.name
        if device.use:
            selected.append(device.name)
    if not selected:
        raise RuntimeError('RTX 5080 OptiX unavailable: refusing a silent CPU bake')
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'GPU'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPTIX'
    scene.render.use_persistent_data = True
    scene.render.resolution_x = 1360
    scene.render.resolution_y = 640
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.fps = 30
    scene.view_settings.view_transform = 'Standard'
    print('BAKE_GPU', ', '.join(selected), flush=True)
    return selected
