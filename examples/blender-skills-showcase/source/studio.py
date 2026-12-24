"""Shared Blender scene setup, materials and camera tools for the three studies."""
import math

import bpy
from mathutils import Vector


def scene_setup(title, frames, ambient, strength=0.32):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = title
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.transparent_max_bounces = 6
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 810
    scene.render.resolution_percentage = 100
    scene.render.fps = 24
    scene.frame_end = frames
    scene.view_settings.view_transform = 'AgX'
    scene.world = bpy.data.worlds.new('Environment')
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = (*ambient, 1)
    bg.inputs[1].default_value = strength
    return scene


def collection(name):
    group = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(group)
    return group


def move(obj, group):
    if group:
        for old in list(obj.users_collection):
            old.objects.unlink(obj)
        group.objects.link(obj)
    return obj


def mesh(name, verts, faces, group, mats=()):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    group.objects.link(obj)
    for material in mats:
        data.materials.append(material)
    return obj


def mat(name, color, roughness=.36, metallic=0, **inputs):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    material.diffuse_color = (*color, 1)
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    for key, val in inputs.items():
        shader.inputs[key].default_value = val
    return material


def ramp(node, stops):
    items = node.color_ramp.elements
    items[0].position, items[0].color = stops[0][0], (*stops[0][1], 1)
    items[1].position, items[1].color = stops[-1][0], (*stops[-1][1], 1)
    for t, color in stops[1:-1]:
        items.new(t).color = (*color, 1)
    node.color_ramp.interpolation = 'EASE'


def grain(material, scale, dark, light, strength=.12, distance=.012):
    tree = material.node_tree
    sh = tree.nodes.get('Principled BSDF')
    coords = tree.nodes.new('ShaderNodeTexCoord')
    stretch = tree.nodes.new('ShaderNodeVectorMath')
    stretch.operation = 'MULTIPLY'
    stretch.inputs[1].default_value = scale
    tree.links.new(coords.outputs['Object'], stretch.inputs[0])
    noise = tree.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 1
    noise.inputs['Detail'].default_value = 3
    tree.links.new(stretch.outputs[0], noise.inputs['Vector'])
    colors = tree.nodes.new('ShaderNodeValToRGB')
    ramp(colors, [(0.22,dark),(.79,light)])
    tree.links.new(noise.outputs['Fac'], colors.inputs[0])
    tree.links.new(colors.outputs[0], sh.inputs['Base Color'])
    bump = tree.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = strength
    bump.inputs['Distance'].default_value = distance
    tree.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'], sh.inputs['Normal'])
    return material


def bevel(obj, width, segments=3):
    modifier = obj.modifiers.new('Machined edge radius', 'BEVEL')
    modifier.width, modifier.segments = width, segments
    modifier.harden_normals = True
    normal = obj.modifiers.new('Face weighted normals', 'WEIGHTED_NORMAL')
    normal.keep_sharp = True
    return obj


def box(name, center, size, group, material, radius=0):
    x,y,z = (s/2 for s in size)
    verts = [(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),
             (-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    faces = [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    obj = mesh(name, verts, faces, group, [material])
    obj.location = center
    if radius:
        bevel(obj, radius)
    return obj


def sphere(name, center, radius, group, material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=40, radius=radius, location=center)
    obj = move(bpy.context.object, group)
    obj.name = name
    obj.data.materials.append(material)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def empty(name, group):
    obj = bpy.data.objects.new(name, None)
    group.objects.link(obj)
    obj.empty_display_type = 'PLAIN_AXES'
    obj.empty_display_size = .2
    return obj


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z','Y').to_euler()


def area(name, pos, target, power, tint, width, height):
    data = bpy.data.lights.new(name,'AREA')
    data.shape, data.size, data.size_y = 'RECTANGLE', width, height
    data.color, data.energy = tint, power
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = pos
    aim(obj, target)
    return obj


def camera(keys, lens):
    scene = bpy.context.scene
    group = collection('Camera rig')
    point = empty('Look target', group)
    data = bpy.data.cameras.new('Taking lens')
    data.lens = lens
    obj = bpy.data.objects.new('Camera', data)
    group.objects.link(obj)
    track = obj.constraints.new('TRACK_TO')
    track.target, track.track_axis, track.up_axis = point,'TRACK_NEGATIVE_Z','UP_Y'
    for f, pos, target in keys:
        obj.location, point.location = pos, target
        obj.keyframe_insert(data_path='location', frame=f)
        point.keyframe_insert(data_path='location', frame=f)
    scene.camera = obj
    return obj


def markers(scene, entries):
    for f, name in entries:
        scene.timeline_markers.new(name, frame=f)


def show_control(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    for screen in bpy.data.screens:
        for area_ in screen.areas:
            if area_.type == 'VIEW_3D':
                area_.spaces.active.region_3d.view_perspective = 'CAMERA'
                area_.spaces.active.overlay.show_overlays = False
