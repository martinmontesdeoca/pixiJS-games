"""Palm centers from the exact deformed rig pose rendered into each sprite."""
from mathutils import Vector


def palm(rig, side):
    names = ['Hand', 'HandIndex1', 'HandMiddle1', 'HandRing1']
    points = [rig.matrix_world @ rig.pose.bones[f'mixamorig:{side}{name}'].head for name in names]
    return sum(points, Vector()) / len(points)


def choose_contact(rig, center, mirrored, high):
    if center:
        return 'both'
    left, right = palm(rig, 'Left'), palm(rig, 'Right')
    if high:
        return 'Left' if left.z > right.z else 'Right'
    # Source right dive is reflected after rendering, so select its reaching hand first.
    return 'Left' if (left.x > right.x if mirrored else left.x < right.x) else 'Right'


def contact_position(rig, side):
    if side == 'both':
        return (palm(rig, 'Left') + palm(rig, 'Right')) / 2
    return palm(rig, side)


def ground_position(rig):
    """Project root travel onto the field, independent of the athlete's jump height."""
    point = rig.matrix_world @ rig.pose.bones['mixamorig:Hips'].head
    point.z = 0
    return point
