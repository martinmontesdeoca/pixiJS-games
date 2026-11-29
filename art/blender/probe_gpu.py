"""Inspect Cycles devices without changing any existing Blender document."""
import bpy
import json

bpy.ops.preferences.addon_enable(module='cycles')
preferences = bpy.context.preferences.addons['cycles'].preferences
available = [item.identifier for item in preferences.bl_rna.properties['compute_device_type'].enum_items]
print('COMPUTE_TYPES', json.dumps(available))
preferences.compute_device_type = 'OPTIX'
preferences.get_devices()
print('CYCLES_DEVICES', json.dumps([{'name': device.name, 'type': device.type} for device in preferences.devices]))
print('BLENDER_VERSION', bpy.app.version_string)
