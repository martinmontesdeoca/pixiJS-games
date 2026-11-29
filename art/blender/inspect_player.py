"""Inspect a downloaded player before rigging, recoloring or rendering it.

Usage: blender --background --factory-startup --disable-autoexec --python
art/blender/inspect_player.py -- --source path/to/player.glb --output report.json
No source scripts are executed, and the scene is not written back to the asset.
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def load_source(path):
    suffix = path.suffix.lower()
    if suffix in ('.glb', '.gltf'):
        bpy.ops.import_scene.gltf(filepath=str(path))
    elif suffix == '.fbx':
        bpy.ops.import_scene.fbx(filepath=str(path))
    elif suffix == '.obj':
        bpy.ops.wm.obj_import(filepath=str(path))
    else:
        raise ValueError(f'Unsupported player source: {suffix}; use GLB, glTF, FBX or OBJ')


def world_bounds(obj):
    points = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    return {
        'min': [round(min(point[axis] for point in points), 5) for axis in range(3)],
        'max': [round(max(point[axis] for point in points), 5) for axis in range(3)],
    }


def mesh_info(obj):
    obj.data.calc_loop_triangles()
    armatures = [modifier.object.name for modifier in obj.modifiers
                 if modifier.type == 'ARMATURE' and modifier.object]
    return {
        'name': obj.name,
        'vertices': len(obj.data.vertices),
        'triangles': len(obj.data.loop_triangles),
        'uvLayers': [layer.name for layer in obj.data.uv_layers],
        'materials': [slot.material.name if slot.material else None for slot in obj.material_slots],
        'vertexGroups': [group.name for group in obj.vertex_groups],
        'weightedVertices': sum(bool(vertex.groups) for vertex in obj.data.vertices),
        'armatureModifiers': armatures,
        'worldBounds': world_bounds(obj),
    }


def material_info(mat):
    textures = []
    if mat.use_nodes and mat.node_tree:
        for node in mat.node_tree.nodes:
            if node.type != 'TEX_IMAGE' or not node.image:
                continue
            image = node.image
            textures.append({
                'name': image.name,
                'width': image.size[0], 'height': image.size[1],
                'colorSpace': image.colorspace_settings.name,
                'packed': bool(image.packed_file),
                'connectedTo': [f'{link.to_node.type}:{link.to_socket.name}'
                                for output in node.outputs for link in output.links],
            })
    return {'name': mat.name, 'textures': textures}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    source = args.source.resolve(strict=True)
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    load_source(source)
    bpy.context.view_layer.update()
    meshes = [mesh_info(obj) for obj in bpy.context.scene.objects if obj.type == 'MESH']
    if not meshes:
        raise ValueError('The player file contains no renderable mesh')
    rigs = [{'name': obj.name, 'bones': [{'name': bone.name,
             'parent': bone.parent.name if bone.parent else None} for bone in obj.data.bones]}
            for obj in bpy.context.scene.objects if obj.type == 'ARMATURE']
    report = {
        'version': 1, 'sourceFile': source.name,
        'sha256': hashlib.sha256(source.read_bytes()).hexdigest(),
        'blenderVersion': bpy.app.version_string,
        'meshes': meshes, 'rigs': rigs,
        'materials': [material_info(mat) for mat in bpy.data.materials if mat.users],
        'actions': [{'name': action.name, 'frameRange': list(action.frame_range)}
                    for action in bpy.data.actions],
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print('PLAYER_INSPECTION', json.dumps({
        'file': source.name, 'meshCount': len(meshes), 'rigCount': len(rigs),
        'triangles': sum(mesh['triangles'] for mesh in meshes), 'report': str(args.output),
    }), flush=True)


if __name__ == '__main__':
    main()
