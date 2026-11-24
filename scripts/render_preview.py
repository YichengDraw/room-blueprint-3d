"""Render a geometric fallback preview without modifying room.blend."""
from pathlib import Path
import math
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'downloads/room.blend'))
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 128
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 4
scene.render.resolution_x = 1600
scene.render.resolution_y = 1100
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.film_transparent = False
scene.render.filepath = str(ROOT / 'assets/preview.png')
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = .3
scene.world.use_nodes = True
world_bg = scene.world.node_tree.nodes.get('Background')
world_bg.inputs['Color'].default_value = (.88, .90, .94, 1)
world_bg.inputs['Strength'].default_value = .35

bpy.ops.mesh.primitive_plane_add(size=200, location=(3.6,3,-.125))
ground = bpy.context.object
ground.name = 'Preview_ground_only'
mat = bpy.data.materials.new('Preview_warm_paper')
mat.use_nodes = True
bsdf = mat.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Base Color'].default_value = (.83,.81,.76,1)
bsdf.inputs['Roughness'].default_value = .9
ground.data.materials.append(mat)

def area_light(name, location, energy, size, color):
    data = bpy.data.lights.new(name, 'AREA')
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (Vector((3.6,3,0))-obj.location).to_track_quat('-Z','Y').to_euler()
    data.energy = energy
    data.shape = 'DISK'
    data.size = size
    data.color = color
    return obj

area_light('Preview_key', (-3,-1,12), 1500, 7, (1,.96,.9))
area_light('Preview_fill', (10,5,10), 350, 10, (.9,.95,1))

cam_data = bpy.data.cameras.new('Preview_camera')
camera = bpy.data.objects.new('Preview_camera', cam_data)
scene.collection.objects.link(camera)
camera.location = (-8,-10,14)
target = Vector((3.6,3,1.1))
camera.rotation_euler = (target-camera.location).to_track_quat('-Z','Y').to_euler()
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 14.6
scene.camera = camera
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.color_depth = '8'
scene.render.use_file_extension = True
bpy.ops.render.render(write_still=True)
