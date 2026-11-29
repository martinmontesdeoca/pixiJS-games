"""Original truncated-icosahedron football with twelve dark pentagonal panels."""
import math
import bpy
from mathutils import Vector
from common import material, mesh


def create_ball(position, radius=.11):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1)
    ico = bpy.context.object
    points = [vertex.co.copy() for vertex in ico.data.vertices]
    triangles = [list(face.vertices) for face in ico.data.polygons]
    neighbors = {index: set() for index in range(len(points))}
    for edge in ico.data.edges:
        a, b = edge.vertices
        neighbors[a].add(b); neighbors[b].add(a)
    vertices, directed = [], {}
    for a, adjacent in neighbors.items():
        for b in sorted(adjacent):
            directed[a, b] = len(vertices)
            vertices.append(tuple((points[a] * 2 + points[b]).normalized() * radius))
    faces = []
    for a, adjacent in neighbors.items():
        normal = points[a].normalized()
        tangent = normal.cross(Vector((0, 0, 1)))
        if tangent.length < .01:
            tangent = normal.cross(Vector((0, 1, 0)))
        tangent.normalize(); bitangent = normal.cross(tangent)
        order = sorted(adjacent, key=lambda b: math.atan2(points[b].dot(bitangent), points[b].dot(tangent)))
        faces.append([directed[a, b] for b in order])
    for a, b, c in triangles:
        faces.append([directed[a, b], directed[b, a], directed[b, c], directed[c, b], directed[c, a], directed[a, c]])
    bpy.data.objects.remove(ico, do_unlink=True)
    leather = material('White football leather', (.86, .88, .9), .53, .04)
    panels = material('Dark pentagonal panels', (.014, .021, .032), .48, .04)
    ball = mesh('Original 32 panel football', vertices, faces, leather)
    ball.data.materials.append(panels)
    for face in ball.data.polygons:
        face.material_index = 1 if face.index < 12 else 0
    # Smooth curved panels while keeping the 32 original panel boundaries.
    subdivision = ball.modifiers.new('Round leather panels', 'SUBSURF')
    subdivision.levels = 2
    sphere = ball.modifiers.new('Inflated ball', 'CAST'); sphere.cast_type = 'SPHERE'
    sphere.factor = .35
    ball.location = position
    return ball
